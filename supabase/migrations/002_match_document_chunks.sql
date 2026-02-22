-- Run this in the Supabase SQL Editor (Dashboard → SQL Editor)
-- This creates the pgvector similarity search function used by the RAG chatbot.

-- match_document_chunks: cosine similarity search for a given appointment
CREATE OR REPLACE FUNCTION match_document_chunks(
  query_embedding vector(1536),
  match_appointment_id uuid,
  match_threshold float DEFAULT 0.3,
  match_count int DEFAULT 6
)
RETURNS TABLE (
  id uuid,
  content text,
  similarity float,
  file_name text,
  document_id uuid
)
LANGUAGE sql STABLE
AS $$
  SELECT
    dc.id,
    dc.content,
    1 - (dc.embedding <=> query_embedding) AS similarity,
    pd.file_name,
    dc.document_id
  FROM document_chunks dc
  JOIN patient_documents pd ON pd.id = dc.document_id
  WHERE dc.appointment_id = match_appointment_id
    AND dc.embedding IS NOT NULL
    AND 1 - (dc.embedding <=> query_embedding) > match_threshold
  ORDER BY dc.embedding <=> query_embedding
  LIMIT match_count;
$$;
