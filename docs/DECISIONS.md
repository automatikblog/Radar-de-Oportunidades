# Registro de decisões

## ADR-001 — Permanecer em Node.js + SQLite durante a validação

- Status: aceito
- Contexto: o projeto possui um monólito local funcional e ainda não coleta dados reais.
- Decisão: não migrar para FastAPI/PostgreSQL antes de validar o coletor e monitorar até 30 anunciantes.
- Consequência: menor complexidade; adaptadores e migrações devem manter possibilidade de evolução.

## ADR-002 — Dados demo nunca representam evidência comercial

- Status: aceito
- Decisão: telas, relatórios e logs devem rotular claramente dados sintéticos.
- Consequência: score demo valida software, não oportunidade.

## ADR-003 — Monitoramento conhecido antes de descoberta ampla

- Status: aceito
- Decisão: primeiro coletar URLs de anunciantes cadastradas; descoberta por palavras-chave vem depois.
- Consequência: reduz risco técnico e permite validar qualidade dos dados.

## ADR-004 — Autonomia limitada por segurança

- Status: aceito
- Decisão: o agente pode editar, testar e fazer commits locais; não pode gastar, publicar, usar credenciais novas ou contornar bloqueios sem aprovação.
- Consequência: o desenvolvimento continua sozinho sem ampliar autoridade sobre sistemas externos.

