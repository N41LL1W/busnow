"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin-guard";
import { recordAudit } from "@/lib/audit";
import { deleteAttachment } from "@/lib/attachments";

export async function deleteAttachmentAction(formData: FormData) {
  const admin = await requireAdmin("content.write");
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id) || id <= 0) return;
  const row = await deleteAttachment(id);
  if (!row) return;
  revalidatePath("/admin", "layout");
  revalidatePath("/ponto/[id]", "page");
  await recordAudit(admin, "attachment.delete", `Arquivo excluído (${row.ownerType} #${row.ownerId}): ${row.fileName}`);
}
