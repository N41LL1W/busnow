# Ambiente de demonstração do BusNow

Serve para mostrar o sistema a outras prefeituras sem tocar em dados reais.
É um projeto SEPARADO: banco Neon próprio e projeto próprio na Vercel.
Mostra "BusNow Demonstração · Cidade Exemplo", no estilo ousado, com ônibus simulados.

## 1. Criar o banco (Neon)
1. Neon: crie um projeto novo (ex.: `busnow-demo`) e copie a connection string.

## 2. Preparar o banco (no seu computador, PowerShell)
Use variáveis só da janela atual do PowerShell. Assim o seu `.env.local` de verdade NÃO é alterado
(o programa dá prioridade ao que já está na janela). Feche a janela ao terminar.

    $env:DATABASE_URL = "COLE_AQUI_A_STRING_DO_BANCO_DE_DEMONSTRACAO"
    $env:DEMO_DATABASE = "1"
    npm run db:migrate:ws
    npm run demo:seed -- --confirmar-demo
    npm run admin -- create demo@exemplo.invalid "Demonstração"

Guarde a senha que o último comando mostra.
Confira, antes de rodar o seed, que a string é a do banco de DEMONSTRAÇÃO (o seed mostra o endereço do banco
e só continua com `--confirmar-demo`).

## 3. Publicar (Vercel)
1. Vercel: importe o mesmo repositório como OUTRO projeto (ex.: `busnow-demo`).
2. Em Settings > Environment Variables cadastre (só neste projeto):
   - `DATABASE_URL` = a string do banco de demonstração
   - `BUS_PROVIDER` = `simulator`
   - `NEXT_PUBLIC_SITE_URL` = o endereço do projeto de demonstração
   - `TOTP_ENCRYPTION_KEY` = uma chave sua (necessária para a verificação em duas etapas)
   - se quiser fotos/anexos: um Blob privado próprio
   NUNCA coloque `DEMO_DATABASE` na Vercel.
3. Faça o deploy. Abra o endereço: deve aparecer "BusNow Demonstração", os ônibus andando e um aviso amarelo.

## 4. Antes de cada apresentação
- Para voltar ao estado inicial (apaga o que mexeram na demonstração), repita o passo 2 só com
  `demo:seed`:

      $env:DATABASE_URL = "..."; $env:DEMO_DATABASE = "1"
      npm run demo:seed -- --confirmar-demo

- Abra o painel (`/admin`) com o usuário de demonstração e teste: Aparência (troque o estilo),
  Avisos, Horários.
- Mostre pelo celular também: o menu do painel vira gaveta e o app é instalável.

## Cuidados
- O seed APAGA os cadastros e os avisos do banco indicado, e redefine nome/estilo da cidade.
  Por isso exige `DEMO_DATABASE=1` e `--confirmar-demo`.
- NUNCA use esses comandos com a string do banco de produção.
- Os dados são fictícios (nomes com "demo", CNPJ de exemplo, e-mail `.invalid`).
- As posições dos ônibus são simuladas; a página `/boston` mostra ônibus reais de Boston (se a
  "Fonte externa" estiver configurada em Painel > Fonte externa), útil para mostrar como seria com GPS real.
