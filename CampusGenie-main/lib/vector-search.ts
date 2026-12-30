import { generateEmbeddingsBatch } from "./embeddings";
import {
  getPineconeConfigStatus,
  getPineconeIndexName,
  hasAnyVectorRecord,
  queryDenseVectors,
} from "./pinecone";
import { FAQ_CATEGORIES } from "./sample-data";
import type { DocumentType, FaqCategory, SourceCitation } from "./types";

/**
 * Calibrated for Pinecone raw cosine similarity (`-1..1`) using `gemini-embedding-001` (768 dims).
 * Measured against English `data/faqs.json`:
 *   - English exact/close/short relevant: 0.6916 – 0.8136
 *   - Hindi relevant queries: 0.6865 – 0.8179
 *   - Kannada relevant queries: 0.6674 – 0.8095
 *   - Marathi relevant queries: 0.6464 – 0.8069
 *   - Unrelated queries (en/hi/mr/kn): 0.4980 – 0.6365
 * 0.64 sits cleanly in the [0.6365, 0.6464] gap across all four languages.
 * Override via VECTOR_MIN_SCORE if tuning against real college PDFs.
 */
export const DEFAULT_MIN_SCORE = 0.64;
export const VECTOR_TOP_K = 4;
const SYLLABUS_MIN_SCORE = 0.48;
const SYLLABUS_QUERY_TOP_K = 12;
const MAX_SYLLABUS_CHUNKS_PER_SUBJECT = 3;

export interface RetrievedChunk {
  chunkKey: string;
  text: string;
  source: string;
  page: number | null;
  category: FaqCategory;
  documentType?: DocumentType | "faq";
  isSample: boolean;
  score: number;
}

export interface VectorScoreSummary {
  id: string;
  source: string;
  score: number;
}

export function getMinRelevanceScore(): number {
  const envValue = process.env.VECTOR_MIN_SCORE;
  if (!envValue) return DEFAULT_MIN_SCORE;
  const parsed = Number(envValue);
  if (Number.isFinite(parsed) && parsed >= -1 && parsed <= 1) {
    return parsed;
  }
  return DEFAULT_MIN_SCORE;
}

export function getActiveVectorIndexName(): string {
  return getPineconeIndexName() ?? "(unset PINECONE_INDEX)";
}

export function isVectorIndexError(error: unknown): boolean {
  const raw = error instanceof Error ? error.message : String(error ?? "");
  const lower = raw.toLowerCase();
  return (
    raw === "PINECONE_API_KEY_MISSING" ||
    raw === "PINECONE_INDEX_MISSING" ||
    raw.startsWith("PINECONE_DENSE_FIELD_MISSING:") ||
    lower.includes("not found") ||
    lower.includes("404") ||
    lower.includes("dimension") ||
    lower.includes("document schema")
  );
}

function normalizeCategory(raw: unknown): FaqCategory {
  if (typeof raw === "string") {
    const match = FAQ_CATEGORIES.find(
      (cat) => cat.toLowerCase() === raw.trim().toLowerCase()
    );
    if (match) return match;
  }
  return "Academics";
}

function normalizeDocumentType(
  raw: unknown,
  source: string
): DocumentType | "faq" {
  if (raw === "handbook" || raw === "syllabus" || raw === "events" || raw === "faq") {
    return raw;
  }
  return source === "FAQ" ? "faq" : "handbook";
}

export async function searchRelevantChunks(queryVector: number[]): Promise<{
  chunks: RetrievedChunk[];
  totalChunksInCollection: number;
  resultCount: number;
  topScore: number | null;
  topScores: VectorScoreSummary[];
  minScore: number;
}> {
  const minScore = getMinRelevanceScore();
  const { hits, totalKnown } = await queryDenseVectors(
    queryVector,
    VECTOR_TOP_K
  );

  // When a document-schema index returns 0 hits, check via documents.list({ limit: 1 })
  // whether the index is genuinely empty (so chat doesn't falsely say "I don't know").
  let totalChunksInCollection = totalKnown ?? hits.length;
  if (hits.length === 0 && totalKnown === null) {
    const hasAny = await hasAnyVectorRecord();
    totalChunksInCollection = hasAny ? 1 : 0;
  } else if (hits.length > 0 && totalKnown === null) {
    totalChunksInCollection = Math.max(hits.length, 1);
  }

  if (totalChunksInCollection === 0) {
    return {
      chunks: [],
      totalChunksInCollection: 0,
      resultCount: 0,
      topScore: null,
      topScores: [],
      minScore,
    };
  }

  const allCandidates: RetrievedChunk[] = [];
  const topScores: VectorScoreSummary[] = [];

  for (const hit of hits) {
    const meta = hit.metadata;
    const score = typeof hit.score === "number" ? hit.score : -1;
    const source =
      typeof meta?.source === "string" && meta.source.trim().length > 0
        ? meta.source.trim()
        : "Unknown";
    const text = typeof meta?.text === "string" ? meta.text : "";

    topScores.push({
      id: hit.id,
      source,
      score,
    });

    if (!text.trim()) continue;

    const page =
      typeof meta?.page === "number" && Number.isFinite(meta.page) && meta.page > 0
        ? meta.page
        : null;

    allCandidates.push({
      chunkKey: hit.id,
      text,
      source,
      page,
      category: normalizeCategory(meta?.category),
      documentType: normalizeDocumentType(meta?.type, source),
      isSample: Boolean(meta?.isSample),
      score,
    });
  }

  const topScore = topScores.length > 0 ? topScores[0].score : null;
  const relevant = allCandidates.filter((item) => item.score >= minScore);

  return {
    chunks: relevant,
    totalChunksInCollection,
    resultCount: hits.length,
    topScore,
    topScores,
    minScore,
  };
}

