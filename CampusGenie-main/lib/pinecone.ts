import {
  Pinecone,
  type Index,
  type RecordMetadata,
} from "@pinecone-database/pinecone";
import type { DocumentType, FaqCategory } from "./types";

export type PineconeChunkType = DocumentType | "faq";

export interface PineconeChunkMetadata {
  text: string;
  source: string;
  /** 1-based page number for PDF chunks; omitted for FAQs because Pinecone forbids null. */
  page?: number;
  type: PineconeChunkType;
  isSample: boolean;
  category: FaqCategory;
  addedAt: string; // ISO timestamp
}

export interface PineconeVectorRecord {
  id: string;
  values: number[];
  metadata: PineconeChunkMetadata;
}

export interface PineconeIndexInfo {
  mode: "documents" | "vectors";
  /** Dense vector field name for document-schema indexes (e.g. "embedding" or "vector"). */
  vectorField: string | null;
  /** Available schema field names for diagnostics when misconfigured. */
  schemaFieldNames: string[];
  /** Human-readable schema summary (no secrets) for diagnosing field mismatches. */
  schemaSummary: string;
}

export interface PineconeSearchHit {
  id: string;
  score: number;
  metadata: RecordMetadata;
}

const DEFAULT_UPSERT_BATCH = 50;
const DEFAULT_DELETE_BATCH = 500;
const DEFAULT_FETCH_BATCH = 100;
const MAX_LISTED_IDS = 10_000;
const SEARCH_METADATA_FIELDS = [
  "text",
  "source",
  "page",
  "type",
  "isSample",
  "category",
  "addedAt",
];

declare global {
  var __campusGeniePineconeClient: Pinecone | undefined;
  var __campusGeniePineconeKey: string | undefined;
  var __campusGeniePineconeIndex: Index<RecordMetadata> | undefined;
  var __campusGeniePineconeIndexKey: string | undefined;
  var __campusGeniePineconeInfo: Promise<PineconeIndexInfo> | undefined;
  var __campusGeniePineconeInfoKey: string | undefined;
}

function summarizeSchemaField(name: string, cfg: unknown): string {
  if (!cfg || typeof cfg !== "object") {
    return `${name} (unknown)`;
  }
  const obj = cfg as Record<string, unknown>;
  const parts: string[] = [];
  if (typeof obj.type === "string") {
    parts.push(`type=${obj.type}`);
  }
  if (typeof obj.dimension === "number") {
    parts.push(`dim=${obj.dimension}`);
  }
  if (typeof obj.metric === "string") {
    parts.push(`metric=${obj.metric}`);
  }
  if (obj.embed && typeof obj.embed === "object") {
    const embed = obj.embed as Record<string, unknown>;
    const model = typeof embed.model === "string" ? embed.model : "hosted";
    const dim = typeof embed.dimension === "number" ? `,dim=${embed.dimension}` : "";
    const metric = typeof embed.metric === "string" ? `,metric=${embed.metric}` : "";
    parts.push(`embed=${model}${dim}${metric}`);
  }
  if (obj.sparseEmbed && typeof obj.sparseEmbed === "object") {
    parts.push("sparseEmbed");
  }
  if (obj.fullTextSearch && typeof obj.fullTextSearch === "object") {
    parts.push("fullTextSearch");
  }
  if (typeof obj.model === "string") {
    parts.push(`model=${obj.model}`);
  }
  return parts.length > 0 ? `${name} (${parts.join(", ")})` : `${name} (metadata)`;
}

function isAcceptingExternalDenseVector(cfg: unknown): boolean {
  if (!cfg || typeof cfg !== "object") return false;
  const obj = cfg as Record<string, unknown>;
  const fieldType = typeof obj.type === "string" ? obj.type.toLowerCase() : "";

  if (fieldType === "dense_vector") {
    return true;
  }

  // Never send raw float[] embeddings to text/media/sparse/integrated-embedding fields
  if (
    fieldType === "string" ||
    fieldType === "media" ||
    fieldType === "sparse_vector" ||
    fieldType === "semantic_text" ||
    fieldType === "string_list" ||
    fieldType === "boolean" ||
    fieldType === "float" ||
    fieldType === "integer" ||
    "embed" in obj ||
    "sparseEmbed" in obj ||
    "model" in obj
  ) {
    return false;
  }

  return typeof obj.dimension === "number" && obj.dimension > 0;
}

