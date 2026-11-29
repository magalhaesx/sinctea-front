# Aderência ao pré-projeto

**O que o pré-projeto prometeu, o que existe hoje e o que se propõe**

SINCTEA · Eduardo da Cruz Monteiro e Lucas Magalhães Pinto · orientadora: Profa. Luana Leal
Levantamento de 13/10/2026, feito a partir do pré-projeto entregue em 17/08/2026 e do código do repositório. **Revisto em 29/11/2026** (seção logo abaixo); o resto do documento é o levantamento original.

---

## Por que este documento existe

A banca avalia o trabalho contra o pré-projeto. O pré-projeto fixou dez objetivos específicos, treze metas de validação com número e instrumento, e uma lista de tecnologias. Parte disso está atendida, parte está em andamento e parte não vai caber até a entrega.

O que não couber precisa aparecer na monografia como **desvio declarado e justificado** — e a orientadora precisa concordar com cada desvio **antes** da defesa, não durante. É para isso que este documento serve.

Cada linha traz uma de três propostas: **fazer**, **fazer reduzido** ou **desvio declarado**.

---

## Revisão de 29/11/2026 — onde cada promessa chegou

**As duas decisões estão tomadas.** A data final é a **banca, em 14/12/2026**. A Trilha de Autonomia entrou na **versão mínima** proposta abaixo, por decisão do Lucas em 26/11/2026 (item 24, tela 26), com uma diferença: as habilidades saem em ordem de data, **sem o domínio**, porque a área da família nunca recebe o domínio e a folha é o que a família leva para fora.

**Objetivos específicos**

| Nº | Situação em 29/11 |
|---|---|
| 5.1 | Requisitos e regras atendidos. **Pendente:** a matriz de rastreabilidade (documento, fora do código) |
| 5.2 | **Pendente:** BPMN (documento) |
| 5.3 | Classes (revisão de 16/11), DER e dicionário gerados do próprio banco (`docs/09`). **Pendentes:** C4, estados do Objetivo e a revisão dos diagramas de casos de uso e de sequência, que são de 10/09 — o de casos de uso ainda não tem o UC22 (Meus alunos) nem o UC23 (Trilha de autonomia) |
| 5.4 | **Atendido, reduzido** (item 22): PWA instalável e os toques do registro de sessão sem conexão, com fila no aparelho e chave de idempotência gerada nele. Limites na tela 7 do `docs/03` |
| 5.5 | **Atendido**, no servidor (telas 2, 17, 18, 19 e 22, e os avisos da escola na clínica) |
| 5.6 | **Atendido na versão mínima** (item 24): Currículo de Habilidades Funcionais e Perfil de Suporte, só com o que a equipe escreveu |
| 5.7 | **Atendido:** argon2id, sessão no servidor, controle por perfil e atributo, consentimento, auditoria imutável, publicação no Render e no Neon, recuperação de senha por e-mail (item 23). **Desvios declarados:** uma instituição só; TOTP como trabalho futuro |
| 5.8 | Evolução (tela 8) e risco de evasão (tela 11, "pacientes sem sessão") atendidos. Adesão: contagem por atividade na tela 9, sem painel próprio. **Desvio declarado:** sobrecarga do cuidador |
| 5.9 | **Verificação automatizada atendida** (item 25): axe-core no CI, sem nenhuma violação, e teclado nos fluxos principais. **Pendentes:** SUS e testes de tarefa com usuários |
| 5.10 | **Pendente:** viabilidade e ODS (documento). A ODS 8.5 passa a ter a base mínima da tela 26 |

**Metas de validação com número** (itens 25 e 26; o detalhe está no `docs/06`, seção 8)

