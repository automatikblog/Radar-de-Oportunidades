# Protocolo de autonomia

## Ciclo de cada execução

### 1. Orientar

- Ler instruções e estado.
- Verificar branch, alterações e último commit.
- Rodar saúde e testes.
- Confirmar o estágio atual do produto.

### 2. Selecionar

- Escolher o item Ready de maior prioridade com dependências concluídas.
- Se o item estiver grande demais, dividi-lo no roadmap mantendo o mesmo resultado final.
- Nunca escolher apenas trabalho cosmético quando existir falha de dados ou caminho principal simulado.

### 3. Implementar

- Trabalhar em um incremento vertical.
- Preservar compatibilidade e dados existentes.
- Criar migração quando alterar schema.
- Manter ações externas desligadas por padrão.

### 4. Verificar

- Testes automatizados.
- Lint/check/build aplicáveis.
- Teste funcional do caminho alterado.
- Inspeção de logs.
- Comparação explícita com critérios de aceite.

### 5. Registrar

- Atualizar estado do item no roadmap.
- Acrescentar entrada no progresso.
- Registrar decisão durável, se houver.
- Anotar métricas antes/depois.
- Identificar o próximo item Ready.

### 6. Entregar

- Commit pequeno e descritivo quando seguro.
- Não fazer push, PR, deploy ou publicação sem autorização.
- Relatar bloqueios com a informação exata necessária.

## Regra contra progresso falso

Não contam como avanço isoladamente:

- escrever apenas plano;
- criar tela sem caminho real;
- adicionar mock sem contrato testado;
- aumentar número de testes com asserts triviais;
- declarar confiança sem múltiplas janelas de evidência;
- trocar tecnologia sem resolver uma limitação medida.

## Autoavaliação

Ao final, responda internamente:

1. O usuário consegue fazer algo real que antes não conseguia?
2. Há teste ou evidência reproduzível?
3. O dado mostrado pode induzir uma decisão errada?
4. A alteração criou custo, risco ou dependência não autorizada?
5. O próximo agente saberá exatamente onde continuar?

Se 1 ou 2 for “não”, o incremento provavelmente não terminou. Se 3 ou 4 for “sim”, corrija antes de concluir.

## Quando pedir intervenção humana

Somente quando necessário para:

- resolver CAPTCHA ou login;
- fornecer/autorizar credencial;
- aprovar custo;
- escolher entre estratégias comerciais materialmente diferentes;
- publicar/deployar;
- validar uma hipótese que não pode ser medida tecnicamente.

Enquanto aguarda, avance em tarefas independentes.

