import { NextResponse } from "next/server";
import { extractText } from "unpdf";
import { ADMIN_PASSWORD_HEADER, verifyAdminPassword } from "@/lib/admin-auth";
import { EMBEDDING_DIMENSIONS, generateEmbeddingsBatch } from "@/lib/embeddings";
import { getGeminiClient } from "@/lib/gemini";
import {
  MAX_CHUNKS_PER_DOCUMENT,
  MAX_PDF_BYTES,
  isPdfMagicHeader,
  sanitizePdfFilename,
  splitPageIntoChunks,
} from "@/lib/pdf-chunks";
import {
  buildPdfVectorId,
  buildPdfVectorPrefix,
  deleteVectorsBatched,
  describePineconeError,
  getPineconeConfigStatus,
  getPineconeIndexInfo,
  listAllVectorIds,
  upsertVectorsBatched,
  type PineconeVectorRecord,
} from "@/lib/pinecone";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { FAQ_CATEGORIES } from "@/lib/sample-data";
import {
  DOCUMENT_TYPE_OPTIONS,
  type DocumentType,
  type FaqCategory,
} from "@/lib/types";

export const maxDuration = 60;

function parseDocumentType(value: FormDataEntryValue | null): DocumentType | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  const match = DOCUMENT_TYPE_OPTIONS.find((opt) => opt.value === normalized);
  return match ? match.value : null;
}

function parseCategory(value: FormDataEntryValue | null): FaqCategory {
  if (typeof value === "string") {
    const match = FAQ_CATEGORIES.find(
      (cat) => cat.toLowerCase() === value.trim().toLowerCase()
    );
    if (match) return match;
  }
  return "Academics";
}

