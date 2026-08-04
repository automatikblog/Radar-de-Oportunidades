# Radar de Oportunidades

MVP local para acompanhar sinais observáveis em anúncios públicos da Meta Ads Library. O produto separa dados observados de inferências: quantidade de anúncios não é tratada como prova de lucro.

## Executar no Windows

Requisito: Node.js 22.5 ou superior. O MVP usa `node:sqlite`, portanto não precisa de Python, Docker ou banco externo para o primeiro fluxo.

```powershell
Copy-Item .env.example .env
node server.mjs
```

Abra <http://localhost:4173>. Para desenvolvimento com reinício automático: `node --watch server.mjs`.

## Primeiro fluxo

1. Clique em `+ Novo anunciante` e informe nome, nicho e URL pública da Ads Library.
2. Abra o anunciante e clique em `Executar coleta demo`.
3. Confira anúncios, snapshots, famílias criativas, landing page estimada e score.
4. Use `JSON` ou `CSV` no topo para exportar.

O modo `demo` é determinístico, sintético e não acessa Chrome, Gmail ou Meta. Ele existe para validar a aplicação com segurança. O endpoint também aceita `POST /api/advertisers/:id/collect` com `{ "mode": "demo", "variant": "drift" }`; a variante `drift` simula uma nova coleta com uma peça removida e outra adicionada, permitindo testar transições e snapshots.

## Coleta pública e limites

O MVP não contorna login, CAPTCHA, bloqueios ou controles anti-bot. A análise de landing pages usa uma coleta HTTP com redirects manuais, timeout e proteção contra localhost, IPs privados, metadata services e hosts `.local`/`.internal`. A camada de coletor está isolada em `collectAdvertiser`; uma integração Playwright assistida pode ser adicionada nessa fronteira, com volume baixo, pausas e intervenção humana.

Não há credenciais no código, downloads completos de mídia, publicação de campanhas ou chamadas pagas de IA.

## API útil

- `GET /api/health`
- `GET /api/overview`
- `GET|POST /api/advertisers`
- `GET /api/advertisers/:id`
- `POST /api/advertisers/:id/collect`
- `GET /api/opportunities`
- `GET /api/runs`
- `GET|PUT /api/settings`
- `GET /api/report.json` e `GET /api/report.csv`

## Testes

```powershell
npm.cmd test
npm.cmd run check
```

O banco local fica em `data/radar.sqlite` e é ignorado pelo Git. Para Postgres, S3/R2 e agendamento recorrente, a próxima etapa é trocar os adaptadores de persistência e armazenamento mantendo a API e o domínio atuais.

## Publicação de demonstração

O arquivo `render.yaml` prepara um Web Service Render no plano gratuito, em modo demo e com health check em `/api/health`. Essa publicação é adequada para revisão visual e demonstração do fluxo; o SQLite local do serviço pode ser reiniciado ou perdido em novas instâncias. Para uso compartilhado com histórico confiável, configure Postgres antes de ativar coletas reais.
