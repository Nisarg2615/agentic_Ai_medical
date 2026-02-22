import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ documentId: string }> },
) {
  try {
    const { documentId } = await params;

    // 1. Auth check
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 2. Fetch document & verify ownership
    const adminDb = createAdminClient();
    const { data: doc } = await adminDb
      .from("patient_documents")
      .select("id, patient_id, file_path")
      .eq("id", documentId)
      .single();

    if (!doc || doc.patient_id !== user.id) {
      return NextResponse.json(
        { error: "Document not found" },
        { status: 404 },
      );
    }

    // 3. Delete from Supabase Storage
    const { error: storageError } = await adminDb.storage
      .from("medical-documents")
      .remove([doc.file_path]);

    if (storageError) {
      console.error("Storage delete error:", storageError);
    }

    // 4. Delete document row (cascade deletes chunks)
    const { error: deleteError } = await adminDb
      .from("patient_documents")
      .delete()
      .eq("id", doc.id);

    if (deleteError) {
      console.error("Document delete error:", deleteError);
      return NextResponse.json(
        { error: "Failed to delete document" },
        { status: 500 },
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Document delete error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
