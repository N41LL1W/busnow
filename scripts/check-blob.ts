import { config } from "dotenv";
import { del, get, put } from "@vercel/blob";

config({ path: ".env.local" });

// Testa o armazenamento sozinho (sem o painel): grava um arquivinho de teste
// no Blob PRIVADO, lê de volta e apaga. Mostra o motivo exato se falhar.
async function main() {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    console.error("ERRO: BLOB_READ_WRITE_TOKEN não está no .env.local.");
    process.exit(1);
  }
  console.log("Token encontrado. Gravando arquivo de teste (modo privado)...");

  try {
    const blob = await put("teste/diagnostico.txt", "BusNow: teste de armazenamento", {
      access: "private",
      contentType: "text/plain",
      addRandomSuffix: true,
    });
    console.log("OK  gravou:", blob.pathname);

    const read = await get(blob.pathname, { access: "private" });
    if (!read || read.statusCode !== 200) throw new Error("não conseguiu ler de volta");
    const text = await new Response(read.stream).text();
    console.log("OK  leu de volta:", text);

    await del(blob.pathname);
    console.log("OK  apagou o teste.");
    console.log("\nTudo certo: o armazenamento privado está funcionando.");
  } catch (error) {
    console.error("\nFALHOU:", error instanceof Error ? `${error.name}: ${error.message}` : error);
    console.error("\nCausas comuns:");
    console.error("- A loja (store) foi criada como PÚBLICA: crie outra, como Private.");
    console.error("- O token é de outra loja ou foi regenerado: copie de novo da Vercel.");
    console.error("- O .env.local foi editado com o servidor (npm run dev) ligado: reinicie-o.");
    process.exit(1);
  }
}

main();
