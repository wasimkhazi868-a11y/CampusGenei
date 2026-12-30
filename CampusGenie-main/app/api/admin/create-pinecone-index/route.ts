import { NextResponse } from "next/server";
import { ADMIN_PASSWORD_HEADER, verifyAdminPassword } from "@/lib/admin-auth";
import { getPineconeApiKey } from "@/lib/pinecone";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const TARGET_INDEX_NAME = "campusgenie-gemini";
const PINECONE_API_VERSION = "2026-10";

/**
 * Temporary admin-only helper route to create a true raw `dense_vector`
 * Pinecone index (768 dims, cosine) for Gemini embeddings without needing a terminal.
 * Remove this route and its button once `campusgenie-gemini` is created and working.
 */
export async function POST(request: Request) {
  const limit = checkRateLimit(
    `admin-create-index:${getClientIp(request)}`,
    5,
    60_000
  );
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many attempts. Please wait a minute and try again." },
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
            "ADMIN_PASSWORD is not set on the server yet. Add it in Settings > Secrets first.",
        },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { error: "Incorrect admin password." },
      { status: 401 }
    );
  }

  const apiKey = getPineconeApiKey();
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "PINECONE_API_KEY is not set on the server yet. Add it in Settings > Secrets first.",
      },
      { status: 503 }
    );
  }

  const headers = {
    "Api-Key": apiKey,
    "Content-Type": "application/json",
    "X-Pinecone-Api-Version": PINECONE_API_VERSION,
  };

  try {
    const createRes = await fetch("https://api.pinecone.io/indexes", {
      method: "POST",
      headers,
      body: JSON.stringify({
        name: TARGET_INDEX_NAME,
        deployment: {
          deployment_type: "managed",
          cloud: "aws",
          region: "us-east-1",
        },
        schema: {
          fields: {
            embedding: {
              type: "dense_vector",
              dimension: 768,
              metric: "cosine",
            },
          },
        },
      }),
    });

    const rawText = await createRes.text();
    let parsed: Record<string, unknown> = {};
    try {
      parsed = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
    } catch {
      parsed = {};
    }

    if (createRes.ok) {
      // Clear cached index metadata in case the server later switches to this index.
      globalThis.__campusGeniePineconeIndex = undefined;
      globalThis.__campusGeniePineconeIndexKey = undefined;
      globalThis.__campusGeniePineconeInfo = undefined;
      globalThis.__campusGeniePineconeInfoKey = undefined;

      const schemaObj = parsed.schema as { fields?: Record<string, unknown> } | undefined;
      const fields = schemaObj?.fields ?? {};
      return NextResponse.json({
        ok: true,
        alreadyExists: false,
        indexName: TARGET_INDEX_NAME,
        host: typeof parsed.host === "string" ? parsed.host : null,
        fields,
        message: `Created "${TARGET_INDEX_NAME}" with raw dense_vector field "embedding" (768 dim, cosine). Next, set PINECONE_INDEX to "${TARGET_INDEX_NAME}" in Settings > Secrets and restart the app.`,
      });
    }

    if (createRes.status === 409) {
      const descRes = await fetch(
        `https://api.pinecone.io/indexes/${encodeURIComponent(TARGET_INDEX_NAME)}`,
        { method: "GET", headers }
      );
      const descData = (await descRes.json().catch(() => ({}))) as {
        schema?: { fields?: Record<string, Record<string, unknown>> };
        host?: string;
      };
      const fields = descData.schema?.fields ?? {};
      const embField = fields.embedding;
      const isValidDense =
        embField?.type === "dense_vector" &&
        embField?.dimension === 768 &&
        embField?.metric === "cosine";

      return NextResponse.json({
        ok: isValidDense,
        alreadyExists: true,
        indexName: TARGET_INDEX_NAME,
        host: descData.host ?? null,
        fields,
        message: isValidDense
          ? `"${TARGET_INDEX_NAME}" already exists with a valid raw dense_vector field "embedding" (768 dim, cosine). Set PINECONE_INDEX to "${TARGET_INDEX_NAME}" in Settings > Secrets and restart.`
          : `"${TARGET_INDEX_NAME}" already exists, but its schema does not match raw dense_vector (768 dim, cosine). Found fields: ${JSON.stringify(fields)}.`,
      }, { status: isValidDense ? 200 : 400 });
    }

    console.error(
      `[/api/admin/create-pinecone-index] HTTP ${createRes.status}:`,
      rawText.slice(0, 500)
    );

    const apiErrorMsg =
      typeof parsed.error === "object" &&
      parsed.error !== null &&
      "message" in parsed.error &&
      typeof (parsed.error as { message?: unknown }).message === "string"
        ? (parsed.error as { message: string }).message
        : typeof parsed.message === "string"
        ? parsed.message
        : rawText.slice(0, 220) || `Pinecone returned HTTP ${createRes.status}.`;

    return NextResponse.json(
      { error: `Pinecone could not create "${TARGET_INDEX_NAME}": ${apiErrorMsg}` },
      { status: createRes.status >= 400 && createRes.status < 600 ? createRes.status : 502 }
    );
  } catch (error) {
    console.error("[/api/admin/create-pinecone-index] Failed:", error);
    return NextResponse.json(
      { error: "Could not reach Pinecone right now. Please try again in a moment." },
      { status: 503 }
    );
  }
}