| Meta | Resultado |
|---|---|
| Escopo: 18 de 24 casos de uso, com Ponte e Trilha | 23 casos de uso (UC01 a UC23), com a Ponte e a Trilha mínima |
| Cobertura ≥ 60% nas regras críticas | Atingida, com cada pacote medido pelos próprios testes (corrigido no item 26): nas regras críticas, de 92,5% a 100% das linhas e de 71,2% (escola) a 95,8% dos ramos. Servidor 87,9% e compartilhado 92,5% das linhas; o front, 29,6%, é verificado no navegador pelo Playwright |
| Offline: 100% de 20 sessões, sem perda nem duplicação | **100%**: 20 sessões, 202 toques, 92 quedas de rede e 41 respostas perdidas; cada toque gravado uma vez, na ordem |
| Acessibilidade: zero violações críticas ou sérias; teclado | **Zero violações** de qualquer impacto em 180 varreduras (todas as rotas, de cada perfil, em 1280 e 375 px, com e sem alto contraste e texto maior). Teclado: entrar, registrar um toque e autorizar a escola até o fim. Achou e corrigiu o "Pular para o conteúdo" |
| Desempenho: primeiro conteúdo em menos de 2 s em 3G; instalável | **FCP de 1,8 s** no 3G simulado do Lighthouse, nota 98, só na tela de entrada. Instalável como PWA |
| Auditoria: 100% das leituras e escritas sobre dado sensível | Atendida pelo interceptador, com o gatilho que torna a trilha imutável |
| SUS, tempo de registro, professor em 30 s, participação | **Pendentes:** dependem da avaliação com usuários |
| Indicadores: três painéis | Dois de três; a sobrecarga do cuidador é desvio declarado |
| Otimização processual e viabilidade | **Pendentes:** dependem do BPMN e do 5.10 |

---

## Duas decisões que são da orientadora

### 1. A data final

O `CLAUDE.md` do repositório registra **23/11/2026** como entrega final. O cronograma do pré-projeto põe a avaliação com usuários (SUS e testes de tarefa) na semana **E13, 23/11**, e a versão final da monografia, a demonstração e o ensaio da defesa na **E14, 30/11**.

Uma semana de diferença decide se a trilha de autonomia e a operação offline cabem. **Qual é a data?**

### 2. A Trilha de Autonomia

O pré-projeto a coloca no **objetivo geral** ("apoiando a transição para a vida autônoma e para o mercado de trabalho"), no **objetivo 5.6**, e na **meta de escopo**, que exige "obrigatoriamente os módulos Ponte Clínica-Escola e Trilha de Autonomia". É também a base da **meta 8.5 da ODS 8**. Em setembro ela foi movida para trabalhos futuros, e hoje não existe no modelo.

**Recomendação: uma versão mínima, derivada do que já existe.**

- O **Currículo de Habilidades Funcionais** é a projeção dos objetivos já dominados de cada pessoa: a redação acessível, o domínio e a data em que o objetivo foi dominado (o campo `dominadoEm`, que já existe), agrupados por domínio.
- O **Perfil de Suporte no Trabalho** é a projeção das estratégias dos cartões, **tal como o terapeuta as escreveu** — nada é gerado automaticamente, o que preserva a regra de que a redação acessível é sempre escrita por um profissional.

Nenhuma entidade de autoria nova: uma tela, uma impressão e um endpoint. Estimativa: três dias. Atende à meta de escopo e dá sustentação à ODS 8.5.

**Alternativa:** desvio declarado, com a reescrita do objetivo geral na monografia e a retirada da ODS 8.5 da justificativa.

---

## Objetivos específicos