function cleanEnvValue(raw: string | undefined, varName: string): string | null {
  if (!raw) return null;
  let cleaned = raw.trim();
  if (cleaned.startsWith(`${varName}=`)) {
    cleaned = cleaned.slice(`${varName}=`.length).trim();
  }
  if (
    (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
    (cleaned.startsWith("'") && cleaned.endsWith("'"))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }
  return cleaned || null;
}

export function getPineconeApiKey(): string | null {
  return cleanEnvValue(process.env.PINECONE_API_KEY, "PINECONE_API_KEY");
}

export function getPineconeIndexName(): string | null {
  return cleanEnvValue(process.env.PINECONE_INDEX, "PINECONE_INDEX");
}

export function getPineconeConfigStatus():
  | "missing_key"
  | "missing_index"
  | "valid" {
  if (!getPineconeApiKey()) return "missing_key";
  if (!getPineconeIndexName()) return "missing_index";
  return "valid";
}

function getPineconeClient(): Pinecone {
  const apiKey = getPineconeApiKey();
  if (!apiKey) {
    throw new Error("PINECONE_API_KEY_MISSING");
  }

  if (
    !globalThis.__campusGeniePineconeClient ||
    globalThis.__campusGeniePineconeKey !== apiKey
  ) {
    globalThis.__campusGeniePineconeClient = new Pinecone({ apiKey });
    globalThis.__campusGeniePineconeKey = apiKey;
    globalThis.__campusGeniePineconeIndex = undefined;
    globalThis.__campusGeniePineconeIndexKey = undefined;
    globalThis.__campusGeniePineconeInfo = undefined;
    globalThis.__campusGeniePineconeInfoKey = undefined;
  }

  return globalThis.__campusGeniePineconeClient;
}

export function getPineconeIndex(): Index<RecordMetadata> {
  const apiKey = getPineconeApiKey();
  if (!apiKey) {
    throw new Error("PINECONE_API_KEY_MISSING");
  }
  const indexName = getPineconeIndexName();
  if (!indexName) {
    throw new Error("PINECONE_INDEX_MISSING");
  }

  const client = getPineconeClient();
  const cacheKey = `${apiKey}:${indexName}`;

  if (
    !globalThis.__campusGeniePineconeIndex ||
    globalThis.__campusGeniePineconeIndexKey !== cacheKey
  ) {
    globalThis.__campusGeniePineconeIndex = client.index<RecordMetadata>({
      name: indexName,
    });
    globalThis.__campusGeniePineconeIndexKey = cacheKey;
  }

  return globalThis.__campusGeniePineconeIndex;
}

export async function getPineconeIndexInfo(): Promise<PineconeIndexInfo> {
  const apiKey = getPineconeApiKey();
  if (!apiKey) {
    throw new Error("PINECONE_API_KEY_MISSING");
  }
  const indexName = getPineconeIndexName();
  if (!indexName) {
    throw new Error("PINECONE_INDEX_MISSING");
  }

  const client = getPineconeClient();
  const cacheKey = `${apiKey}:${indexName}`;

  if (
    !globalThis.__campusGeniePineconeInfo ||
    globalThis.__campusGeniePineconeInfoKey !== cacheKey
  ) {
    globalThis.__campusGeniePineconeInfoKey = cacheKey;
    globalThis.__campusGeniePineconeInfo = client
      .describeIndex(indexName)
      .then((model): PineconeIndexInfo => {
        const fields = model.schema?.fields ?? {};
        const fieldEntries = Object.entries(fields);
        const schemaFieldNames = fieldEntries.map(([name]) => name);
        const schemaSummary = fieldEntries
          .map(([name, cfg]) => summarizeSchemaField(name, cfg))
          .join("; ");

        const customDenseFields = fieldEntries.filter(
          ([name, cfg]) =>
            name !== "_values" && isAcceptingExternalDenseVector(cfg)
        );
        const hasReservedValues = "_values" in fields;

        // Legacy / vectors-API indexes expose reserved `_values` and `_sparse_values` fields.
        if (hasReservedValues && customDenseFields.length === 0) {
          console.info(
            `[pinecone] Index "${indexName}" detected mode=vectors`
          );
          return {
            mode: "vectors",
            vectorField: null,
            schemaFieldNames,
            schemaSummary,
          };
        }

        // Document-schema index: pick the 768-dim dense_vector field (prefer exact dimension match).
        const exactMatch = customDenseFields.find(
          ([, cfg]) =>
            cfg !== null &&
            typeof cfg === "object" &&
            "dimension" in cfg &&
            cfg.dimension === 768
        );
        const chosen = exactMatch ?? customDenseFields[0];
        const vectorField = chosen ? chosen[0] : null;

        console.info(
          `[pinecone] Index "${indexName}" detected mode=documents vectorField=${vectorField ?? "none"} schema=[${schemaSummary}]`
        );

        return {
          mode: "documents",
          vectorField,
          schemaFieldNames,
          schemaSummary,
        };
      })
      .catch((err) => {
        globalThis.__campusGeniePineconeInfo = undefined;
        throw err;
      });
  }

  return globalThis.__campusGeniePineconeInfo;
}

function normalizeIdPart(value: string): string {
  return value
    .replace(/[^a-zA-Z0-9._\-]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "");
}

export function buildFaqVectorId(faqId: string): string {
  return `faq:${normalizeIdPart(faqId)}`;
}

export function buildPdfVectorPrefix(filename: string): string {
  return `pdf:${normalizeIdPart(filename)}:`;
}

export function buildPdfVectorId(
  filename: string,
  page: number,
  chunkIndex: number
): string {
  return `${buildPdfVectorPrefix(filename)}p${page}:c${chunkIndex}`;
}

export function toRecordMetadata(meta: PineconeChunkMetadata): RecordMetadata {
  const out: RecordMetadata = {
    text: meta.text,
    source: meta.source,
    type: meta.type,
    isSample: meta.isSample,
    category: meta.category,
    addedAt: meta.addedAt,
  };
  if (
    typeof meta.page === "number" &&
    Number.isFinite(meta.page) &&
    meta.page > 0
  ) {
    out.page = meta.page;
  }
  return out;
}

function extractMetadataFields(raw: Record<string, unknown>): RecordMetadata {
  const out: RecordMetadata = {};
  for (const key of SEARCH_METADATA_FIELDS) {
    const val = raw[key];
    if (
      typeof val === "string" ||
      typeof val === "number" ||
      typeof val === "boolean"
    ) {
      out[key] = val;
    }
  }
  return out;
}

export async function listAllVectorIds(prefix?: string): Promise<string[]> {
  const index = getPineconeIndex();
  const info = await getPineconeIndexInfo();
  const ids: string[] = [];
  let paginationToken: string | undefined;

  while (ids.length < MAX_LISTED_IDS) {
    if (info.mode === "documents") {
      const page = await index.documents.list({
        ...(prefix ? { prefix } : {}),
        limit: 100,
        ...(paginationToken ? { paginationToken } : {}),
      });

      for (const doc of page.documents ?? []) {
        if (doc._id) {
          ids.push(doc._id);
        }
      }

      paginationToken = page.pagination?.next;
      if (!paginationToken) break;
    } else {
      const page = await index.listPaginated({
        ...(prefix ? { prefix } : {}),
        limit: 100,
        ...(paginationToken ? { paginationToken } : {}),
      });

      for (const item of page.vectors ?? []) {
        if (item.id) {
          ids.push(item.id);
        }
      }

      paginationToken = page.pagination?.next;
      if (!paginationToken) break;
    }
  }

  return ids;
}

export async function hasAnyVectorRecord(): Promise<boolean> {
  const index = getPineconeIndex();
  const info = await getPineconeIndexInfo();

  if (info.mode === "documents") {
    const page = await index.documents.list({ limit: 1 });
    return (page.documents ?? []).length > 0;
  }

  const stats = await index.describeIndexStats();
  return (stats.totalRecordCount ?? 0) > 0;
}

export async function fetchMetadataBatched(
  ids: string[],
  batchSize = DEFAULT_FETCH_BATCH
): Promise<Map<string, RecordMetadata>> {
  const index = getPineconeIndex();
  const info = await getPineconeIndexInfo();
  const result = new Map<string, RecordMetadata>();

  for (let i = 0; i < ids.length; i += batchSize) {
    const batch = ids.slice(i, i + batchSize);
    if (batch.length === 0) continue;

    if (info.mode === "documents") {
      const response = await index.documents.fetch({ ids: batch });
      for (const [id, doc] of Object.entries(response.documents ?? {})) {
        if (doc && typeof doc === "object") {
          result.set(id, extractMetadataFields(doc as Record<string, unknown>));
        }
      }
    } else {
      const response = await index.fetch({ ids: batch });
      for (const [id, record] of Object.entries(response.records ?? {})) {
        if (record?.metadata) {
          result.set(id, record.metadata);
        }
      }
    }
  }

  return result;
}

export async function upsertVectorsBatched(
  records: PineconeVectorRecord[],
  batchSize = DEFAULT_UPSERT_BATCH
): Promise<void> {
  if (records.length === 0) return;
  const index = getPineconeIndex();
  const info = await getPineconeIndexInfo();

  if (info.mode === "documents") {
    if (!info.vectorField) {
      throw new Error(
        `PINECONE_DENSE_FIELD_MISSING:${info.schemaSummary || info.schemaFieldNames.join(",")}`
      );
    }
    const vectorField = info.vectorField;

    for (let i = 0; i < records.length; i += batchSize) {
      const documents = records.slice(i, i + batchSize).map((rec) => {
        const meta = toRecordMetadata(rec.metadata);
        return {
          _id: rec.id,
          [vectorField]: rec.values,
          ...meta,
        };
      });
      await index.documents.upsert({ documents });
    }
    return;
  }

  for (let i = 0; i < records.length; i += batchSize) {
    const batch = records.slice(i, i + batchSize).map((rec) => ({
      id: rec.id,
      values: rec.values,
      metadata: toRecordMetadata(rec.metadata),
    }));
    await index.upsert({ records: batch });
  }
}

export async function deleteVectorsBatched(
  ids: string[],
  batchSize = DEFAULT_DELETE_BATCH
): Promise<void> {
  if (ids.length === 0) return;
  const index = getPineconeIndex();
  const info = await getPineconeIndexInfo();

  for (let i = 0; i < ids.length; i += batchSize) {
    const batch = ids.slice(i, i + batchSize);
    if (info.mode === "documents") {
      await index.documents.delete({ ids: batch });
    } else {
      await index.deleteMany({ ids: batch });
    }
  }
}

export async function queryDenseVectors(
  queryVector: number[],
  topK: number
): Promise<{
  hits: PineconeSearchHit[];
  totalKnown: number | null;
}> {
  const index = getPineconeIndex();
  const info = await getPineconeIndexInfo();

  if (info.mode === "documents") {
    if (!info.vectorField) {
      throw new Error(
        `PINECONE_DENSE_FIELD_MISSING:${info.schemaSummary || info.schemaFieldNames.join(",")}`
      );
    }

    const response = await index.documents.search({
      scoreBy: [
        {
          type: "dense_vector",
          field: info.vectorField,
          values: queryVector,
        },
      ],
      topK,
      includeFields: SEARCH_METADATA_FIELDS,
    });

    const hits: PineconeSearchHit[] = (response.matches ?? []).map((match) => ({
      id: match._id,
      score: typeof match._score === "number" ? match._score : -1,
      metadata: extractMetadataFields(match as Record<string, unknown>),
    }));

    return { hits, totalKnown: null };
  }

  const stats = await index.describeIndexStats();
  const totalCount = stats.totalRecordCount ?? 0;
  if (totalCount === 0) {
    return { hits: [], totalKnown: 0 };
  }

  const queryResponse = await index.query({
    vector: queryVector,
    topK,
    includeMetadata: true,
  });

  const hits: PineconeSearchHit[] = (queryResponse.matches ?? []).map(
    (match) => ({
      id: match.id,
      score: typeof match.score === "number" ? match.score : -1,
      metadata: match.metadata ?? {},
    })
  );

  return { hits, totalKnown: totalCount };
}

export function describePineconeError(error: unknown): {
  status: number;
  message: string;
} {
  const raw = error instanceof Error ? error.message : String(error ?? "");
  const lower = raw.toLowerCase();

  if (raw === "PINECONE_API_KEY_MISSING") {
    return {
      status: 503,
      message:
        "PINECONE_API_KEY is not set on the server yet. Add it in Settings > Secrets, .env.local, or Vercel Environment Variables.",
    };
  }

  if (raw === "PINECONE_INDEX_MISSING") {
    return {
      status: 503,
      message:
        "PINECONE_INDEX is not set on the server yet. Add the name of your existing 768-dimension cosine Pinecone index in Settings > Secrets, .env.local, or Vercel Environment Variables.",
    };
  }

  if (raw.startsWith("PINECONE_DENSE_FIELD_MISSING:")) {
    const found = raw.slice("PINECONE_DENSE_FIELD_MISSING:".length);
    const hasIntegratedEmbed =
      found.toLowerCase().includes("embed=") ||
      found.toLowerCase().includes("semantic_text");
    const guidance = hasIntegratedEmbed
      ? "That field uses Pinecone's built-in embedding model, which cannot accept 768-dimension Gemini embeddings. Create a new Pinecone index with a dense_vector field (dimension 768, metric cosine) and point PINECONE_INDEX to it."
      : "Create a Pinecone index with a dense_vector field (dimension 768, metric cosine) and point PINECONE_INDEX to it. Pinecone index schemas cannot be changed after creation.";
    return {
      status: 400,
      message: `The Pinecone index schema does not contain a dense_vector field for Gemini embeddings (found: ${found || "none"}). ${guidance}`,
    };
  }

  if (
    lower.includes("unauthorized") ||
    lower.includes("invalid api key") ||
    lower.includes("401") ||
    lower.includes("403")
  ) {
    return {
      status: 403,
      message:
        "Could not authenticate with Pinecone. Check PINECONE_API_KEY in Settings > Secrets, .env.local, or Vercel.",
    };
  }

  if (lower.includes("not found") || lower.includes("404")) {
    return {
      status: 404,
      message:
        "The Pinecone index named in PINECONE_INDEX was not found. Confirm the exact index name and project.",
    };
  }

  if (lower.includes("dimension") && lower.includes("match")) {
    return {
      status: 400,
      message:
        "Pinecone index dimension mismatch. The index named in PINECONE_INDEX must use 768 dimensions and cosine similarity.",
    };
  }

  if (
    lower.includes("429") ||
    lower.includes("rate limit") ||
    lower.includes("quota")
  ) {
    return {
      status: 429,
      message:
        "Pinecone hit a temporary rate limit. Wait a few seconds and try again.",
    };
  }

  if (
    lower.includes("timeout") ||
    lower.includes("enotfound") ||
    lower.includes("econnrefused") ||
    lower.includes("fetch failed")
  ) {
    return {
      status: 503,
      message:
        "Could not reach Pinecone right now. Please try again in a moment.",
    };
  }

  return {
    status: 502,
    message:
      "Vector search storage (Pinecone) is temporarily unavailable. Please try again in a moment.",
  };
}
