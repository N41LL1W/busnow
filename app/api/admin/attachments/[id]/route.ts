import { get } from "@vercel/blob";
import { eq } from "drizzle-orm";
import { connection, NextResponse } from "next/server";
import { db } from "@/db";
import { attachments } from "@/db/schema";
import { requireAdminApi } from "@/lib/auth";

// Abre um arquivo para quem está logado no painel (qualquer perfil)
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  await connection();
  const denied = await requireAdminApi(request);
  if (denied) return denied;

  const id = Number((await context.params).id);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "Arquivo inválido." }, { status: 404 });
  }
  const [row] = await db.select().from(attachments).where(eq(attachments.id, id)).limit(1);
  if (!row) return NextResponse.json({ error: "Arquivo não encontrado." }, { status: 404 });

  const blob = await get(row.pathname, { access: "private" });
  if (!blob || blob.statusCode !== 200) {
    return NextResponse.json({ error: "Arquivo não encontrado no armazenamento." }, { status: 404 });
  }

  return new NextResponse(blob.stream, {
    headers: {
      "Content-Type": row.contentType,
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(row.fileName)}`,
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cache-Control": "private, no-store",
    },
  });
}
