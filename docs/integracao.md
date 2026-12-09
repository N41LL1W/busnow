# Integração: recebimento de posições dos veículos

## Visão geral
A empresa de ônibus (ou o rastreador) envia as posições para o BusNow. Cada mensagem é validada, registrada no log e, se válida e mais nova que a anterior, vira a posição atual do veículo no mapa.

## Configuração
- `INGEST_API_KEY`: chave secreta (gere uma longa e aleatória). Sem ela a API responde 503.
- `BUS_PROVIDER=ingest`: o mapa passa a usar os dados recebidos (padrão: `simulator`).
- Cada veículo precisa estar cadastrado (Cadastros) com o `externalId` igual ao `vehicleId` enviado e ligado a uma linha.
- Posição sem atualização há mais de 3 minutos some do mapa.

## Contrato
`POST /api/ingest/positions`
Cabeçalho: `Authorization: Bearer <chave>` (ou `x-api-key: <chave>`).

    { "messages": [
      { "messageId": "abc-123", "vehicleId": "BUS-01",
        "latitude": -20.5915, "longitude": -48.0514,
        "speedKmh": 28, "heading": 90,
        "timestamp": "2026-12-02T12:00:00Z" } ] }

- Até 200 mensagens por pedido, corpo até 256 KB.
- `messageId` (obrigatório): identificador único da leitura. Reenviar o mesmo `messageId` nunca duplica: a resposta marca `duplicate`.
- `speedKmh` e `heading` são opcionais.
- `timestamp`: ISO 8601; no máximo 5 min no futuro e 24 h no passado.

## Resposta
HTTP 200 com contagens e o resultado de cada mensagem:
`accepted` (aplicada), `duplicate` (messageId já aceito), `ignored` (mais antiga que a posição atual), `rejected` (com o motivo).
401 chave inválida, 400 corpo inválido, 413 grande demais, 503 não configurada.

## Rejeição e reprocessamento
Mensagens rejeitadas ficam no log com o conteúdo original e o motivo. Corrigida a causa (por exemplo, cadastrar o veículo), em Painel > Integração use **Reprocessar rejeitadas**. Como o `messageId` impede aplicar duas vezes, reprocessar é seguro.

## Demonstração (itens 20 e 21 da prova)
1. `INGEST_API_KEY` no `.env.local` e `BUS_PROVIDER=ingest`.
2. `npm run demo:ingest -- SIM-001 http://localhost:3000` (use um veículo cadastrado): 1 aceita e 3 rejeitadas.
3. Rode de novo no mesmo minuto: a válida vira duplicada.
4. Painel > Integração: veja o log, a posição no mapa em `/`, cadastre o veículo "VEICULO-NAO-CADASTRADO" e clique em Reprocessar.

## Retenção
Log: 30 dias; identificadores aceitos: 3 dias (botão **Limpar registros antigos**).

## Teste com posições reais de ônibus (MBTA, Boston) — Rodada 9
Adaptador de teste que lê a API V3 da MBTA e envia ao BusNow. Não substitui o simulador de Brodowski; é um segundo caminho para provar o fluxo com dados reais e em movimento.

1. `INGEST_API_KEY` no `.env.local` e `BUS_PROVIDER=ingest` (o simulador volta com `BUS_PROVIDER=simulator`).
2. `npm run demo:mbta -- --list` mostra os identificadores (ex.: `MBTA-y1234`). Cadastre cada um em Cadastros como veículo, com esse identificador externo, ligado a uma linha.
3. `npm run demo:mbta -- --brodowski` lê a cada 15 s e envia. Sem `--brodowski` as posições ficam em Boston e não aparecem no mapa de Brodowski; com a opção, o centro de Boston é levado para o centro de Brodowski e as distâncias são reduzidas, ficando os ônibus a poucos km (só simulação, nunca use em produção). A linha precisa ter pontos de parada cadastrados em Painel > Linhas para aparecer na tela inicial.
4. Opções: `--once`, `--limit N`, `--route 1,66`, `--interval S`, `--prefix TXT`, `--base URL`. `MBTA_API_KEY` (opcional, gratuita) eleva o limite de consultas.
5. Teste automático do conversor (sem rede): `npm run check:mbta`.

Conversões: `speed` (m/s) vira km/h; `bearing` vira `heading`; `messageId` = `mbta-<id>-<updated_at>`, então reenviar a mesma leitura não duplica. Uso dos dados da MBTA: ver o contrato MassDOT Developers License Agreement.

## Página /boston e tela "Fonte externa" — Rodada 10
Para ver ônibus reais ao vivo dentro do BusNow, sem mexer no mapa de Brodowski (que segue com o simulador):

- **Página pública `/boston`:** mapa de Boston com os ônibus reais da MBTA, atualizado a cada 15 s. É só demonstração e não grava nada no banco.
- **Painel > Fonte externa** (perfil administrador): endereço da API, filtro de linhas, quantidade de ônibus e chave da API (guardada criptografada; exige `TOTP_ENCRYPTION_KEY`). O botão **Testar agora** mostra os ônibus recebidos sem salvar. Sem nada salvo, vale a configuração padrão da MBTA.
- **Segurança:** o servidor só acessa endereços https públicos (sem IP, localhost, usuário/senha ou porta), não segue redirecionamentos, espera no máximo 8 s e lê no máximo 2 MB. A API pública tem cache de 10 s para não sobrecarregar a fonte.
- **Limite:** o formato aceito é o da API V3 da MBTA. Para alimentar o mapa real de Brodowski a partir de uma API que só permite consulta, será preciso um agendador no servidor; isso fica para o caso real.
- Teste automático (sem rede): `npm run check:external`.
- Migration nova: `npm run db:migrate:ws` (tabela `external_sources`).

### Rodada 11: linhas, trajeto, pontos e previsões em /boston
- Na página `/boston`, o seletor **Linha** mostra só as linhas de ônibus da fonte; ao escolher uma, o mapa desenha o trajeto e os pontos e passa a mostrar só os ônibus dela. Tocar num ponto mostra as próximas chegadas.
- Consultas usadas na API V3 da MBTA: `/vehicles`, `/routes`, `/shapes`, `/stops` e `/predictions`. Cada resposta é validada e guardada em cache (linhas 1 h, trajeto e pontos 10 min, ônibus 10 s, previsão 15 s).
- Se a fonte não devolver o desenho do trajeto, a página avisa e mostra só os pontos.
- Sem migration nem variável nova.
