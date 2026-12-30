import { ObjectId } from "mongodb";
import { NextResponse } from "next/server";
import { ADMIN_PASSWORD_HEADER, verifyAdminPassword } from "@/lib/admin-auth";
import { validateEventInput } from "@/lib/events";
import {
  describeMongoError,
  getEventsCollection,
  getMongoConfigStatus,
} from "@/lib/mongodb";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

function authorizeAdmin(request: Request, action: string): NextResponse | null {
  const limit = checkRateLimit(
    `admin-events-${action}:${getClientIp(request)}`,
    30,
    60_000
  );
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please wait a moment and try again." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
    );
  }

  const suppliedPassword = request.headers.get(ADMIN_PASSWORD_HEADER);
  const auth = verifyAdminPassword(suppliedPassword);
  if (!auth.ok) {
    if (auth.reason === "not_configured") {
      return NextResponse.json(
        {
          error:
            "ADMIN_PASSWORD is not set on the server yet. Add it in Settings > Secrets, .env.local, or Vercel Environment Variables.",
        },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { error: "Incorrect admin password." },
      { status: 401 }
    );
  }

  return null;
}

function checkMongo(): NextResponse | null {
  const status = getMongoConfigStatus();
  if (status !== "valid") {
    const { status: httpStatus, message } = describeMongoError(
      new Error(
        status === "missing"
          ? "MONGODB_URI_MISSING"
          : "MONGODB_URI_INVALID_SCHEME"
      )
    );
    return NextResponse.json({ error: message }, { status: httpStatus });
  }
  return null;
}

export async function GET(request: Request) {
  const authError = authorizeAdmin(request, "list");
  if (authError) return authError;

  const mongoError = checkMongo();
  if (mongoError) return mongoError;

  try {
    const collection = await getEventsCollection();
    const docs = await collection
      .find(
        {},
        {
          projection: {
            _id: 1,
            title: 1,
            date: 1,
            time: 1,
            venue: 1,
            description: 1,
            isSample: 1,
          },
        }
      )
      .sort({ date: 1, time: 1 })
      .limit(200)
      .toArray();

    const events = docs.map((doc) => ({
      id: doc._id.toString(),
      title: doc.title,
      date: doc.date,
      time: doc.time,
      venue: doc.venue,
      description: doc.description,
      isSample: Boolean(doc.isSample),
    }));

    return NextResponse.json({ events });
  } catch (error) {
    console.error("[/api/admin/events GET] MongoDB read failed:", error);
    const { status, message } = describeMongoError(error);
    return NextResponse.json({ error: message, events: [] }, { status });
  }
}

export async function POST(request: Request) {
  const authError = authorizeAdmin(request, "create");
  if (authError) return authError;

  const mongoError = checkMongo();
  if (mongoError) return mongoError;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Provide valid JSON event details." },
      { status: 400 }
    );
  }

  const parsed = validateEventInput(rawBody);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  try {
    const collection = await getEventsCollection();
    const result = await collection.insertOne({
      ...parsed.data,
      createdAt: new Date(),
    });

    return NextResponse.json(
      {
        ok: true,
        event: {
          id: result.insertedId.toString(),
          ...parsed.data,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[/api/admin/events POST] MongoDB insert failed:", error);
    const { status, message } = describeMongoError(error);
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE(request: Request) {
  const authError = authorizeAdmin(request, "delete");
  if (authError) return authError;

  const mongoError = checkMongo();
  if (mongoError) return mongoError;

  let rawId = "";
  try {
    const body = (await request.json()) as { id?: unknown };
    rawId = typeof body.id === "string" ? body.id.trim() : "";
  } catch {
    return NextResponse.json(
      { error: "Provide a valid JSON body with the event id to delete." },
      { status: 400 }
    );
  }

  if (!ObjectId.isValid(rawId)) {
    return NextResponse.json(
      { error: "A valid event id is required." },
      { status: 400 }
    );
  }

  try {
    const collection = await getEventsCollection();
    const result = await collection.deleteOne({ _id: new ObjectId(rawId) });
    if (result.deletedCount === 0) {
      return NextResponse.json({ error: "Event not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true, id: rawId });
  } catch (error) {
    console.error("[/api/admin/events DELETE] MongoDB delete failed:", error);
    const { status, message } = describeMongoError(error);
    return NextResponse.json({ error: message }, { status });
  }
}