export async function POST(request: Request) {
  const limit = checkRateLimit(
    `admin-upload:${getClientIp(request)}`,
    10,
    60_000
  );
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: "Too many upload attempts. Please wait a minute and try again.",
      },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      }
    );
  }

  // 1. Server-side admin password check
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

  // 2. Ensure Gemini and Pinecone are configured before processing the file
  if (!getGeminiClient()) {
    return NextResponse.json(
      {
        error:
          "GEMINI_API_KEY is not set on the server yet. Add it in Settings > Secrets, .env.local, or Vercel Environment Variables.",
      },
      { status: 503 }
    );
  }

  const pineconeStatus = getPineconeConfigStatus();
  if (pineconeStatus !== "valid") {
    const { status, message } = describePineconeError(
      new Error(
        pineconeStatus === "missing_key"
          ? "PINECONE_API_KEY_MISSING"
          : "PINECONE_INDEX_MISSING"
      )
    );
    return NextResponse.json({ error: message }, { status });
  }

  // 3. Parse multipart form data
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Could not read the uploaded form data. Send a PDF file using multipart/form-data." },
      { status: 400 }
    );
  }

  const fileEntry = formData.get("file");
  if (!(fileEntry instanceof File)) {
    return NextResponse.json(
      { error: "Please choose a PDF file to upload." },
      { status: 400 }
    );
  }

  if (fileEntry.size === 0) {
    return NextResponse.json(
      { error: "The selected file is empty." },
      { status: 400 }
    );
  }

  if (fileEntry.size > MAX_PDF_BYTES) {
    return NextResponse.json(
      {
        error:
          "This file is larger than 4 MB. Please compress it or split it into smaller PDFs under 4 MB.",
      },
      { status: 413 }
    );
  }

  const safeFilename = sanitizePdfFilename(fileEntry.name);
  const hasPdfExtension = fileEntry.name.toLowerCase().endsWith(".pdf");
  const hasAllowedMime =
    fileEntry.type === "" ||
    fileEntry.type === "application/pdf" ||
    fileEntry.type === "application/octet-stream";

  if (!hasPdfExtension || !hasAllowedMime) {
    return NextResponse.json(
      { error: "Only PDF files (.pdf) are accepted." },
      { status: 400 }
    );
  }

  const category = parseCategory(formData.get("category"));
  const documentType = parseDocumentType(formData.get("documentType"));
  if (!documentType) {
    return NextResponse.json(
      {
        error: "Choose a document type: Handbook, Syllabus, or Events.",
      },
      { status: 400 }
    );
  }
  const bytes = new Uint8Array(await fileEntry.arrayBuffer());

  if (!isPdfMagicHeader(bytes)) {
    return NextResponse.json(
      {
        error:
          "This file is not a valid PDF document (missing PDF header). Upload a real text-based PDF.",
      },
      { status: 400 }
    );
  }

  // 4. Extract text page by page with unpdf
  let totalPages = 0;
  let pages: string[] = [];
  try {
    const extracted = await extractText(bytes, { mergePages: false });
    totalPages = extracted.totalPages;
    pages = Array.isArray(extracted.text) ? extracted.text : [extracted.text];
  } catch (err) {
    console.error("[/api/admin/upload] unpdf extraction failed:", err);
    return NextResponse.json(
      {
        error:
          "Could not read text from this PDF. Make sure it is not password-protected or corrupted.",
      },
      { status: 400 }
    );
  }

  // 5. Split each page into chunks while keeping the 1-based page number
  const pendingChunks: Array<{
    chunkKey: string;
    page: number;
    text: string;
  }> = [];
  let pagesWithText = 0;

  pages.forEach((pageText, index) => {
    const pageNumber = index + 1;
    const chunks = splitPageIntoChunks(pageText ?? "");
    if (chunks.length > 0) {
      pagesWithText += 1;
    }
    chunks.forEach((chunkText, chunkIndex) => {
      pendingChunks.push({
        chunkKey: buildPdfVectorId(safeFilename, pageNumber, chunkIndex),
        page: pageNumber,
        text: chunkText,
      });
    });
  });

  if (pendingChunks.length === 0) {
    return NextResponse.json(
      {
        error:
          "No selectable text was found in this PDF. Scanned image PDFs are not supported — please upload a text-based PDF.",
      },
      { status: 400 }
    );
  }

  if (pendingChunks.length > MAX_CHUNKS_PER_DOCUMENT) {
    return NextResponse.json(
      {
        error: `This PDF produced ${pendingChunks.length} text chunks, which exceeds the ${MAX_CHUNKS_PER_DOCUMENT}-chunk safety limit per upload. Split it into smaller PDFs and try again.`,
      },
      { status: 400 }
    );
  }

  // 5b. Fail fast before embedding if the Pinecone index cannot accept raw Gemini dense vectors
  try {
    const info = await getPineconeIndexInfo();
    if (info.mode === "documents" && !info.vectorField) {
      const err = describePineconeError(
        new Error(
          `PINECONE_DENSE_FIELD_MISSING:${info.schemaSummary || info.schemaFieldNames.join(",")}`
        )
      );
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
  } catch (error) {
    console.error("[/api/admin/upload] Pinecone schema check failed:", error);
    const { status, message } = describePineconeError(error);
    return NextResponse.json({ error: message }, { status });
  }

  // 6. Generate embeddings for ALL new chunks before replacing old vectors
  //    (so a rate limit or failure never wipes out a previously uploaded copy)
  const recordsToUpsert: PineconeVectorRecord[] = [];
  const uploadedAt = new Date().toISOString();

  try {
    const embeddings = await generateEmbeddingsBatch(
      pendingChunks.map((chunk) => chunk.text),
      "RETRIEVAL_DOCUMENT",
      4
    );

    pendingChunks.forEach((chunk, idx) => {
      recordsToUpsert.push({
        id: chunk.chunkKey,
        values: embeddings[idx],
        metadata: {
          text: chunk.text,
          source: safeFilename,
          page: chunk.page,
          type: documentType,
          isSample: false,
          category,
          addedAt: uploadedAt,
        },
      });
    });
  } catch (error) {
    const raw = error instanceof Error ? error.message : String(error ?? "");
    const lower = raw.toLowerCase();

    if (
      lower.includes("429") ||
      lower.includes("resource_exhausted") ||
      lower.includes("quota")
    ) {
      return NextResponse.json(
        {
          error:
            "Gemini hit a temporary rate limit while creating embeddings. Wait a few seconds and try uploading again. Any previous version of this PDF was kept.",
        },
        { status: 429 }
      );
    }

    if (
      lower.includes("api_key_invalid") ||
      lower.includes("permission_denied") ||
      lower.includes("invalid api key")
    ) {
      return NextResponse.json(
        {
          error:
            "Could not authenticate with Gemini to embed this PDF. Check GEMINI_API_KEY in Settings > Secrets, .env.local, or Vercel.",
        },
        { status: 403 }
      );
    }

    console.error("[/api/admin/upload] Embedding failed:", error);
    return NextResponse.json(
      {
        error:
          "Failed to create embeddings for this PDF. Any previous copy in Pinecone was kept.",
      },
      { status: 502 }
    );
  }

  // 7. Upsert new vectors safely first, then delete only obsolete vectors for this filename
  //    so re-uploading never creates a gap where the document temporarily disappears.
  try {
    const prefix = buildPdfVectorPrefix(safeFilename);
    const existingIds = await listAllVectorIds(prefix);
    const newIdSet = new Set(recordsToUpsert.map((rec) => rec.id));

    await upsertVectorsBatched(recordsToUpsert);

    const staleIds = existingIds.filter((id) => !newIdSet.has(id));
    await deleteVectorsBatched(staleIds);

    return NextResponse.json({
      ok: true,
      filename: safeFilename,
      category,
      documentType,
      totalPages,
      pagesWithText,
      chunksSaved: recordsToUpsert.length,
      replacedChunks: existingIds.length,
      dimensions: EMBEDDING_DIMENSIONS,
    });
  } catch (error) {
    console.error("[/api/admin/upload] Pinecone save failed:", error);
    const { status, message } = describePineconeError(error);
    return NextResponse.json({ error: message }, { status });
  }
}