| Nº | Prometido | Hoje | Proposta |
|---|----------|--------------|------------|
| 5.1 | Requisitos, regras de negócio e **matriz de rastreabilidade** (requisito, regra, caso de uso e caso de teste), levantados com terapeutas, familiares e educadores | **Parcial.** 23 requisitos funcionais, 14 não funcionais e 15 regras de negócio especificados. Questionário com 19 profissionais de uma clínica, sem familiares nem educadores externos. Matriz não feita | **Fazer** a matriz, até 26/10. A ausência de familiares no levantamento já está declarada no artigo, seção 4.6 |
| 5.2 | BPMN do processo atual e do proposto | **Não iniciado** (semana E04) | **Fazer**, até 26/10. O processo atual sai das respostas abertas do questionário; o proposto, do fluxo do sistema |
| 5.3 | C4 nos três níveis, UML e DER | **Parcial.** Classes (revisão de 15/10), componentes e atividades (05/10). **DER e dicionário de dados entregues em 15/10** (`docs/uml/` e `docs/09`), gerados do catálogo do PostgreSQL com as três migrações, para não divergirem do banco. Casos de uso e sequência existem desde 10/09, anteriores às revisões do modelo. Faltam C4 e estados do Objetivo | **Fazer.** C4, estados e revisão dos dois diagramas antigos até 02/11 |
| 5.4 | Núcleo clínico e **operação offline com sincronização posterior** | **Parcial.** Núcleo pronto no front; servidor em construção. Offline não iniciado: não há service worker nem fila | **Fazer reduzido**: offline só no registro de sessão, que é o caso descrito na justificativa do pré-projeto (terapeuta no tablet, sem conexão estável). Ver a nota sobre conflito, abaixo |
| 5.5 | Ponte clínica-escola | **Atendido no front** (telas 2, 17, 18, 19 e 22) | Concluir no servidor (Etapa 10) |
| 5.6 | Trilha de autonomia | **Não iniciado** | **Decisão da orientadora** (acima) |
| 5.7 | Autenticação, controle de acesso por perfil e atributo, consentimento, auditoria, LGPD, publicação em nuvem | **Parcial.** Consentimento e auditoria prontos e verificados (`docs/06`). Autenticação e nuvem em construção. Não há isolamento por instituição: o modelo não tem entidade de instituição | Concluir no servidor. **Desvio declarado:** a entrega atende uma instituição; o isolamento por instituição fica como trabalho futuro |
| 5.8 | Painéis: evolução, adesão e sobrecarga do cuidador | **Parcial.** Evolução por objetivo pronta (tela 8). A tela 11 já aponta "paciente sem sessão há mais de 15 dias", que é o sinal de risco de evasão. Adesão às atividades de casa: o dado existe, o painel não. Sobrecarga do cuidador: não há fonte de dado | **Fazer** o painel de adesão. **Desvio declarado** para a sobrecarga do cuidador — ver nota abaixo |
| 5.9 | WCAG 2.2 AA, COGA e GAIA; avaliação com usuários reais por **SUS**, **testes de tarefa cronometrados** e verificação automatizada | **Parcial.** Conformidade trabalhada nas telas e em documento próprio. Não há verificação automatizada. SUS e testes de tarefa não iniciados | **Fazer.** axe-core na integração contínua; SUS e testes de tarefa sobre o sistema publicado, na semana E13 |
| 5.10 | Viabilidade técnica, econômica, operacional e legal; ODS 3.4, 3.8 e 8.5 | **Não iniciado** (semana E04). A ODS 8.5 está sem sustentação, porque depende da 5.6 | **Fazer**, até 02/11, com o custo mensal de infraestrutura por instituição |

**Nota sobre o conflito no offline.** O pré-projeto exige "política declarada de resolução de conflito". Registro de sessão é só inclusão — ninguém edita a sessão de outro terapeuta ao mesmo tempo. O conflito que existe de verdade é o reenvio: a rede cai no meio do envio, e o aparelho manda de novo. A política é uma **chave de idempotência gerada no aparelho**: a mesma sessão enviada duas vezes grava uma vez só. É exatamente o que a meta pede — "sem perda nem duplicação".

**Nota sobre a sobrecarga do cuidador.** Medi-la exige aplicar um instrumento às famílias, o que é coleta de dado de saúde de terceiros. O próprio pré-projeto restringe a avaliação empírica a profissionais e educadores maiores de idade justamente para não depender do Comitê de Ética, cujo prazo é incompatível com o trabalho. O desvio decorre dessa delimitação.

---

## Metas de validação

| Meta do pré-projeto | Situação e proposta |
|----------|---------------|
| **Escopo:** no mínimo 18 de 24 casos de uso, obrigatoriamente Ponte e Trilha | O modelo tem hoje 21 casos de uso, sem a trilha. **Sem a trilha, a meta não é atingida como foi escrita** — depende da decisão 2 |
| **Cobertura** de testes ≥ 60% nas regras críticas | Provável, com 177 testes, mas **ainda não medida**. Fazer: relatório de cobertura na integração contínua |
| **Offline:** 100% de 20 sessões sincronizadas, sem perda nem duplicação | Com o 5.4 reduzido: teste de integração automatizado com rede intermitente simulada |
| **SUS** ≥ 68 por perfil, 75 no terapeuta | Semana E13 |
| **Tempo de registro de sessão** 40% menor que no processo atual | Semana E13. Exige cronometrar também o processo atual, no prontuário físico — combinar com a clínica |
| **Professor registra ocorrência** em até 30 s, com no mínimo **cinco educadores** | Semana E13. **Risco:** o questionário teve dois respondentes da área educacional. É preciso recrutar educadores agora |
| **Acessibilidade:** zero violações críticas ou sérias; navegação integral por teclado | axe-core na integração contínua e verificação manual |
| **Auditoria:** 100% das leituras e escritas sobre dado sensível registradas | **Corrige uma decisão de 13/10** — ver abaixo |
| **Desempenho:** primeiro conteúdo em menos de 2 s em 3G; instalável como PWA | Google Lighthouse. A instalação como PWA vem com o 5.4 |
| **Indicadores:** três painéis — evolução, adesão e risco de evasão, sobrecarga do cuidador | Dois de três com a proposta; o terceiro é desvio declarado |
| **Otimização processual:** processo proposto com ao menos duas etapas de retrabalho a menos | Depende do BPMN (5.2) |
| **Viabilidade** nas quatro dimensões, com custo mensal por instituição | Depende do 5.10 |
| **Participação:** no mínimo 15 entre terapeutas, educadores e familiares, com registro de consentimento | O questionário de outubro teve 19 profissionais, sem familiares, e não registrou consentimento formal. Na E13: termo de consentimento simples, participante adulto, sobre usabilidade. A ausência de familiares é declarada |

