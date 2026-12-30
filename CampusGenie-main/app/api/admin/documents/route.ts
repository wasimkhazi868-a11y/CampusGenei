import { NextResponse } from "next/server";
import { ADMIN_PASSWORD_HEADER, verifyAdminPassword } from "@/lib/admin-auth";
import {
  buildPdfVectorPrefix,
  deleteVectorsBatched,
  describePineconeError,
  fetchMetadataBatched,
  getPineconeConfigStatus,
  listAllVectorIds,
} from "@/lib/pinecone";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import type { DocumentType } from "@/lib/types";

interface DocumentSummaryAccumulator {
  source: string;
  category: string;
  documentType: DocumentType | "faq";
  chunkCount: number;
  pages: Set<number>;
  isSample: boolean;
  addedAtMs: number;
}

function authorizeAdmin(request: Request, action: string): NextResponse | null {
  const limit = checkRateLimit(
    `admin-docs-${action}:${getClientIp(request)}`,
    30,
    60_000
  );
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please wait a moment and try again.", documents: [] },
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
          documents: [],
        },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { error: "Incorrect admin password.", documents: [] },
      { status: 401 }
    );
  }

  return null;
}

function ensurePineconeConfigured(): NextResponse | null {
  const status = getPineconeConfigStatus();
  if (status === "valid") return null;
  const err = describePineconeError(
    new Error(
      status === "missing_key"
        ? "PINECONE_API_KEY_MISSING"
        : "PINECONE_INDEX_MISSING"
    )
  );
  return NextResponse.json(
    { error: err.message, documents: [] },
    { status: err.status }
  );
}

export async function GET(request: Request) {
  const authError = authorizeAdmin(request, "list");
  if (authError) return authError;

  const configError = ensurePineconeConfigured();
  if (configError) return configError;

  try {
    const ids = await listAllVectorIds();
    if (ids.length === 0) {
      return NextResponse.json({ documents: [] });
    }

    const metadataById = await fetchMetadataBatched(ids);
    const grouped = new Map<string, DocumentSummaryAccumulator>();

    for (const meta of metadataById.values()) {
      const source =
        typeof meta.source === "string" && meta.source.trim().length > 0
          ? meta.source.trim()
          : "Unknown";
      const parsedTime =
        typeof meta.addedAt === "string" ? Date.parse(meta.addedAt) : NaN;
      const addedAtMs = Number.isFinite(parsedTime) ? parsedTime : 0;
      const docType: DocumentType | "faq" =
        meta.type === "handbook" ||
        meta.type === "syllabus" ||
        meta.type === "events" ||
        meta.type === "faq"
          ? meta.type
          : source === "FAQ"
          ? "faq"
          : "handbook";

      let group = grouped.get(source);
      if (!group) {
        group = {
          source,
          category:
            typeof meta.category === "string" && meta.category.trim().length > 0
              ? meta.category.trim()
              : "Academics",
          documentType: docType,
          chunkCount: 0,
          pages: new Set<number>(),
          isSample: Boolean(meta.isSample),
          addedAtMs,
        };
        grouped.set(source, group);
      }

      group.chunkCount += 1;
      if (typeof meta.page === "number" && Number.isFinite(meta.page) && meta.page > 0) {
        group.pages.add(meta.page);
      }
      if (addedAtMs > group.addedAtMs) {
        group.addedAtMs = addedAtMs;
      }
      if (meta.isSample) {
        group.isSample = true;
      }
    }

    const documents = Array.from(grouped.values())
      .sort((a, b) => b.addedAtMs - a.addedAtMs)
      .map((group) => ({
        source: group.source,
        category: group.category,
        documentType: group.documentType,
        chunkCount: group.chunkCount,
        pageCount: group.pages.size > 0 ? Math.max(...group.pages) : null,
        isSample: group.isSample,
        addedAt:
          group.addedAtMs > 0
            ? new Date(group.addedAtMs).toISOString().slice(0, 10)
            : new Date().toISOString().slice(0, 10),
      }));

    return NextResponse.json({ documents });
  } catch (error) {
    console.error("[/api/admin/documents GET] Pinecone read failed:", error);
    const { status, message } = describePineconeError(error);
    return NextResponse.json({ error: message, documents: [] }, { status });
  }
}

export async function DELETE(request: Request) {
  const authError = authorizeAdmin(request, "delete");
  if (authError) return authError;

  const configError = ensurePineconeConfigured();
  if (configError) return configError;

  let source = "";
  try {
    const body = (await request.json()) as { source?: unknown };
    source = typeof body.source === "string" ? body.source.trim() : "";
  } catch {
    return NextResponse.json(
      { error: "Provide a valid JSON body with the document name to delete." },
      { status: 400 }
    );
  }

  if (!source || source.length > 160) {
    return NextResponse.json(
      { error: "A valid document name is required." },
      { status: 400 }
    );
  }

  try {
    const prefix =
      source === "FAQ" ? "faq:" : buildPdfVectorPrefix(source);
    let candidateIds = await listAllVectorIds(prefix);
    let matchedIds: string[] = [];

    if (candidateIds.length > 0) {
      const metadata = await fetchMetadataBatched(candidateIds);
      matchedIds = candidateIds.filter(
        (id) => metadata.get(id)?.source === source
      );
    }

    // Fallback in case a record was stored with an alternate ID prefix (e.g., custom FAQ source)
    if (matchedIds.length === 0) {
      candidateIds = await listAllVectorIds();
      const metadata = await fetchMetadataBatched(candidateIds);
      matchedIds = candidateIds.filter(
        (id) => metadata.get(id)?.source === source
      );
    }

    if (matchedIds.length === 0) {
      return NextResponse.json(
        { error: `No document named "${source}" was found.` },
        { status: 404 }
      );
    }

    await deleteVectorsBatched(matchedIds);

    return NextResponse.json({
      ok: true,
      source,
      deletedChunks: matchedIds.length,
    });
  } catch (error) {
    console.error("[/api/admin/documents DELETE] Pinecone delete failed:", error);
    const { status, message } = describePineconeError(error);
    return NextResponse.json({ error: message }, { status });
  }
}
