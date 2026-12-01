# Backup e restauração do BusNow

## O que é salvo
Linhas, paradas, trajeto, horários, feriados, veículos, configurações do serviço e avisos.
Não entram administradores, sessões nem senhas (ficam só no banco).

## Fazer o backup
    npm run backup
Gera `backups/busnow-AAAAMMDDTHHMMSS.json` com a contagem de registros e o SHA-256 do conteúdo.
Guarde o arquivo fora do computador de trabalho (nuvem da prefeitura ou HD externo). Frequência sugerida: antes de qualquer importação e uma vez por semana.

## Conferir um backup (sem alterar nada)
    npm run restore -- backups/arquivo.json
Confere a integridade (SHA-256) e mostra os registros.

## Restaurar
    npm run restore -- backups/arquivo.json --confirmar
Substitui os dados atuais pelos do arquivo, tudo ou nada, e reposiciona os contadores de id.
Faça um backup do estado atual ANTES de restaurar.

## Teste de restauração (evidência)
Faça em um banco de teste (outro DATABASE_URL): backup, apagar dados, restaurar, conferir contagens. Anote data e resultado.

## Camada extra
O Neon mantém histórico de restauração por ponto no tempo (confira o prazo do seu plano).