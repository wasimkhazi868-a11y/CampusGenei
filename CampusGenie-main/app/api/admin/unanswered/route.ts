import { ObjectId } from "mongodb";
import { NextResponse } from "next/server";
import { ADMIN_PASSWORD_HEADER, verifyAdminPassword } from "@/lib/admin-auth";
import {
  describeMongoError,
  getMongoConfigStatus,
  getUnansweredQuestionsCollection,
  type UnansweredQuestionStatus,
} from "@/lib/mongodb";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

function authorizeAdmin(request: Request, action: string): NextResponse | null {
  const limit = checkRateLimit(
    `admin-unanswered-${action}:${getClientIp(request)}`,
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
    const collection = await getUnansweredQuestionsCollection();
    const docs = await collection
      .find(
        {},
        {
          projection: {
            _id: 1,
            question: 1,
            language: 1,
            date: 1,
            timesAsked: 1,
            status: 1,
            lastAskedAt: 1,
          },
        }
      )
      .sort({ timesAsked: -1, lastAskedAt: -1 })
      .limit(200)
      .toArray();

    const questions = docs.map((doc) => ({
      id: doc._id.toString(),
      question: doc.question,
      language: doc.language ?? "en",
      date: doc.date,
      timesAsked:
        typeof doc.timesAsked === "number" && doc.timesAsked >= 1
          ? doc.timesAsked
          : 1,
      status: doc.status === "resolved" ? "resolved" : "open",
    }));

    return NextResponse.json({ questions });
  } catch (error) {
    console.error("[/api/admin/unanswered GET] MongoDB read failed:", error);
    const { status, message } = describeMongoError(error);
    return NextResponse.json({ error: message, questions: [] }, { status });
  }
}

export async function PATCH(request: Request) {
  const authError = authorizeAdmin(request, "update");
  if (authError) return authError;

  const mongoError = checkMongo();
  if (mongoError) return mongoError;

  let rawId = "";
  let nextStatus: UnansweredQuestionStatus | null = null;
  try {
    const body = (await request.json()) as { id?: unknown; status?: unknown };
    rawId = typeof body.id === "string" ? body.id.trim() : "";
    if (body.status === "open" || body.status === "resolved") {
      nextStatus = body.status;
    }
  } catch {
    return NextResponse.json(
      { error: "Provide a valid JSON body with question id and status." },
      { status: 400 }
    );
  }

  if (!ObjectId.isValid(rawId)) {
    return NextResponse.json(
      { error: "A valid question id is required." },
      { status: 400 }
    );
  }

  if (!nextStatus) {
    return NextResponse.json(
      { error: 'Status must be "open" or "resolved".' },
      { status: 400 }
    );
  }

  try {
    const collection = await getUnansweredQuestionsCollection();
    const result = await collection.updateOne(
      { _id: new ObjectId(rawId) },
      { $set: { status: nextStatus } }
    );
    if (result.matchedCount === 0) {
      return NextResponse.json(
        { error: "Unanswered question not found." },
        { status: 404 }
      );
    }
    return NextResponse.json({ ok: true, id: rawId, status: nextStatus });
  } catch (error) {
    console.error("[/api/admin/unanswered PATCH] MongoDB update failed:", error);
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
      { error: "Provide a valid JSON body with the question id to delete." },
      { status: 400 }
    );
  }

  if (!ObjectId.isValid(rawId)) {
    return NextResponse.json(
      { error: "A valid question id is required." },
      { status: 400 }
    );
  }

  try {
    const collection = await getUnansweredQuestionsCollection();
    const result = await collection.deleteOne({ _id: new ObjectId(rawId) });
    if (result.deletedCount === 0) {
      return NextResponse.json(
        { error: "Unanswered question not found." },
        { status: 404 }
      );
    }
    return NextResponse.json({ ok: true, id: rawId });
  } catch (error) {
    console.error("[/api/admin/unanswered DELETE] MongoDB delete failed:", error);
    const { status, message } = describeMongoError(error);
    return NextResponse.json({ error: message }, { status });
  }
}
