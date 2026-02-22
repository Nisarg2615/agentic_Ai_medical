import { embedMany } from "ai";

const EMBEDDING_MODEL = "openai/text-embedding-3-small";
const CHUNK_SIZE = 500;
const CHUNK_OVERLAP = 50;

/**
 * Split text into overlapping chunks of ~CHUNK_SIZE characters,
 * breaking at sentence boundaries where possible.
 */
export function generateChunks(input: string): string[] {
  const text = input.replace(/\n{3,}/g, "\n\n").trim();
  if (!text) return [];

  // Split into sentences (rough heuristic)
  const sentences = text.split(/(?<=[.!?])\s+/);
  const chunks: string[] = [];
  let current = "";

  for (const sentence of sentences) {
    if (current.length + sentence.length > CHUNK_SIZE && current.length > 0) {
      chunks.push(current.trim());
      // Keep overlap from the end of the current chunk
      const words = current.split(/\s+/);
      const overlapWords = words.slice(-Math.ceil(CHUNK_OVERLAP / 5));
      current = overlapWords.join(" ") + " " + sentence;
    } else {
      current += (current ? " " : "") + sentence;
    }
  }

  if (current.trim()) {
    chunks.push(current.trim());
  }

  return chunks.filter((c) => c.length > 20); // skip tiny fragments
}

/**
 * Generate embeddings for a text string using AI SDK.
 * Chunks the text, embeds all chunks in a single batch call.
 * Returns array of { content, embedding } pairs.
 */
export async function generateEmbeddings(
  text: string,
): Promise<Array<{ content: string; embedding: number[] }>> {
  const chunks = generateChunks(text);

  if (chunks.length === 0) {
    return [];
  }

  const { embeddings } = await embedMany({
    model: EMBEDDING_MODEL,
    values: chunks,
  });

  return embeddings.map((e, i) => ({
    content: chunks[i],
    embedding: e,
  }));
}
