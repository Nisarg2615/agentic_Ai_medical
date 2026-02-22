import { embed } from "ai";
import { createAdminClient } from "@/lib/supabase/admin";

const EMBEDDING_MODEL = "openai/text-embedding-3-small";
const SIMILARITY_THRESHOLD = 0.1;
const MAX_RESULTS = 8;

interface ChunkMatch {
  id: string;
  content: string;
  similarity: number;
  file_name: string;
  document_id: string;
}

/**
 * Embed a query string and find the most relevant document chunks
 * for a given appointment using pgvector cosine similarity.
 * Falls back to fetching all chunks if vector search returns nothing.
 */
export async function findRelevantChunks(
  query: string,
  appointmentId: string,
  options?: { limit?: number; threshold?: number },
): Promise<Array<{ content: string; similarity: number; fileName: string }>> {
  const limit = options?.limit ?? MAX_RESULTS;
  const threshold = options?.threshold ?? SIMILARITY_THRESHOLD;

  const adminDb = createAdminClient();

  // 1. Embed the user query
  let embedding: number[];
  try {
    const result = await embed({
      model: EMBEDDING_MODEL,
      value: query.replaceAll("\n", " "),
    });
    embedding = result.embedding;
  } catch (err) {
    console.error("[RAG] Embedding generation failed:", err);
    // Fall back to fetching all chunks without similarity ranking
    return fetchAllChunks(adminDb, appointmentId, limit);
  }

  // 2. Try pgvector similarity search via RPC
  //    Pass embedding as a JSON string so PostgREST can cast to vector
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (adminDb as any).rpc("match_document_chunks", {
    query_embedding: JSON.stringify(embedding),
    match_appointment_id: appointmentId,
    match_threshold: threshold,
    match_count: limit,
  });

  if (error) {
    console.error("[RAG] match_document_chunks RPC failed:", error);
    // Fall back to fetching all chunks
    return fetchAllChunks(adminDb, appointmentId, limit);
  }

  const results = ((data ?? []) as ChunkMatch[]).map((row) => ({
    content: row.content,
    similarity: row.similarity,
    fileName: row.file_name,
  }));

  console.log(
    `[RAG] Query: "${query.slice(0, 80)}…" → ${results.length} chunks found (threshold=${threshold})`,
  );

  // 3. If vector search returned nothing, fall back to all chunks
  if (results.length === 0) {
    console.log("[RAG] Vector search empty — falling back to all chunks");
    return fetchAllChunks(adminDb, appointmentId, limit);
  }

  return results;
}

/**
 * Fallback: fetch all document chunks for an appointment without
 * similarity ranking. This guarantees the LLM has context even if
 * the vector search fails or returns empty.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function fetchAllChunks(
  adminDb: any,
  appointmentId: string,
  limit: number,
): Promise<Array<{ content: string; similarity: number; fileName: string }>> {
  const { data: chunks, error } = await adminDb
    .from("document_chunks")
    .select("content, document_id, patient_documents(file_name)")
    .eq("appointment_id", appointmentId)
    .order("chunk_index", { ascending: true })
    .limit(limit);

  if (error || !chunks) {
    console.error("[RAG] Fallback chunk fetch failed:", error);
    return [];
  }

  console.log(`[RAG] Fallback fetched ${chunks.length} chunks`);

  return chunks.map(
    (row: {
      content: string;
      patient_documents: { file_name: string } | null;
    }) => ({
      content: row.content,
      similarity: 1.0, // no real similarity score
      fileName: row.patient_documents?.file_name ?? "Unknown document",
    }),
  );
}