### A meta de auditoria corrige uma decisão de 13/10

Em 13/10 a regra 6 foi reescrita como "piso, não teto": só a leitura por quem está fora da clínica precisaria ficar registrada. **O pré-projeto promete 100% das leituras e escritas sobre dado sensível**, e aquela redação foi feita sem ele à vista. Ela é revogada.

No servidor, isso é barato: um interceptador registra toda leitura e escrita de dado do paciente, sem depender de cada função lembrar de auditar. A tela 13 já tem os filtros — por paciente, por ação, só tentativas negadas — para lidar com o volume.

---

## Tecnologias

| Pré-projeto | Proposta |
|---------|----------------|
| React 18, TypeScript, Vite, TailwindCSS | Atendido |
| vite-plugin-pwa, Workbox, Service Worker, IndexedDB com Dexie.js | Service worker e IndexedDB, **escritos à mão** (item 22): o código do cache fica inteiro à vista e nunca guarda resposta da API. Desvio menor |
| **Node.js 20** com NestJS e OpenAPI | **Node.js 22** — o 20 deixou de ter suporte em 30/04/2026. NestJS atendido. OpenAPI atendido: `docs/api/openapi.json`, gerado do código pelo `@nestjs/swagger` (item 25), com a interface só no desenvolvimento |
| PostgreSQL 16 com Prisma | Atendido, no Neon |
| Vitest, Supertest, Playwright, axe-core | Atendidos: Vitest, com cobertura; Playwright e axe-core no CI (item 25) |
| Git, GitHub, GitHub Actions | Atendido |
| Mermaid e draw.io | Diagramas gerados por código, em SVG. Desvio menor: o resultado é o mesmo, e o código do diagrama fica versionado |
| Figma e guia de estilo acessível | Guia de estilo em `docs/02-DESIGN-SYSTEM.md`, aplicado no código. Desvio menor |
| Python 3.12, FastAPI e pandas para o serviço analítico | **Desvio:** os indicadores são calculados na própria API. Uma linguagem e um serviço só — um segundo serviço gratuito também dormiria e também precisaria ser mantido acordado |
| Recharts ou Chart.js, com alternativa textual | Gráficos próprios em SVG, com tabela alternativa. Desvio menor |
| JWT com refresh rotativo, Argon2id, RBAC/ABAC e TOTP | Argon2id e controle por perfil e atributo: atendidos. **JWT substituído por sessão no servidor** com cookie `httpOnly`: front e API no mesmo endereço, e encerrar uma sessão tem efeito imediato. TOTP: trabalho futuro |
| Redis com BullMQ | **Desvio:** não há processamento assíncrono no escopo entregue. A fila do offline fica no aparelho |
| Docker, Render ou Railway, PostgreSQL gerenciado (Neon ou Supabase), armazenamento S3 | **Render e Neon, exatamente o previsto.** Docker: atendido (o Render implanta a partir do Dockerfile). S3: desvio — não há arquivo a guardar |
| pdfmake ou Puppeteer | **Desvio:** o relatório emitido é guardado com o conteúdo e o resumo criptográfico, e a impressão em PDF é feita pelo navegador |

---

## Também precisa aparecer na monografia

- **O nome mudou.** O pré-projeto se chama **Percurso**; o sistema entregue se chama **SINCTEA**. A monografia precisa registrar a mudança e a razão.
- **A avaliação com usuários** (SUS e testes de tarefa) precisa acontecer antes da banca, em 14/12, e depende de recrutar profissionais e, sobretudo, **cinco educadores**.
- **Contingência.** O pré-projeto já prevê congelar o código na E13 e gravar um vídeo da demonstração, para o caso de a nuvem falhar no dia. Fica mantido.
