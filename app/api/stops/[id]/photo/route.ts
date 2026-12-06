import { get } from "@vercel/blob";
import { and, eq } from "drizzle-orm";
import { connection, NextResponse } from "next/server";
import { db } from "@/db";
import { attachments } from "@/db/schema";

// Foto do ponto, pública (só fotos de pontos; contratos e documentos nunca
// passam por aqui)
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  await connection();
  const stopId = Number((await context.params).id);
  if (!Number.isInteger(stopId) || stopId <= 0) return new NextResponse(null, { status: 404 });

  const [row] = await db
    .select()
    .from(attachments)
    .where(and(eq(attachments.ownerType, "stop"), eq(attachments.ownerId, stopId)))
    .limit(1);
  if (!row) return new NextResponse(null, { status: 404 });

  const blob = await get(row.pathname, { access: "private" });
  if (!blob || blob.statusCode !== 200) return new NextResponse(null, { status: 404 });

  return new NextResponse(blob.stream, {
    headers: {
      "Content-Type": row.contentType,
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cache-Control": "public, max-age=300, s-maxage=300",
    },
  });
}
