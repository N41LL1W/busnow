import { randomUUID } from "node:crypto";
import { del, put } from "@vercel/blob";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { attachments, incidents, operators, stops } from "@/db/schema";
import {
  ALLOWED,
  cleanFileName,
  detectMime,
  EXTENSION,
  formatSize,
  MAX_BYTES,
  MAX_PER_OWNER,
  type OwnerType,
} from "@/lib/attachments-rules";

export function storageConfigured(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

export class AttachmentError extends Error {}

async function ownerExists(ownerType: OwnerType, ownerId: number): Promise<boolean> {
  const table = { operator: operators, incident: incidents, stop: stops }[ownerType];
  const [row] = await db.select({ id: table.id }).from(table).where(eq(table.id, ownerId)).limit(1);
  return Boolean(row);
}

// Valida e grava um arquivo. Para a foto do ponto, a nova substitui a antiga.
export async function saveAttachment(input: {
  ownerType: OwnerType;
  ownerId: number;
  file: File;
  uploadedBy: string;
}) {
  const { ownerType, ownerId, file } = input;
  if (!storageConfigured()) {
    throw new AttachmentError("O armazenamento de arquivos ainda não foi configurado.");
  }
  if (file.size === 0) throw new AttachmentError("O arquivo está vazio.");
  if (file.size > MAX_BYTES) throw new AttachmentError("O arquivo passa de 4 MB.");

  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = detectMime(bytes);
  if (!mime || !ALLOWED[ownerType].includes(mime)) {
    const accepted = ALLOWED[ownerType].map((m) => EXTENSION[m].toUpperCase()).join(", ");
    throw new AttachmentError(`Tipo de arquivo não aceito aqui. Use: ${accepted}.`);
  }
  if (!(await ownerExists(ownerType, ownerId))) throw new AttachmentError("Registro não encontrado.");

  const existing = await db
    .select()
    .from(attachments)
    .where(and(eq(attachments.ownerType, ownerType), eq(attachments.ownerId, ownerId)));
  if (ownerType !== "stop" && existing.length >= MAX_PER_OWNER) {
    throw new AttachmentError(`No máximo ${MAX_PER_OWNER} arquivos por registro.`);
  }

  const blob = await put(`${ownerType}/${ownerId}/${randomUUID()}.${EXTENSION[mime]}`, file, {
    access: "private",
    contentType: mime,
    addRandomSuffix: false,
  });

  const [row] = await db
    .insert(attachments)
    .values({
      ownerType,
      ownerId,
      pathname: blob.pathname,
      fileName: cleanFileName(file.name),
      contentType: mime,
      sizeBytes: file.size,
      uploadedBy: input.uploadedBy,
    })
    .returning();

  // Foto do ponto: só uma; apaga a anterior depois que a nova foi gravada
  if (ownerType === "stop" && existing.length > 0) {
    await removeRows(existing);
  }
  return row;
}

async function removeRows(rows: { id: number; pathname: string }[]) {
  if (rows.length === 0) return;
  try {
    await del(rows.map((r) => r.pathname));
  } catch (error) {
    console.error("Falha ao apagar arquivo no armazenamento:", error);
  }
  await db.delete(attachments).where(inArray(attachments.id, rows.map((r) => r.id)));
}

export async function deleteAttachment(id: number) {
  const [row] = await db.select().from(attachments).where(eq(attachments.id, id)).limit(1);
  if (!row) return null;
  await removeRows([row]);
  return row;
}

// Quando o dono é apagado, apaga os arquivos dele
export async function deleteAttachmentsOf(ownerType: OwnerType, ownerId: number) {
  const rows = await db
    .select()
    .from(attachments)
    .where(and(eq(attachments.ownerType, ownerType), eq(attachments.ownerId, ownerId)));
  await removeRows(rows);
}

// Pontos apagados do trajeto levam a foto junto
export async function purgeOrphanStopPhotos() {
  try {
    const rows = await db
      .select()
      .from(attachments)
      .where(
        and(
          eq(attachments.ownerType, "stop"),
          sql`${attachments.ownerId} not in (select id from stops)`
        )
      );
    await removeRows(rows);
  } catch (error) {
    console.error("Falha ao limpar fotos de pontos apagados:", error);
  }
}

export type AttachmentItem = {
  id: number;
  name: string;
  size: string;
  when: string;
  isImage: boolean;
};

const whenFmt = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  dateStyle: "short",
});

export async function getAttachmentItems(
  ownerType: OwnerType,
  ownerIds: number[]
): Promise<Map<number, AttachmentItem[]>> {
  const map = new Map<number, AttachmentItem[]>();
  if (ownerIds.length === 0) return map;
  const rows = await db
    .select()
    .from(attachments)
    .where(and(eq(attachments.ownerType, ownerType), inArray(attachments.ownerId, ownerIds)))
    .orderBy(attachments.createdAt);
  for (const row of rows) {
    const list = map.get(row.ownerId) ?? [];
    list.push({
      id: row.id,
      name: row.fileName,
      size: formatSize(row.sizeBytes),
      when: whenFmt.format(row.createdAt),
      isImage: row.contentType.startsWith("image/"),
    });
    map.set(row.ownerId, list);
  }
  return map;
}

export async function stopHasPhoto(stopId: number): Promise<boolean> {
  const [row] = await db
    .select({ id: attachments.id })
    .from(attachments)
    .where(and(eq(attachments.ownerType, "stop"), eq(attachments.ownerId, stopId)))
    .limit(1);
  return Boolean(row);
}

