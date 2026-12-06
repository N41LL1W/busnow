import { BlobError } from "@vercel/blob";
import { connection, NextResponse } from "next/server";
import { requireAdminApi, getCurrentAdmin } from "@/lib/auth";
import { recordAudit } from "@/lib/audit";
import { AttachmentError, saveAttachment } from "@/lib/attachments";
import { isOwnerType } from "@/lib/attachments-rules";

// Envio de arquivo pelo painel (multipart). Só quem pode editar conteúdo.
export async function POST(request: Request) {
  await connection();
  const denied = await requireAdminApi(request, "content.write");
  if (denied) return denied;
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Envio inválido ou grande demais." }, { status: 400 });
  }

  const ownerType = String(form.get("ownerType") ?? "");
  const ownerId = Number(form.get("ownerId"));
  const file = form.get("file");
  if (!isOwnerType(ownerType) || !Number.isInteger(ownerId) || ownerId <= 0) {
    return NextResponse.json({ error: "Destino inválido." }, { status: 400 });
  }
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Escolha um arquivo." }, { status: 400 });
  }

  try {
    const row = await saveAttachment({ ownerType, ownerId, file, uploadedBy: admin.email });
    await recordAudit(admin, "attachment.upload", `Arquivo enviado (${ownerType} #${ownerId}): ${row.fileName}`, {
      ownerType,
      ownerId,
      sizeBytes: row.sizeBytes,
    });
    return NextResponse.json({ id: row.id });
  } catch (error) {
    if (error instanceof AttachmentError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("Falha ao enviar arquivo:", error);
    // Erro do armazenamento (Blob): a mensagem dele não traz segredos e ajuda a
    // achar a causa (token errado, loja pública em vez de privada, etc.)
    if (error instanceof BlobError) {
      return NextResponse.json(
        { error: `O armazenamento recusou o envio: ${error.message}` },
        { status: 502 }
      );
    }
    const detail = error instanceof Error ? error.message : "erro desconhecido";
    return NextResponse.json(
      { error: `Não foi possível guardar o arquivo (${detail.slice(0, 160)}).` },
      { status: 500 }
    );
  }
}