const GENERIC_SUBJECT_WORDS = new Set([
  "and",
  "the",
  "for",
  "with",
  "using",
  "into",
  "bca",
  "sem",
  "semester",
  "unit",
  "paper",
  "part",
  "lab",
]);

function extractSubjectTokens(subjectName: string): string[] {
  return subjectName
    .toLowerCase()
    .split(/[^a-z0-9]+/u)
    .map((token) => token.trim())
    .filter((token) => token.length >= 2 && !GENERIC_SUBJECT_WORDS.has(token));
}

/**
 * Retrieves uploaded syllabus chunks (`type === "syllabus"`) relevant to each subject.
 * Returns an empty list per subject gracefully if Pinecone is unconfigured or has no matching syllabus.
 */
export async function searchSyllabusForSubjects(
  subjects: Array<{ name: string; weakTopics?: string }>
): Promise<Map<string, RetrievedChunk[]>> {
  const result = new Map<string, RetrievedChunk[]>();
  for (const subject of subjects) {
    result.set(subject.name, []);
  }

  if (subjects.length === 0 || getPineconeConfigStatus() !== "valid") {
    return result;
  }

  try {
    const queries = subjects.map((subject) =>
      subject.weakTopics?.trim()
        ? `${subject.name} syllabus units modules topics ${subject.weakTopics.trim()}`
        : `${subject.name} syllabus units modules topics`
    );

    const queryVectors = await generateEmbeddingsBatch(
      queries,
      "RETRIEVAL_QUERY"
    );

    await Promise.all(
      subjects.map(async (subject, idx) => {
        const vector = queryVectors[idx];
        if (!vector) return;

        const { hits } = await queryDenseVectors(vector, SYLLABUS_QUERY_TOP_K);
        const tokens = extractSubjectTokens(subject.name);

        const candidates: Array<RetrievedChunk & { rankScore: number }> = [];
        const seenChunkKeys = new Set<string>();

        for (const hit of hits) {
          const meta = hit.metadata;
          const score = typeof hit.score === "number" ? hit.score : -1;
          const docType = typeof meta?.type === "string" ? meta.type : "";
          const source =
            typeof meta?.source === "string" && meta.source.trim().length > 0
              ? meta.source.trim()
              : "Unknown";
          const text = typeof meta?.text === "string" ? meta.text.trim() : "";

          if (docType !== "syllabus" || !text || score < SYLLABUS_MIN_SCORE) {
            continue;
          }
          if (seenChunkKeys.has(hit.id)) continue;
          seenChunkKeys.add(hit.id);

          const haystack = `${source} ${text}`.toLowerCase();
          const matchedTokens = tokens.filter((tok) => haystack.includes(tok));
          const keywordBonus =
            tokens.length > 0 ? (matchedTokens.length / tokens.length) * 0.14 : 0;

          const page =
            typeof meta?.page === "number" &&
            Number.isFinite(meta.page) &&
            meta.page > 0
              ? meta.page
              : null;

          candidates.push({
            chunkKey: hit.id,
            text,
            source,
            page,
            category: normalizeCategory(meta?.category),
            documentType: "syllabus",
            isSample: Boolean(meta?.isSample),
            score,
            rankScore: score + keywordBonus,
          });
        }

        candidates.sort((a, b) => b.rankScore - a.rankScore);
        result.set(
          subject.name,
          candidates.slice(0, MAX_SYLLABUS_CHUNKS_PER_SUBJECT).map((c) => ({
            chunkKey: c.chunkKey,
            text: c.text,
            source: c.source,
            page: c.page,
            category: c.category,
            documentType: c.documentType,
            isSample: c.isSample,
            score: c.score,
          }))
        );
      })
    );
  } catch (error) {
    console.warn("[planner] Syllabus vector lookup skipped:", error);
  }

  return result;
}

