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
