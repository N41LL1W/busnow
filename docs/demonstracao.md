# Ambiente de demonstração do BusNow

Serve para mostrar o sistema a outras prefeituras sem tocar em dados reais.
É um projeto SEPARADO: banco Neon próprio e projeto próprio na Vercel.

## Montar
1. Neon: crie um projeto novo (ex.: busnow-demo) e copie a connection string.
2. Vercel: importe o mesmo repositório como outro projeto (ex.: busnow-demo) e cadastre
   `DATABASE_URL` (do banco de demonstração) e, se quiser fotos/anexos, um Blob privado próprio.
3. No computador, use um arquivo `.env.local` temporário apontando para o banco de demonstração,
   com a linha `DEMO_DATABASE=1`:
       DATABASE_URL=...banco de demonstração...
       DEMO_DATABASE=1
4. `npm run db:migrate:ws`
5. `npm run demo:seed -- --confirmar-demo`
6. `npm run admin -- create demo@exemplo.invalid "Demonstração"` (guarde a senha mostrada)
7. Restaure o `.env.local` de verdade (sem `DEMO_DATABASE`) depois.

## Cuidados
- O seed APAGA os cadastros do banco indicado. Por isso exige `DEMO_DATABASE=1` e `--confirmar-demo`.
  NUNCA coloque `DEMO_DATABASE=1` no `.env.local` ou na Vercel de produção.
- Os dados são fictícios (nomes com "demo", CNPJ de exemplo, e-mail `.invalid`).
- Para voltar ao estado inicial antes de uma apresentação, rode o seed de novo.