const QUIZ_SYLLABUS_QUERY_TOP_K = 24;
const MAX_QUIZ_SYLLABUS_CHUNKS = 6;

export interface QuizSyllabusLookupResult {
  chunks: RetrievedChunk[];
  status: "ok" | "unconfigured" | "error";
}

/**
 * Retrieves uploaded syllabus chunks (`type === "syllabus"`) for a single quiz subject.
 * Applies strict relevance checks (subject token match or high semantic similarity) so
 * unrelated subjects do not borrow chapters from other subjects in a multi-subject syllabus PDF.
 */
export async function searchSyllabusForQuizSubject(
  subjectName: string
): Promise<QuizSyllabusLookupResult> {
  const cleanName = subjectName.trim();
  if (!cleanName || getPineconeConfigStatus() !== "valid") {
    return { chunks: [], status: "unconfigured" };
  }

  try {
    const queryText = `${cleanName} syllabus units modules topics chapters course content`;
    const [queryVector] = await generateEmbeddingsBatch(
      [queryText],
      "RETRIEVAL_QUERY"
    );
    if (!queryVector) {
      return { chunks: [], status: "error" };
    }

    const { hits } = await queryDenseVectors(
      queryVector,
      QUIZ_SYLLABUS_QUERY_TOP_K
    );
    const tokens = extractSubjectTokens(cleanName);
    const candidates: Array<RetrievedChunk & { rankScore: number }> = [];
    const seenChunkKeys = new Set<string>();

    for (const hit of hits) {
      const meta = hit.metadata;
      const score = typeof hit.score === "number" ? hit.score : -1;
      const docType = typeof meta?.type === "string" ? meta.type : "";
      const source =
        typeof meta?.source === "string" && meta.source.trim().length > 0
          ? meta.source.trim()
          : "Unknown";
      const text = typeof meta?.text === "string" ? meta.text.trim() : "";

      if (docType !== "syllabus" || !text) continue;
      if (seenChunkKeys.has(hit.id)) continue;

      const haystack = `${source} ${text}`.toLowerCase();
      const matchedTokens = tokens.filter((tok) => haystack.includes(tok));
      const tokenMatchRatio =
        tokens.length > 0 ? matchedTokens.length / tokens.length : 0;

      const isRelevant =
        (matchedTokens.length > 0 && score >= 0.46) || score >= 0.62;
      if (!isRelevant) continue;

      seenChunkKeys.add(hit.id);

      const page =
        typeof meta?.page === "number" &&
        Number.isFinite(meta.page) &&
        meta.page > 0
          ? meta.page
          : null;

      candidates.push({
        chunkKey: hit.id,
        text,
        source,
        page,
        category: normalizeCategory(meta?.category),
        documentType: "syllabus",
        isSample: Boolean(meta?.isSample),
        score,
        rankScore: score + tokenMatchRatio * 0.18,
      });
    }

    candidates.sort((a, b) => b.rankScore - a.rankScore);

    return {
      chunks: candidates.slice(0, MAX_QUIZ_SYLLABUS_CHUNKS).map((c) => ({
        chunkKey: c.chunkKey,
        text: c.text,
        source: c.source,
        page: c.page,
        category: c.category,
        documentType: c.documentType,
        isSample: c.isSample,
        score: c.score,
      })),
      status: "ok",
    };
  } catch (error) {
    console.warn("[quiz] Syllabus lookup failed:", error);
    return { chunks: [], status: "error" };
  }
}

export function chunksToSources(chunks: RetrievedChunk[]): SourceCitation[] {
  const seen = new Set<string>();
  const sources: SourceCitation[] = [];

  for (const chunk of chunks) {
    const key = `${chunk.source}:${chunk.page ?? ""}:${chunk.category}:${chunk.chunkKey}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const firstLine = chunk.text.split("\n")[0]?.replace(/^Question:\s*/i, "").trim();
    const rawExcerpt =
      chunk.source === "FAQ" && firstLine && firstLine.length > 0
        ? firstLine
        : chunk.text.replace(/\s+/g, " ").trim();
    const excerpt =
      rawExcerpt.length > 130
        ? `${rawExcerpt.slice(0, 127).trim()}…`
        : rawExcerpt;

    sources.push({
      id: chunk.chunkKey,
      source: chunk.source,
      ...(typeof chunk.page === "number" ? { page: chunk.page } : {}),
      category: chunk.category,
      ...(chunk.documentType ? { documentType: chunk.documentType } : {}),
      excerpt,
      isSample: Boolean(chunk.isSample),
    });
  }

  return sources;
}
