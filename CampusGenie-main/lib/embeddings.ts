import { getGeminiClient } from "./gemini";

export const EMBEDDING_MODEL = "gemini-embedding-001";
export const EMBEDDING_DIMENSIONS = 768;

export async function generateEmbedding(
  text: string,
  taskType: "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY"
): Promise<number[]> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error("GEMINI_API_KEY_MISSING");
  }

  const result = await ai.models.embedContent({
    model: EMBEDDING_MODEL,
    contents: text,
    config: {
      outputDimensionality: EMBEDDING_DIMENSIONS,
      taskType,
    },
  });

  const values = result.embeddings?.[0]?.values;
  if (
    !Array.isArray(values) ||
    values.length !== EMBEDDING_DIMENSIONS ||
    values.some((v) => typeof v !== "number" || !Number.isFinite(v))
  ) {
    throw new Error(
      `Invalid embedding returned from ${EMBEDDING_MODEL}: expected ${EMBEDDING_DIMENSIONS} finite numbers.`
    );
  }

  return values;
}

export async function generateEmbeddingsBatch(
  texts: string[],
  taskType: "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY",
  concurrency = 4
): Promise<number[][]> {
  const results = new Array<number[]>(texts.length);
  const safeConcurrency = Math.max(1, Math.min(concurrency, 6));
  let nextIndex = 0;
  let firstError: unknown = null;

  async function worker() {
    while (firstError === null) {
      const current = nextIndex;
      if (current >= texts.length) return;
      nextIndex += 1;

      try {
        results[current] = await generateEmbedding(texts[current], taskType);
      } catch (err) {
        if (firstError === null) {
          firstError = err;
        }
        return;
      }
    }
  }

  const workers = Array.from(
    { length: Math.min(safeConcurrency, texts.length) },
    () => worker()
  );
  await Promise.all(workers);

  if (firstError !== null) {
    throw firstError;
  }

  return results;
}
