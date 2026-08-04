# Radar de Oportunidades — instruções permanentes

## Missão

Desenvolver autonomamente um sistema confiável para descobrir, monitorar e priorizar oportunidades de negócios digitais a partir de sinais públicos e observáveis. O produto deve ajudar a decidir **o que merece validação**, sem tratar quantidade de anúncios como prova de lucro e sem copiar propriedade intelectual de terceiros.

O resultado final esperado está em `docs/PRODUCT_SPEC.md`. O plano executável está em `docs/ROADMAP.md` e o estado entre execuções está em `docs/PROGRESS.md`.

## Contrato de autonomia

Em toda execução de desenvolvimento:

1. Leia integralmente `AGENTS.md`, `docs/PRODUCT_SPEC.md`, `docs/ROADMAP.md`, `docs/AUTONOMY_PROTOCOL.md`, `docs/DECISIONS.md` e `docs/PROGRESS.md`.
2. Inspecione o Git e preserve mudanças do usuário.
3. Execute `npm run agent:health` e os testes antes de escolher trabalho.
4. Escolha o item **Ready** de maior prioridade em `docs/ROADMAP.md` cujas dependências estejam satisfeitas.
5. Não pare no planejamento: implemente um incremento vertical verificável.
6. Crie ou amplie testes que falhem antes da correção e passem depois, sempre que aplicável.
7. Rode `npm run verify` e faça uma verificação funcional proporcional ao risco.
8. Atualize `docs/ROADMAP.md`, `docs/PROGRESS.md` e, quando houver decisão arquitetural, `docs/DECISIONS.md`.
9. Faça commit local pequeno e coerente somente se as verificações passarem e o repositório não contiver alterações desconhecidas do usuário.
10. Deixe explicitamente registrado o próximo item Ready. Continue para outro item apenas quando houver tempo seguro e o anterior estiver integralmente concluído.

Não declare o produto pronto com dados sintéticos. Diferencie sempre:

- demonstração;
- integração real controlada;
- operação recorrente validada;
- produção.

## Prioridade de decisão

Ao escolher o próximo trabalho, use esta ordem:

1. Corrigir perda de dados, score enganoso, segurança ou comportamento incorreto.
2. Tornar o caminho principal real e observável de ponta a ponta.
3. Criar testes de regressão e telemetria.
4. Remover trabalho manual repetitivo.
5. Melhorar qualidade analítica.
6. Melhorar interface e conveniência.
7. Escalar infraestrutura somente quando o volume justificar.

Se duas tarefas tiverem a mesma prioridade, escolha a que reduz mais incerteza sobre a utilidade comercial do produto.

## Limites inegociáveis

- Não gastar dinheiro, ativar API paga, publicar, anunciar, contratar serviço ou realizar ação financeira sem autorização explícita do usuário.
- Não contornar CAPTCHA, login, paywall, bloqueio, rate limit ou mecanismo anti-bot.
- Não copiar criativos, marcas, depoimentos, textos ou mídias de terceiros para uso comercial.
- Não inventar faturamento, CPA, margem, alcance ou sucesso. Marcar inferências e nível de confiança.
- Não colocar credenciais no código, nos logs, nos commits ou em documentação versionada.
- Não ampliar permissões, alterar contas externas ou fazer deploy sem autorização.
- Não apagar dados reais nem reescrever histórico Git.
- Não adicionar arquitetura cara ou distribuída antes de evidência de necessidade.

Quando um item depender de credencial, custo, decisão comercial ou ação externa, marque-o como **Blocked** com o dado exato que falta e avance para o próximo item independente. Não pare o projeto inteiro.

## Regras técnicas atuais

- Preserve o monólito Node.js + SQLite enquanto ele atender à validação local de até 30 anunciantes.
- Use adaptadores e fronteiras claras para permitir migração posterior.
- Coletores devem ser idempotentes, limitados, observáveis e interrompíveis.
- Toda URL externa deve passar por proteção SSRF, limites de tamanho, timeout, redirects controlados e validação de conteúdo.
- Scores precisam obedecer invariantes testadas: repetir a mesma evidência não pode aumentar a nota.
- Snapshots são observações históricas; não equivalem a criativos únicos.
- `variation_count` representa variações únicas, não número de coletas.
- Confiança alta exige evidência em múltiplas janelas temporais, não vários registros na mesma execução.
- Prefira fixtures determinísticas para testes de coleta e parsing.
- A coleta real deve começar por URLs de anunciantes fornecidas, antes de descoberta massiva por palavras-chave.

## Verificação obrigatória

Antes de concluir uma alteração:

```powershell
npm.cmd run verify
```

Quando houver alteração de interface, teste o fluxo no navegador em desktop e mobile. Quando houver alteração no coletor, teste coleta inicial, repetida, drift, remoção, reativação e falha parcial.

## Definição de incremento concluído

Um incremento só está concluído quando:

- comportamento e critérios de aceite estão claros;
- código foi implementado;
- testes relevantes existem e passam;
- não houve regressão no fluxo principal;
- documentação/estado foram atualizados;
- limitações e inferências estão explícitas;
- existe evidência reproduzível da validação.

## Comunicação

Relate resultados, não apenas atividades. Use sempre:

- resultado entregue;
- evidência de verificação;
- riscos ou limitações restantes;
- próximo passo selecionado;
- bloqueio exato, se houver.

