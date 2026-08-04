# Especificação do produto

## Visão

O Radar de Oportunidades transforma sinais públicos dispersos em uma fila explicável de negócios que merecem investigação e testes originais. Ele não promete descobrir lucro de concorrentes; ele reduz o custo e o tempo de pesquisa.

## Usuário principal

Operador de negócios digitais que precisa encontrar ofertas simples, modeláveis de forma ética e compatíveis com aquisição por mídia paga.

## Trabalho a ser feito

O usuário deve conseguir:

1. cadastrar anunciantes e fontes;
2. observar anúncios públicos ao longo do tempo;
3. identificar criativos novos, persistentes, removidos e reativados;
4. agrupar variações por família, hook e ângulo;
5. analisar oferta e landing page;
6. distinguir dado observado de inferência;
7. receber um ranking explicável;
8. exportar evidências para validação humana;
9. acompanhar falhas e saúde da coleta;
10. receber alertas sobre mudanças relevantes.

## Resultado de negócio

O produto é útil quando encontra candidatos que um analista humano considera dignos de validação com mais rapidez e menos pesquisa manual.

Métricas-alvo para o MVP real:

- pelo menos 20 anunciantes reais monitorados;
- pelo menos 14 dias de snapshots recorrentes;
- taxa de coleta bem-sucedida acima de 90%, excluindo bloqueios documentados da plataforma;
- zero aumento de score quando não há nova evidência;
- 100% dos scores exibindo evidências, inferências, confiança e perguntas abertas;
- pelo menos 5 oportunidades revisadas manualmente;
- pelo menos 3 oportunidades consideradas úteis pelo operador.

## Estágios de maturidade

### Estágio 0 — Demonstração

Dados sintéticos validam interface e domínio. Não gera conclusão comercial.

### Estágio 1 — Integração real controlada

Coleta manual e limitada de URLs cadastradas, com fixtures, idempotência e logs.

### Estágio 2 — Monitoramento recorrente

Snapshots agendados, retries limitados, histórico e alertas.

### Estágio 3 — Inteligência analítica

Deduplicação multimodal, famílias criativas, análise de landing e score calibrado.

### Estágio 4 — Descoberta

Pesquisa assistida de novos anunciantes e geração de shortlist.

### Estágio 5 — Validação comercial

Revisão humana, hipóteses de produto original e acompanhamento dos resultados dos testes.

## Fora do escopo até autorização

- publicação de campanhas;
- geração paga de mídia;
- scraping massivo;
- compra de bases;
- clonagem de funis ou ativos;
- automação financeira;
- deploy público;
- inferência de faturamento como fato.

## Definição de pronto do MVP

O MVP não está pronto enquanto depender exclusivamente de dados demo. Ele estará pronto quando completar o Estágio 2, cumprir as invariantes do score, operar com anunciantes reais e produzir relatório auditável durante 14 dias.

