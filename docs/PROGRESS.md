# Estado e progresso

## Estado atual

- Data: 2026-08-04
- Estágio: 0 — Demonstração
- Último marco: painel local, API, SQLite e coleta demo funcionando.
- Próximo item obrigatório: R-001 — Corrigir invariantes do score.

## Evidências atuais

- `npm test`: passa, mas cobre apenas artefatos e segurança básica de URL.
- `npm run check`: passa.
- Fluxo demo: coleta estável, drift, remoção e retorno foram exercitados manualmente.
- Problema confirmado: coletas idênticas alteram artificialmente frequência, risco e contagem de variações.
- Coletor real: inexistente.

## Histórico

### 2026-08-04 — Auditoria de fundação

- Confirmado que a interface e o fluxo demo funcionam em desktop e mobile.
- Identificado que o projeto é uma demonstração, não um minerador real.
- Definido sistema de autonomia, roadmap, critérios de aceite e limites de segurança.

## Formato obrigatório para novas entradas

```text
### AAAA-MM-DD — R-XXX — título
- Resultado:
- Evidência:
- Métrica antes/depois:
- Limitações:
- Próximo item:
```

