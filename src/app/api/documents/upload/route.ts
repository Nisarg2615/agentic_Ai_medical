import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateEmbeddings } from "@/lib/ai/embedding";
import { nanoid } from "nanoid";
import { Mistral } from "@mistralai/mistralai";

export const maxDuration = 120; // allow up to 120s for OCR + embedding

const mistral = new Mistral({
  apiKey: process.env.MISTRAL_API_KEY ?? "",
});

export async function POST(request: NextRequest) {
  try {
    // 1. Auth check
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 2. Parse multipart form
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const appointmentId = formData.get("appointmentId") as string | null;

    if (!file || !appointmentId) {
      return NextResponse.json(
        { error: "Missing file or appointmentId" },
        { status: 400 },
      );
    }

    // Validate file type & size
    if (file.type !== "application/pdf") {
      return NextResponse.json(
        { error: "Only PDF files are allowed" },
        { status: 400 },
      );
    }
    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json(
        { error: "File size must be under 10MB" },
        { status: 400 },
      );
    }

    // 3. Verify the appointment belongs to this patient
    const adminDb = createAdminClient();
    const { data: appointment } = await adminDb
      .from("appointments")
      .select("id, patient_id")
      .eq("id", appointmentId)
      .single();

    if (!appointment || appointment.patient_id !== user.id) {
      return NextResponse.json(
        { error: "Appointment not found" },
        { status: 404 },
      );
    }

    // 4. Upload file to Supabase Storage
    const fileId = nanoid();
    const storagePath = `${user.id}/${appointmentId}/${fileId}.pdf`;
    const fileBuffer = Buffer.from(await file.arrayBuffer());

    const { error: uploadError } = await adminDb.storage
      .from("medical-documents")
      .upload(storagePath, fileBuffer, {
        contentType: "application/pdf",
        upsert: false,
      });

    if (uploadError) {
      console.error("Storage upload error:", uploadError);
      return NextResponse.json(
        { error: "Failed to upload file" },
        { status: 500 },
      );
    }

    // 5. Insert document record with status 'processing'
    const { data: doc, error: insertError } = await adminDb
      .from("patient_documents")
      .insert({
        appointment_id: appointmentId,
        patient_id: user.id,
        file_name: file.name,
        file_path: storagePath,
        file_size: file.size,
        mime_type: "application/pdf",
        status: "processing" as const,
      })
      .select()
      .single();

    if (insertError || !doc) {
      console.error("Document insert error:", insertError);
      return NextResponse.json(
        { error: "Failed to save document record" },
        { status: 500 },
      );
    }

    // 6. OCR via Mistral — upload to Mistral, get signed URL, extract markdown
    let markdownText: string;
    try {
      // Upload PDF to Mistral for OCR
      const uploadedPdf = await mistral.files.upload({
        file: {
          fileName: file.name,
          content: fileBuffer,
        },
        purpose: "ocr",
      });

      // Get signed URL for the uploaded file
      const signedUrl = await mistral.files.getSignedUrl({
        fileId: uploadedPdf.id,
      });

      // Run OCR to get markdown
      const ocrResult = await mistral.ocr.process({
        model: "mistral-ocr-latest",
        document: {
          type: "document_url",
          documentUrl: signedUrl.url,
        },
      });

      // Combine all page markdown into a single string
      markdownText = ocrResult.pages
        .map((page) => page.markdown)
        .join("\n\n---\n\n");

      // Clean up: delete the file from Mistral (best-effort)
      mistral.files.delete({ fileId: uploadedPdf.id }).catch(() => {});
    } catch (ocrError) {
      console.error("Mistral OCR error:", ocrError);
      await adminDb
        .from("patient_documents")
        .update({ status: "error" as const })
        .eq("id", doc.id);
      return NextResponse.json(
        { error: "Failed to extract text from PDF via OCR" },
        { status: 422 },
      );
    }

    if (!markdownText.trim()) {
      await adminDb
        .from("patient_documents")
        .update({ status: "error" as const })
        .eq("id", doc.id);
      return NextResponse.json(
        { error: "PDF contains no extractable text" },
        { status: 422 },
      );
    }

    // 7. Generate embeddings from the markdown
    try {
      const chunks = await generateEmbeddings(markdownText);

      if (chunks.length > 0) {
        // 8. Batch insert chunks into document_chunks
        const rows = chunks.map((chunk, index) => ({
          document_id: doc.id,
          patient_id: user.id,
          appointment_id: appointmentId,
          content: chunk.content,
          embedding: chunk.embedding as unknown as number[],
          chunk_index: index,
          metadata: { file_name: file.name } as Record<string, string>,
        }));

        const BATCH_SIZE = 500;
        for (let i = 0; i < rows.length; i += BATCH_SIZE) {
          const batch = rows.slice(i, i + BATCH_SIZE);
          const { error: chunkError } = await adminDb
            .from("document_chunks")
            .insert(batch);

          if (chunkError) {
            console.error("Chunk insert error:", chunkError);
            throw new Error(`Failed to insert chunks: ${chunkError.message}`);
          }
        }
      }

      // 9. Mark document as ready
      await adminDb
        .from("patient_documents")
        .update({ status: "ready" as const })
        .eq("id", doc.id);

      return NextResponse.json({
        ...doc,
        status: "ready",
        chunk_count: chunks.length,
      });
    } catch (embeddingError) {
      console.error("Embedding error:", embeddingError);
      await adminDb
        .from("patient_documents")
        .update({ status: "error" as const })
        .eq("id", doc.id);
      return NextResponse.json(
        { error: "Failed to process document embeddings" },
        { status: 500 },
      );
    }
  } catch (error) {
    console.error("Document upload error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
