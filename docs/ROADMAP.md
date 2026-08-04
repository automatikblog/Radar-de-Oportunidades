# Roadmap autônomo

Estados permitidos: **Ready**, **In progress**, **Blocked**, **Done**.

O agente deve manter apenas um item **In progress** por vez. Itens concluídos precisam conter evidência verificável.

## P0 — Confiabilidade da base

### R-001 — Corrigir invariantes do score

- Estado: Ready
- Prioridade: P0
- Dependências: nenhuma
- Objetivo: impedir que coletas idênticas alterem score, risco, frequência ou variações únicas.
- Aceite:
  - repetição idêntica não aumenta `testingFrequency`;
  - riscos repetidos não acumulam penalidade;
  - `variation_count` conta hashes únicos;
  - confiança alta exige coletas em janelas/datas diferentes;
  - testes cobrem as quatro invariantes.

### R-002 — Testes de ciclo de vida do anúncio

- Estado: Ready
- Prioridade: P0
- Dependências: R-001
- Objetivo: testar coleta inicial, repetição, drift, remoção, reativação e falha parcial.
- Aceite: testes isolados usam banco temporário e não dependem do `data/radar.sqlite` do usuário.

### R-003 — Corrigir integridade e migrações locais

- Estado: Ready
- Prioridade: P0
- Dependências: R-001
- Objetivo: substituir criação implícita de schema por migrações versionadas e corrigir registros demo com encoding inválido.
- Aceite: banco novo e banco existente chegam ao mesmo schema sem perda de dados.

## P1 — Caminho real controlado

### R-010 — Contrato do coletor e fixtures reais sanitizadas

- Estado: Ready
- Prioridade: P1
- Dependências: R-002
- Objetivo: separar transporte, parsing e persistência; criar fixtures sem dados pessoais.
- Aceite: parser testável sem navegador e sem rede.

### R-011 — Coletor Playwright assistido

- Estado: Ready
- Prioridade: P1
- Dependências: R-010
- Objetivo: coletar com baixo volume uma URL de anunciante fornecida pelo usuário.
- Aceite:
  - captura ID, datas disponíveis, copy, headline, CTA, formato, mídia pública e landing;
  - scroll tem limite e critério de parada;
  - login/CAPTCHA/bloqueio geram estado explícito e não são contornados;
  - execução pode ser cancelada;
  - payload bruto é armazenado com versão do parser.

### R-012 — Segurança de páginas externas

- Estado: Ready
- Prioridade: P1
- Dependências: R-010
- Objetivo: fortalecer SSRF, DNS rebinding, limite de bytes, content-type, timeout e redirects.
- Aceite: testes cobrem IPv4/IPv6 privados, redirects para rede privada e resposta grande.

### R-013 — Primeira coleta real auditada

- Estado: Blocked
- Prioridade: P1
- Dependências: R-011, R-012
- Bloqueio: requer uma URL pública real fornecida/confirmada e eventual intervenção humana se a Meta solicitar login ou CAPTCHA.
- Aceite: relatório compara DOM observado, registros persistidos e limitações.

## P1 — Operação recorrente

### R-020 — Agendador local sequencial

- Estado: Ready
- Prioridade: P1
- Dependências: R-011
- Objetivo: executar anunciantes ativos em sequência, com lock, timeout e retries limitados.
- Aceite: duas instâncias não coletam o mesmo anunciante simultaneamente.

### R-021 — Histórico e saúde no dashboard

- Estado: Ready
- Prioridade: P1
- Dependências: R-020
- Objetivo: mostrar evolução, falhas, bloqueios e última coleta válida.
- Aceite: histórico real aparece no detalhe e erros têm causa acionável.

### R-022 — Alertas locais

- Estado: Ready
- Prioridade: P1
- Dependências: R-020
- Objetivo: registrar e notificar anúncio novo, mudança relevante e falha recorrente.
- Aceite: deduplicação impede alertas repetidos da mesma mudança.

## P2 — Inteligência

### R-030 — Deduplicação de texto e URL

- Estado: Ready
- Prioridade: P2
- Dependências: R-010
- Aceite: normalização, hash exato e similaridade agrupam variações sem fundir ofertas distintas.

### R-031 — Thumbnails e hash perceptual

- Estado: Ready
- Prioridade: P2
- Dependências: R-030
- Aceite: download opcional, limitado e versionado; arquivos não confiáveis não são executados.

### R-032 — Análise estruturada de landing page

- Estado: Ready
- Prioridade: P2
- Dependências: R-012
- Aceite: extrai observado, marca inferências e registra screenshot opcional.

### R-033 — Calibração do score

- Estado: Ready
- Prioridade: P2
- Dependências: R-021, R-030, R-032
- Aceite: score é reproduzível, explicável e validado contra revisão humana.

## P3 — Descoberta

### R-040 — Descoberta assistida por palavras-chave

- Estado: Ready
- Prioridade: P3
- Dependências: R-013, R-033
- Objetivo: sugerir novos anunciantes sem scraping massivo.

### R-041 — Relatório diário de shortlist

- Estado: Ready
- Prioridade: P3
- Dependências: R-040
- Aceite: relatório traz evidências, confiança, riscos e perguntas de validação.

## P4 — Escala futura

### R-050 — Avaliar migração para PostgreSQL e armazenamento externo

- Estado: Blocked
- Prioridade: P4
- Dependências: pelo menos 20 anunciantes e evidência de limite do SQLite.
- Bloqueio: não há necessidade comprovada no estágio atual.

