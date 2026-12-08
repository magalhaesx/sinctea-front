# SINCTEA — Sistema Integrado de Continuidade Terapêutica no TEA

Trabalho de Conclusão de Curso · Sistemas de Informação (Noturno) · Centro
Universitário FAMETRO
Eduardo da Cruz Monteiro (2382960) · Lucas Magalhães Pinto (2394090)
Orientadora: Profa. Luana Leal · Data final: banca em 14/12/2026

> **Leia este arquivo inteiro antes de escrever código.** Ele contém regras que não
> podem ser inferidas do código, e várias têm consequência legal.

---

## Documentos deste repositório

| Documento | Quando ler |
|---|---|
| `docs/01-ARQUITETURA.md` | Antes de criar qualquer pasta, rota ou serviço |
| `docs/02-DESIGN-SYSTEM.md` | Antes de escrever qualquer CSS ou componente |
| `docs/03-TELAS-SISTEMA.md` | Antes de construir cada tela |
| `docs/04-SITE-COMERCIAL.md` | Suspenso em 13/10/2026 — ver `docs/07`, Etapa 13 |
| `docs/05-ROTEIRO-CLAUDE-CODE.md` | A ordem das etapas de implementação |
| `docs/06-VERIFICACAO-DAS-REGRAS.md` | Ao afirmar que uma regra está garantida |
| `docs/07-BACKEND.md` | Antes de qualquer trabalho no servidor |
| `docs/08-ADERENCIA-AO-PRE-PROJETO.md` | Ao afirmar que um objetivo do pré-projeto foi atendido |
| `docs/09-DICIONARIO-DE-DADOS.md` | Ao afirmar algo sobre o banco |
| `docs/PROMPT.md` | O prompt que originou a interface (entrega acadêmica) |
| `docs/USO-DA-IA.md` | Como a IA foi empregada, e onde errou |

---

## 1. O que o sistema é

Sistema de informação web para gestão e acompanhamento terapêutico de pessoas
com Transtorno do Espectro Autista, em contexto multidisciplinar. É uma PWA, e
registra os toques da sessão sem conexão (item 22; `docs/07`, seção 3A).

O diferencial não é a clínica: é a **continuidade entre os três ambientes** em que
a pessoa vive — clínica, casa e escola. O sistema não faz diagnóstico e não
substitui julgamento profissional.

**Fundamento:** segundo o Mapa Autismo Brasil (Instituto Autismos, 2026), 56,5% das
pessoas com TEA recebem no máximo duas horas semanais de terapia e 16,4% não
recebem nenhuma. A maior parte do tempo de vigília transcorre fora do ambiente
terapêutico.

O repositório contém o sistema em `/app` e, em `/`, uma página institucional, se
houver tempo (`docs/07`, Etapa 13). Os dois compartilham design system e deploy.
Ver `docs/01-ARQUITETURA.md`.

### Fora de escopo, declarado
Módulo financeiro, faturamento e TISS · homologação RNDS · aplicativos nativos ·
telessupervisão com vídeo · correlação de contexto com aprendizado de máquina ·
integração com wearables · fila de processamento assíncrono (Redis + BullMQ).

## 2. Atores e áreas

| Área | Ator | Dispositivo | Característica |
|---|---|---|---|
| Clínica | Terapeuta, Coordenador, Administrador | Desktop / tablet | Densidade alta, registro rápido, offline |
| Família | Responsável | Celular | Linguagem cotidiana, uma decisão por tela |
| Escola | Professor / AEE | Celular | Consulta em segundos, zero conteúdo clínico |

Três áreas de navegação **independentes**, não um sistema único com menus ocultos
por permissão. A separação é estrutural e sustenta a minimização de dados da LGPD.

## 3. Regras invioláveis

**Se um pedido conflitar com qualquer uma destas, pare e avise. Não decida
sozinho.**

1. **Quem autoriza o acesso da escola é o Responsável legal — nunca a escola.**
   Responsável legal é quem tem `responsavelLegal` verdadeiro no `VinculoFamiliar`
   com aquele paciente: a autoridade é da relação, não do perfil. O professor cria
   conta a partir de convite de uso único, com expiração em 72 horas. Não existe
   autocadastro de professor.

2. **Nenhum dado atravessa a fronteira do contexto clínico sem verificação de
   consentimento vigente e de escopo.** A verificação ocorre a cada leitura, antes
   de qualquer retorno de dado. É o UC21 e o passo 15 do diagrama de sequência.
   A lista de alunos do professor (UC22) é calculada a partir dos vínculos do
   próprio professor e carrega nome do aluno, escola, turma, turno, situação do
   consentimento e validade — sem nenhum conteúdo clínico. É a exceção prevista no
   passo 27 do diagrama de sequência.

3. **A escola nunca acessa evolução, plano terapêutico, diagnóstico, laudo ou
   histórico de sessões.** Restrição de estrutura de dados, não de tela.

4. **Todo objetivo tem duas redações gravadas separadamente:** `descricaoTecnica`
   (equipe) e `descricaoAcessivel` (família e escola). A acessível é escrita pelo
   terapeuta — **nunca gerada automaticamente**. Não crie botão que a gere.

5. **A revogação de consentimento produz efeito imediato.** Sem carência, sem cache
   que sobreviva a ela.

6. **Toda leitura e escrita de dado do paciente é registrada**, assim como a
   concessão de acesso e a **tentativa de acesso negada**. Registro imutável. No
   servidor, quem registra é um interceptador, e não cada função lembrando de
   auditar (`docs/07`, Etapa 10).

### Documento clínico emitido

**Documento clínico emitido carrega o nome e o registro no conselho do autor.
Sem registro preenchido, não se emite.** O sistema não inventa a identificação
de quem assina, pela mesma razão da regra 4: não se preenche, no lugar do
profissional, aquilo que só ele pode responder. O registro se completa em
Perfil e preferências, pelo próprio dono — nunca pela administração.

### Vocabulário obrigatório
O professor **relata o que observou**; a **leitura clínica é do profissional
habilitado**. Ocorrência da escola entra como *evento comportamental preliminar*.
Nada de vocabulário interpretativo ou culpabilizante na área da escola.

## 4. Modelo de dados

22 classes. Diagrama completo em `docs/uml/`.

```
Usuario ◁── Profissional | Responsavel | ProfessorAEE      (herança: autenticação única)
Usuario 0..1─* RegistroAuditoria
Responsavel 1─* VinculoFamiliar *─1 Paciente               (parentesco é da relação)
Paciente 1─* Sessao        Sessao *─1 Profissional          ("conduzida por")
Paciente 1─* PlanoTerapeutico *─1 Profissional              ("autor")
Paciente *─1 Profissional     ("responsável pelo caso")
Paciente *─1..* Profissional  ("equipe")
PlanoTerapeutico ◆─* Objetivo        (composição: objetivo não existe sem plano)
Objetivo ◆─1 CriterioDominio
Objetivo 1─* AtividadeCasa | CartaoEstrategia
AtividadeCasa 1─* ExecucaoAtividadeCasa *─1 Responsavel
Sessao ◆─* RegistroAtividade *─1 Objetivo
Paciente 1─* OcorrenciaComportamental *─0..1 Sessao
RelatorioEvolucao *─1..* Objetivo   ("abrange")
Responsavel 1─* Consentimento *─1 Escola | 1─1 Paciente
Consentimento 1─1..* ConviteEscolar 1─0..1 VinculoEscolar 1─* OcorrenciaEscolar
VinculoEscolar *─1 ProfessorAEE
OcorrenciaEscolar ⇢ OcorrenciaComportamental   («gera»)
Perfil é enumeração, não classe.
```

A cadeia `Consentimento → ConviteEscolar → VinculoEscolar → OcorrenciaEscolar` é o
que torna a regra 2 difícil de burlar: sem consentimento não há convite, sem
convite aceito não há vínculo, sem vínculo não há ocorrência. **Não crie atalhos
que contornem essa cadeia.**

### O diagrama é modelo, não contrato de API

O diagrama de classes é modelo de domínio e de persistência, não contrato de API.
Chave estrangeira, campo calculado e recorte de resposta pertencem à camada de
serviços e **não entram no diagrama**.

Atributo de persistência que nunca trafega — `senhaHash` — **permanece no diagrama
e fica fora dos tipos do front-end**.

**O nome da operação na fachada de serviços pode diferir do nome no diagrama.** O
diagrama nomeia a operação de domínio; o serviço nomeia a chamada como ela se lê no
código. `CartaoEstrategia.iniciarDe(objetivo)` no diagrama é
`servicos.planos.criarCartao(objetivoId, dados)` na fachada. Isso não é divergência — é a
mesma separação que mantém chave estrangeira fora do diagrama.

## 5. Stack

| Camada | Tecnologia | Situação |
|---|---|---|
| Front-end | React 18 + TypeScript + Vite + TailwindCSS | Pronto (v1.0.0) |
| Dados | Camada de serviços com implementação simulada | Ver `docs/01` seção 4 |
| Back-end | NestJS sobre Node.js 22 LTS | Pronto (v1.0.0), `docs/07` |
| Banco | PostgreSQL + Prisma, hospedado no Neon | Pronto (v1.0.0), `docs/07` |
| Hospedagem | Render, servindo front e API no mesmo endereço | Pronto (v1.0.0), `docs/07` |

Qualidade: ISO/IEC 25010:2023. Método: Kanban com limites de trabalho em progresso.

## 6. Convenções

- **Identificadores em português sem acento**, seguindo o diagrama de classes:
  `descricaoTecnica`, `VinculoEscolar`. Comentários em português.
- **Nomes de classe exatamente como no diagrama.** `CartaoEstrategia`, não
  `CartaEstrategia`.
- Atributos na UML na forma `nome : Tipo`.
- Commits em português, imperativo, referenciando o caso de uso:
  `feat(UC15): consulta do cartao de estrategias`.
- **Produção começa vazia** e se preenche pelo uso: nenhum registro é
  pré-carregado, e a semente não roda em produção. **Os testes usam dados
  fictícios próprios** — dado de teste não é dado do site. O aviso *"Ambiente
  acadêmico do TCC SINCTEA. Não cadastre dados de pacientes reais."* (`docs/07`,
  seção 0) saiu das telas de acesso — entrar, aceitar convite e definir senha —
  em 25/10/2026 e, em 29/10/2026, do rodapé do app e do relatório impresso
  (item 21), por decisão do Lucas. A regra de cadastrar só dado fictício
  continua: só deixou de aparecer na tela
- Nenhum componente importa de `servicos/mock`. Importa sempre de `servicos`.

## 7. Estado atual

Atualizado em 29/11/2026, na versão v1.0.0, lendo o código — não a memória.

**Concluído**
- Pré-projeto entregue em 17/08 — não pode mais ser alterado
- Alinhamento aos 5 eixos · cronograma de 13 semanas · quadro Kanban
- Modelagem UML: casos de uso, classes (revisão de 16/11 em `docs/uml/`), sequência
- DER e dicionário de dados (`docs/uml/` e `docs/09`), gerados em 16/11 do
  catálogo do PostgreSQL com as doze migrações, até `fuso_do_banco`
  (item 19c); o dicionário registra também a configuração do banco
  (TimeZone=UTC). Não se editam à mão: mudou o esquema, geram-se de novo
- Documento de IHC e UX/UI com avaliação heurística e conformidade
- **As 22 telas existem e falam com a camada de serviços**, e as telas 25,
  trilha administrativa (item 13), e 26, trilha de autonomia (item 24), em 28 rotas do produto (as 3 de acesso e as 25 de `/app`), mais `/sobre` e a vitrine `/dev/estados`, que só existe no servidor de
  desenvolvimento. Nenhuma tela lê dado fixo: `src/dados` foi removido, e o teste
  de arquitetura impede que volte. A tela 20, ajuda, é texto fixo por natureza
- **Camada de serviços**: `compartilhado/src/contratos.ts` com 16 serviços; implementação
  simulada que aplica controle de acesso e auditoria; o cliente da API, que
  não aplica regra nenhuma. A versão publicada usa só a API, e o mock fica
  fora do pacote; no desenvolvimento, `VITE_API_URL` escolhe entre as duas
- **841 testes em 75 arquivos, nos três pacotes e na verificação que os
  atravessa** (`verificacao/`), rodados por um único `npm test` na raiz, sem
  passo manual. O principal ainda é
  `src/servicos/mock/regrasInviolaveis.test.ts`, que verifica as regras
  invioláveis na camada de dados, e não na tela. Os 426 do servidor rodam contra
  um PostgreSQL 17 de verdade. No navegador, mais 39, com o Playwright: 28 do axe,
  5 de teclado (itens 25 e 27) e 6 de leiaute — as preferências no celular e a
  tela 14 sem os textos de apoio (correções de 07/12/2026, `docs/06`, seção 10)
- **As seis regras verificadas** em `docs/06`: para cada teste citado, a regra foi
  quebrada de propósito para confirmar que ele falha, e as quebras que não
  derrubaram teste nenhum estão registradas
- Termo de consentimento versionado, com resumo verificável (abaixo)
- Em push na main, o workflow Publicar (`deploy.yml`) testa contra o
  PostgreSQL 17, com a cobertura, constrói a imagem Docker, põe a imagem para
  rodar e, com o job `navegador` também verde — o axe, o teclado e o Lighthouse
  (item 25) —, só então migra o banco, com o papel dono. Não publica mais no
  GitHub Pages. Em pull request, `verificar.yml` roda os mesmos dois jobs
- Uma tag por etapa fechada: `entrega-2026-09-14`, `etapa-6`, `etapa-7`, `etapa-8`,
  `etapa-9`

**Feito — o caminho principal (itens 1 a 6, até 19/10)** (`docs/07`, seção 0)

Em 16/10, a orientadora pediu o sistema real, **sem nenhum dado fictício no
site**, com front e backend prontos em 19/10. A seção 0 do `docs/07` vale sobre o
resto dele: o sistema nasce vazio, o caminho principal vem primeiro, e a semente
em produção (o antigo passo B5) foi cancelada. No código, hoje:
- Passos 1 a 4 e o 4b feitos: `docs/07` e `CLAUDE.md`; os restos da Etapa 8;
  *npm workspaces* com três pacotes — o front na raiz, `compartilhado/` com
  tipos, contratos e domínio, e `servidor/` com NestJS; o banco; e, no 4b, os
  caminhos coerentes e as datas civis
- O banco: `servidor/prisma/schema.prisma`, com Prisma 7.10.0 e o adaptador
  pg. São 22 tabelas: 21 das classes (`CriterioDominio`, objeto de valor, vira
  colunas de `objetivo`) e a de junção da equipe do paciente. A migração inicial traz
  os CHECKs da seção 7 do `docs/01` e os *triggers* que tornam imutáveis a
  auditoria e o relatório emitido. A semente porta os dados do mock, com senha
  em argon2id, tokens de convite aleatórios e dois relatórios emitidos. Ela serve
  só aos testes: em produção não roda
- A segunda migração, `caminhos_coerentes`, garante que dois caminhos entre
  as mesmas linhas levam ao mesmo paciente: cinco chaves estrangeiras compostas
  (vínculo escolar → consentimento e → convite, ocorrência escolar → vínculo,
  ocorrência comportamental → ocorrência escolar e → sessão) e *triggers* para o
  que chave composta não alcança — o objetivo da atividade de casa e do registro
  de sessão, os objetivos do relatório e o dono fixo de plano, objetivo e
  sessão. Composição sem cascata: apagar plano com objetivo é recusado. Entraram
  também os índices das chaves estrangeiras e dos filtros (`docs/06`, seção 7)
- A terceira, `chaves_compostas_sem_cascata`, tira a cascata da atualização das
  cinco chaves compostas: trocar o paciente de um consentimento com vínculo é
  recusado, em vez de levar o vínculo e as ocorrências junto
- **Datas civis** — nascimento, validade do consentimento, período do relatório,
  início e revisão do plano, dia da atividade de casa — são `DataCivil`,
  "AAAA-MM-DD", sem hora nem fuso, do banco à tela. A validade vale o dia
  inteiro e termina à 00:00 do dia seguinte em Manaus (`fimDaValidade`, em
  `compartilhado/src/dominio/datas.ts`), qualquer que seja o fuso da máquina:
  o teste roda com ela em UTC, em Tóquio e em Manaus
- `GET /api/saude` lê o banco: responde 200 com o nome da última migração
  aplicada, ou 503 com o banco fora do ar
- Na máquina de desenvolvimento, `npm run banco -w @sinctea/servidor` sobe um
  PostgreSQL 17 embutido em `servidor/.banco/`, porta 54329, sem instalação nem
  Docker. Nos testes, um embutido descartável; no CI, o serviço `postgres:17`
- O deploy (passo 5 da Etapa 9): o `Dockerfile` (Node 22 em Debian slim, só
  dependências de produção, sem o Prisma CLI); o Nest servindo o build do front
  na raiz quando `PASTA_DO_FRONT` aponta para ele, com a API em `/api` e 404 em
  JSON para o resto; e o papel `sinctea_app`, que não é dono de nada
  (`servidor/prisma/papel-aplicacao.exemplo.sql`). O Neon tem as nove
  migrações, aplicadas pelo job `migrar`; o `sinctea_app` foi conferido nele.
  O Render publica em https://sinctea.onrender.com
- Os três pacotes são ESM. O front compila o fonte do compartilhado pela
  condição `fonte` do `package.json`; o servidor importa o JavaScript de
  `compartilhado/dist`, que o build dele gera antes
- **Item 1 do caminho principal feito — autenticação de verdade.** Entrar,
  sair, sessão atual, trocar de perfil e primeiro acesso por link, na API e na
  tela (`/app/primeiro-acesso/:token`). Senha em argon2id; sessão no banco
  (`sessao_login`), 24 horas desde o último uso, cookie `httpOnly`, `Secure` e
  `SameSite=Lax` — desde o item 9, um por vaga do navegador; link de 72 horas e uso único (`acesso_inicial`); dos dois
  tokens, o banco guarda só o resumo SHA-256. E-mail gravado em minúsculas, com
  CHECK. Limite de tentativas: 5 senhas erradas para o mesmo e-mail em 15
  minutos, ou 20 do mesmo IP, bloqueiam por 15 minutos; fica em memória, e
  reiniciar o servidor zera a contagem. As duas tabelas novas são
  infraestrutura, e não classes: o banco tem
  24 tabelas, e o diagrama continua com 22 classes
- **A regra 6 no servidor:** toda rota declara a auditoria (`@Auditar` ou
  `@SemDadoDoPaciente`) e a guarda recusa a que não declara; o interceptador
  grava o registro antes de a resposta sair, e o filtro de erros registra toda
  negativa. As rotas da clínica (item 3), da família e da escola (item 4) leem
  dado do paciente, cada uma com a sua declaração. O mock continua registrando
  só parte (achado 2 do `docs/06`)
- **Item 2 feito — usuários e profissionais.** A gestão de usuários (tela 14) e
  os dados profissionais (tela 21) falam com a API. A conta da equipe nasce com
  uma senha que ninguém conhece e um link de primeiro acesso, que a tela mostra
  para quem cadastrou entregar; "Gerar novo link de acesso" serve ao link
  vencido, enquanto a pessoa não definiu a senha. Depois, é o link para nova
  senha, com motivo (item 13)
- **Item 3 feito — pacientes, plano com cartão e sessão.** As telas 4 a 7 e a
  validação da coordenação falam com a API. Entraram o cadastro do responsável
  na ficha, com o link de primeiro acesso (lacuna 2), o "Criar plano" (lacuna 3)
  e o cartão de estratégias escrito pelo terapeuta, sempre com conteúdo
  (lacuna 5); `iniciarCartao` saiu. Encerrar a sessão atualiza o percentual e a
  situação do objetivo trabalhado — o mock nunca atualizava, e com o sistema
  vazio o medidor ficaria em zero. Os eventos comportamentais da ficha, a
  evolução, as atividades e o relatório ainda são do mock
- **Item 4 feito — família, escola, consentimento e convite.** As telas 2,
  15, 17, 18, 19 e 22 falam com a API. Só o responsável legal concede e
  reemite o convite; qualquer responsável vinculado encerra, e a leitura
  seguinte da escola já é negada. O convite guarda só o resumo SHA-256 do token
  (migração `convite_token_resumo`). A família cadastra a escola que não está
  na lista, depois de ver as parecidas do mesmo município (lacuna 4). O
  professor de mais de um aluno aceita o convite novo com o e-mail e a senha
  da conta que já tem, e a senha errada conta no limite de tentativas. As
  regras 1, 2, 3, 5 e 6 estão provadas contra a API em
  `servidor/test/escola.test.ts`, com as quebras no `docs/06`. A ocorrência da
  escola entra como evento preliminar, mas a clínica só a lê depois de 19/10
  (avisos da escola); a tela 19 diz "guardado", e não "avisada"
- **Item 5 feito — o front publicado só com a API.** No build de produção,
  `servicos/index.ts` usa só a API, no `/api` do mesmo endereço, e o plugin
  `semMockNoPacote` do `vite.config.ts` deixa o mock fora do pacote. As telas
  fora do caminho principal — agenda, indicadores, auditoria, evolução,
  atividades de casa e relatório — saem das rotas e do menu (`src/app/caminhoPrincipal.ts`); a coordenação entra na
  fila de planos.
  Saíram também `entrarDemonstracao` da API, o bloco de demonstração da
  entrada e `/dev/estados`. O aviso do ambiente ficou no rodapé do app, fora das
  telas de acesso desde 25/10, até sair de tudo em 29/10 (item 21).
  O servidor manda `nosniff`, `no-referrer` e `X-Frame-Options: DENY` em toda
  resposta. `src/publicacao.test.ts` confere o próprio pacote de produção. No
  desenvolvimento sem `VITE_API_URL` e nos testes, o mock e as telas
  continuam
- **Item 6 feito — o relato da escola chega à clínica** (decisão do Cowork em
  16/10). Os avisos da escola no painel do terapeuta (tela 3, sem a agenda),
  os eventos comportamentais na ficha (tela 5) e a leitura clínica falam com a
  API. Só a equipe do paciente e a coordenação alcançam o evento; a leitura
  clínica é gravada uma vez, com trava na própria gravação; a lista de avisos,
  os eventos, a leitura e a negativa entram na trilha. O aviso vale por sete
  dias e sai da lista com a leitura; o evento continua na ficha. Encerrado o
  acesso da escola, o que ela relatou continua na clínica. Testes em
  `servidor/test/ocorrencias.test.ts`, quebras no `docs/06`
- **Item 7, parte 1 — a evolução da sessão** (Resolução CFP 001/2009). Encerrar
  exige a evolução, escrita pelo profissional e gravada como veio; o CHECK
  `sessao_evolucao_so_encerrada` (migração `evolucao_da_sessao`, `NOT VALID`
  para as sessões do primeiro ensaio) a quer preenchida se e só se a sessão
  está encerrada. Ela aparece no histórico de sessões da ficha, só para a
  equipe e a coordenação, e a trilha registra que foi escrita, sem o texto. O
  registro ABC na sessão voltou à versão publicada. Testes em
  `servidor/test/sessao.test.ts`
- **Item 7, parte 2 — navegação e edição.** Toda tela do app tem a trilha
  com links de volta (Pacientes › nome do paciente › Plano), e o Voltar do
  navegador funciona. Depois de salvar, a tela fica onde estava: a recarga não
  volta ao "carregando". Com o plano em `RASCUNHO` ou `DEVOLVIDO`, editam-se o
  objetivo (as duas redações e o critério) e as datas, com `ALTERACAO` e o
  `valorAnterior` só do que mudou. Testes em `servidor/test/edicao-plano.test.ts`
- **Item 7, parte 3 — duas contas no mesmo navegador.** Um 401 ou 403 fora
  da autenticação faz o front reler a sessão (`aoNegarAcesso`, em
  `src/servicos/api/cliente.ts`); se outra janela trocou a conta ou o perfil,
  ou saiu, um aviso por cima da tela diz isso e pede para recarregar
  (`src/app/AvisoDeJanela.tsx`). Testes em `src/contexto/mudancaDaSessao.test.ts`.
  Com o item 9, o aviso fica para o caso que ainda existe: a aba duplicada, que
  leva a mesma vaga, quando uma das duas sai ou troca de perfil
- **Item 7, parte 4 — especialidade no lugar de "terapeuta".** Nenhuma tela
  diz a palavra: o perfil aparece como "Profissional da clínica", a pessoa
  como "Ana Souza · Psicologia" (`comEspecialidade` e `papelNaTela`, em
  `src/app/perfis.ts`), e o texto genérico diz "profissional". A sessão, a
  lista de pacientes e a fila de planos trazem a especialidade; convidar
  profissional da clínica a exige. O enum `TERAPEUTA` continua no código e no
  banco. `src/publicacao.test.ts` confere que o pacote não tem a palavra
- **Item 8, parte 1 — editar o responsável na rede de apoio.** A equipe do
  paciente e a coordenação corrigem nome, telefone e parentesco a qualquer
  momento; o e-mail, só enquanto o primeiro acesso está pendente, porque
  depois ele é o login da pessoa — conferido antes e na própria gravação. O
  e-mail fica em minúsculas e único, e o de uma conta da equipe ou da escola é
  recusado. `ALTERACAO` com o `valorAnterior` só do que mudou. Quem responde
  legalmente não se edita (afirmação 1, abaixo). Testes em
  `servidor/test/responsavel.test.ts`
- **Item 8, parte 2 — link para nova senha do responsável** (decisão de
  18/10, que muda a de 16/10). Depois que o responsável definiu a senha, só a
  coordenação gera o link para nova senha, nunca a equipe sozinha, e com
  motivo, que vai para a trilha com quem gerou. O link é o mesmo
  `acesso_inicial` — 72 horas, uso único, só o resumo SHA-256 —, agora com
  `finalidade` e `geradoPorId` (migração `link_de_nova_senha`). Usado, troca a
  senha e encerra todas as sessões da pessoa; no acesso seguinte, ela vê
  *"Sua senha foi redefinida pela clínica em <data>, a pedido de <nome da
  coordenação>. Se não foi você quem pediu, procure a clínica."*, até dar
  ciência. Enquanto o primeiro acesso está pendente, o "Gerar novo link"
  continua com a equipe. Testes em `servidor/test/responsavel.test.ts`
- **Item 9 — uma conta por aba no mesmo navegador** (`docs/07`, D5, revisto
  em 24/10). Cinco vagas, cada uma o seu cookie httpOnly (`sinctea_sessao_1` a
  `_5`); quem abre sessão recebe a primeira vaga livre, e a sexta conta é
  recusada antes de gastar senha, link ou convite. A aba guarda só o número da
  vaga em `sessionStorage` e o manda no cabeçalho `X-Sinctea-Aba`; sem ele, não
  há sessão. O token nunca vai para `sessionStorage` nem `localStorage`. A aba
  nova mostra *Contas abertas neste navegador* (`GET /api/auth/contas-abertas`:
  vaga, nome e perfil ativo, nunca o token). Sair e trocar de perfil valem só
  para a vaga; desativar e trocar a senha encerram todas. O cookie antigo,
  `sinctea_sessao`, é apagado onde aparecer. Na rede de apoio, quem não é da
  coordenação vê *✓ Já definiu a senha*. Testes em `servidor/test/vagas.test.ts`
  e `src/servicos/api/vaga.test.ts`
- **Item 10 — as divergências do fim do `docs/03`.** Objetivo novo só com o
  plano em rascunho ou devolvido, no servidor e no mock, com a recusa da
  edição; na tela 6, "Adicionar objetivo" some do plano vigente e da fila, e
  os cartões continuam. O cartão da escola traz os escopos que a família deu, e
  a tela 18 só oferece o registro com o de registro. A tela 17 diz "Acesso
  ainda não começou", como a ficha. O vazio dos eventos da ficha cita o registro
  em sessão; o erro de "Enviar para validação" sai em aviso de erro; a tela 19
  só fala da versão anterior depois de uma correção. Revisar o plano vigente
  ficou como lacuna no `docs/03`: precisa de versão nova do plano
- **Item 11 — o conteúdo do app ocupa a largura da tela.** O cartão vai até a
  borda da área ao lado do menu, com 20 px de margem (32 px a partir de xl), e
  para em 1800 px, centralizado (`src/app/LayoutApp.tsx`). A adaptação é pela
  largura, com os breakpoints do Tailwind, nunca pelo aparelho. Texto corrido
  continua em 65 caracteres por linha — inclusive o subtítulo (`Titulo`), a dica
  do campo (`Campo`) e o texto do aviso (`Aviso`). As telas que eram estreitas
  ganharam colunas na mesma ordem; só a entrada, o convite e o definir senha
  continuam estreitos. Conferido em 360, 768, 1366, 1920 e 2560 px, sem rolagem
  horizontal
- **Item 12 — o menu atrás do botão ☰**, em qualquer largura. A barra do topo
  tem o ☰ e o nome do sistema; a partir de lg, também quem está na sessão e o
  "Sair". O menu abre como gaveta pela esquerda, um diálogo modal
  (`src/app/LayoutApp.tsx`): o foco entra no primeiro item e fica preso na
  gaveta (`src/app/gaveta.ts`); Esc, o ✕, o toque no fundo e a troca de rota
  fecham, e o foco volta ao ☰; o resto da página fica inerte. As preferências
  passaram para dentro do menu. O conteúdo ocupa a largura toda, até 1800 px
- **Item 13 — o administrador além da gestão de usuários**, sem nunca alcançar
  dado clínico (regra 3), nem pelo texto da auditoria. Na tela 14, o link para
  nova senha da equipe que já definiu a senha e do professor, só do
  administrador, com motivo na trilha e o mesmo `acesso_inicial` do item 8:
  usado, troca a senha e encerra as sessões, e o acesso seguinte avisa a pedido
  de quem. O de primeiro acesso, sem motivo, fica só para quem ainda não definiu
  a senha. O do responsável continua com a coordenação, e o servidor recusa o
  administrador. A tela 25, trilha administrativa (`/app/admin/trilha`), mostra
  só registro sem paciente e de uma entidade de `ENTIDADES_ADMINISTRATIVAS`
  (`compartilhado/src/dominio/auditoria.ts`): contas, links de acesso, escolas e
  a própria trilha. Sem IP, vinte por página, com filtros de período, pessoa e
  ação; sem editar, apagar nem exportar; ler a trilha entra nela. Testes em
  `servidor/test/administracao.test.ts`
- **Item 13b — as respostas do Cowork ao item 13.** A tela 25 é o UC19, com o
  administrador como segundo ator, só com o recorte administrativo. A trilha
  guarda o valor anterior só do que mudou nos perfis e na situação da conta e
  nos dados profissionais da tela 21; os perfis comparam como conjunto, e nunca
  entra senha nem token. Na trilha administrativa, a escola cadastrada por um
  responsável sai como "Um responsável", sem o nome nem o id, e o filtro por
  pessoa não a traz; o banco guarda o nome. A tela 1 diz à equipe que peça à
  administração um link para nova senha
- **Item 13c — as três decisões do 13b.** A troca de perfis é gravada com os
  nomes de tela ("Perfis: Coordenador clínico, Profissional da clínica"), e a
  tela 25 mostra o detalhe como foi gravado; os registros de antes de 26/10
  ficam com o nome interno, porque a trilha é imutável. `NOME_DO_PERFIL` mora
  em `compartilhado/src/dominio/perfis.ts`. Os dados profissionais da tela 21
  são registrados no `Profissional`. Salvar os perfis ou os dados
  profissionais sem mudar nada não escreve nem registra, como nas edições da
  clínica
- **Item 14 — o botão de olho nos campos de senha.** Um componente só,
  `CampoSenha` (`src/ui/CampoSenha.tsx`), na entrada, no convite e nos dois
  campos do definir senha: `<button type="button">` com "Mostrar senha" e
  `aria-pressed`, alvo de 44 px, ícone em SVG com `currentColor`. O olho aberto
  mostra; o cortado esconde. Ao enviar o formulário, a senha volta a ficar
  escondida já no evento de envio (`src/ui/olhoDaSenha.ts`). O campo mantém o
  rótulo, o `aria-describedby` e o `autocomplete` de antes. Nada mudou no
  servidor
- **Item 15 — atividades de casa no servidor** (decisões do Cowork de 28/10).
  As telas 9 e 16, o bloco "Atividades desta semana" da tela 15 e a ação
  "Atividades" da ficha falam com a API (`servidor/src/atividades/`). Prescrever
  e encerrar são da equipe do paciente e da coordenação; ver e registrar como
  foi, de qualquer responsável vinculado, legal ou não; professor e
  administrador nunca. O objetivo tem de ser do plano vigente. A validação é
  `validarNovaAtividadeCasa`, do compartilhado, no front, no mock e no
  servidor; o vídeo, só `https://`, e a tela 16 o mostra no link "Ver o vídeo",
  em nova aba. Um registro por atividade por dia, no dia civil de Manaus: índice
  único da migração `execucao_uma_por_dia`, e o segundo ouve *"Hoje já foi
  registrado por {nome}."*; a conferência de que a atividade está ativa e a
  gravação vão na mesma transação. Encerrada, sai da lista da família com
  qualquer filtro, e a tela 16 diz *"Esta atividade foi encerrada pela
  equipe."*, com o histórico. A trilha registra as leituras, a prescrição, o
  registro da família e o encerramento; o mock, como antes, não registra a
  família (achado 2). Testes em `servidor/test/atividades.test.ts`, quebras no
  `docs/06`
- **Item 15b — as respostas do Cowork ao item 15** (28/10). A atividade traz
  `paraQue`, a redação acessível do objetivo, preenchida pelo mapeador em toda
  rota, no servidor e no mock; a redação técnica nunca vai na resposta, e o
  diagrama não muda, porque é campo derivado. A execução traz
  `responsavelNome`, lido do usuário a cada leitura, e não copiado nela. A
  tela 16 mostra "Para que serve" logo abaixo do título, no cartão que é o mesmo
  da prévia da tela 9. Com registro de hoje, no dia de Manaus, o "Como foi
  hoje?" dá lugar a *"Você já registrou hoje. Amanhã dá para registrar de
  novo."* ou a *"Hoje já foi registrado por {nome}. Amanhã dá para registrar de
  novo."* (`src/app/familia/registroDeHoje.ts`); quem decide continua sendo o
  índice único. No histórico, a tela 16 só dá o nome quando foi outro
  responsável, e a tela 9 sempre. A migração `atividade_limites` põe no banco os
  limites de `LIMITES_ATIVIDADE_CASA`: frequência de 1 a 7, de 1 a 10 passos (no
  lugar do "pelo menos um"), vídeo nulo ou começando com `https://` e com até 500
  caracteres, título de 1 a 120, descrição e dicas até 1.000 e a observação da
  família até 500; os 300 de cada passo ficam só no domínio. Ela também tira o
  índice só de `atividadeId`, que o único já cobre. O domínio passou a recusar
  `HTTPS://` em maiúsculas, como o CHECK. Testes em
  `servidor/test/atividades.test.ts` e, por INSERT em SQL, em
  `servidor/test/checks.test.ts`; quebras no `docs/06`
- **Item 16 — a evolução por objetivo (tela 8) no ar.** A tela lê o plano,
  para o seletor, e `GET /api/objetivos/:id/evolucao` (`planos.obterEvolucao`),
  inteira, sem paginação. A resposta é montada por `montarEvolucao`
  (`compartilhado/src/dominio/evolucao.ts`), a mesma no mock e no servidor: na
  clínica, uma entrada por sessão encerrada em que o objetivo foi trabalhado, em
  ordem de número; em casa, as execuções das atividades do objetivo, ativas e
  encerradas; na escola, as ocorrências de origem escola do paciente; e
  `atingiuCriterio`. Só datas e medidas: nem a observação da família, nem o
  relato da escola, nem a evolução da sessão. Só a equipe do paciente e a
  coordenação; uma linha `LEITURA_AUTORIZADA` por abertura, com o objetivo e o
  paciente. Na `suficienciaComparacao`, a semana conta no calendário de Manaus.
  O domínio só se confirma no plano vigente (*"O domínio se confirma no plano
  vigente."*), e a gravação é condicional: de duas confirmações ao mesmo tempo,
  uma grava e uma vai para a trilha. Fora do plano vigente, a tela mostra o
  critério sem o botão (`src/app/clinica/blocoDoDominio.ts`). O botão
  "Ver evolução por objetivo" da ficha voltou; o relatório (tela 10) continua
  só no desenvolvimento. Testes em `servidor/test/evolucao.test.ts`, quebras no
  `docs/06`
- **Item 17 — o registro de auditoria (tela 13) no ar.** Só a coordenação:
  `GET /api/auditoria`, `/api/auditoria/exportacao` e `/api/auditoria/pessoas`
  (`servidor/src/auditoria/controlador-auditoria.ts`); nenhuma rota de editar
  nem de excluir. O filtro é `validarFiltroAuditoria`
  (`compartilhado/src/dominio/auditoria.ts`), a mesma na tela e no servidor:
  `desde` e `ate` em dias de Manaus, de `inicioDoDia` a `fimDaValidade`,
  identificadores UUID, ação e entidade de listas fechadas
  (`ENTIDADES_AUDITADAS`; um teste do servidor confere que toda entidade
  declarada nas rotas está nela). A página é contada e cortada no banco, 20 por
  página, do mais recente. A projeção é campo a campo, e o `ipOrigem` fica no
  banco. A lista de pessoas do filtro vem de toda a trilha, com o nome mais
  recente. Cada consulta e cada exportação deixam uma linha
  `LEITURA_AUTORIZADA` em `RegistroAuditoria`, com o filtro descrito e o
  paciente quando o filtro tem um; o mock continua sem registrar a consulta,
  porque os testes leem a trilha por ela. O CSV (`csvDaAuditoria`, com o BOM e
  a proteção contra fórmula) leva o recorte inteiro, até 10.000 linhas, e se
  chama `auditoria-AAAA-MM-DD.csv`, no dia de Manaus. Testes em
  `servidor/test/auditoria.test.ts`, quebras no `docs/06`
- **Item 17b — a tela 13 por extenso.** A entidade aparece com nome de gente
  (`NOME_DA_ENTIDADE`) no filtro, na tabela e no CSV; o endereço e a API ficam
  com o nome técnico. O filtro "Paciente" é uma busca pelo nome, a partir de
  duas letras e com até 20 sugestões (`src/app/coordenacao/BuscaDePaciente.tsx`),
  e o nome do escolhido vem da leitura da ficha. O CSV abre com "Data e hora
  (Manaus)" e fecha com "Instante (UTC)". A migração `auditoria_ordem` dá à
  trilha o índice `(ocorridoEm DESC, id DESC)`
- **Item 18 — o relatório de evolução (telas 10 e 10b) no ar.** Só a equipe
  do paciente e a coordenação: `POST /api/pacientes/:id/relatorios/previa`,
  `POST /api/pacientes/:id/relatorios`, `GET /api/pacientes/:id/relatorios` e
  `GET /api/relatorios/:id` (`servidor/src/relatorios/`); nenhuma rota de editar
  nem de excluir, e o *trigger* recusa UPDATE e DELETE. O pedido é
  `validarPedidoRelatorio` e o conteúdo, `montarConteudoRelatorio`
  (`compartilhado/src/dominio/relatorio.ts`), os mesmos no mock, no servidor e
  na semente: só os objetivos do plano vigente (*"Para emitir, o paciente
  precisa de um plano vigente."*); a sessão conta no dia de Manaus em que
  começou; o fim do período não vem antes do início nem passa de hoje; a
  família lê a redação acessível e números em palavras, e a equipe, a técnica e
  o percentual. As considerações são obrigatórias ao emitir, até 4.000
  caracteres, e nunca geradas. Sem registro no conselho, não se emite. O
  `conteudoEmitido` é o `jsonCanonico` do conteúdo, gravado como texto, e o
  `hashConteudo`, o sha256 desse texto; `obter` devolve o que foi gravado, e a
  tela 10b confere o resumo no navegador. A prévia, a emissão, a lista e a
  abertura deixam uma linha cada, com o paciente; o mock não registra a
  prévia. Na impressão, o cabeçalho da folha (paciente, período e
  destinatário) sumia com a barra do topo; corrigido em `src/index.css`. Testes
  em `servidor/test/relatorios.test.ts`, quebras no `docs/06`
- **Item 19 — os indicadores da coordenação (tela 11) no ar.** Só a
  coordenação: `GET /api/indicadores/resumo`, `/alertas/:motivo`,
  `/sessoes-por-profissional` e `/ponte-escola` (`servidor/src/indicadores/`).
  O recorte é `compartilhado/src/dominio/indicadores.ts`, o mesmo no mock e no
  servidor: a janela móvel conta dias civis de Manaus, hoje incluído, e o
  rótulo traz as duas pontas (*"nos últimos 7 dias (15 a 21/09)"*); a mediana
  é nula com menos de três medidas; os limiares continuam os de
  `LIMIARES_ATENCAO`. Plano sem revisão e objetivo parado, só no plano
  vigente; revisão prevista, só do plano vigente de paciente ativo; paciente
  sem sessão, pela última encerrada; a escola conta com vínculo ATIVO e
  consentimento vigente; a ponte corre do registro da ocorrência escolar. Os
  números são contados no banco; os alertas, calculados sobre os pacientes
  ativos e paginados depois (limite de escala no `docs/06`). Só os alertas
  deixam linha `LEITURA_AUTORIZADA`, sem paciente e com o motivo no detalhe; a
  leitura de cada paciente fica no destino. Sessões por profissional mostra
  quem atende, e não a coordenação nem a administração sem sessão. A
  coordenação entra pela tela 11, que mostra o estado vazio enquanto não há
  sessão. Testes em `servidor/test/indicadores.test.ts`, quebras no `docs/06`
- **Item 19b — a agenda com agendamento (telas 3, 5 e 7) e o link da tela
  12.** Agendar é de quem vai conduzir, para si, com o alcance de hoje
  (`POST /api/pacientes/:id/agendamentos`); a validação é
  `validarAgendamento` (`compartilhado/src/dominio/agenda.ts`), a mesma no
  front, no mock e no servidor: nada no passado, até 90 dias à frente em dias
  de Manaus, local obrigatório até 100 caracteres, com "Clínica" no campo, e o
  horário no minuto. O banco recusa, com dois índices únicos parciais sobre as
  sessões em `AGENDADA` (migração `agendamento`), o mesmo profissional no
  mesmo horário e o mesmo paciente com o mesmo profissional no mesmo dia de
  Manaus, inclusive em corrida; a recusa sai como `CONFLITO`, no campo.
  Cancelar (`POST /api/sessoes/:id/cancelamento`) é só da agendada, só por
  quem vai conduzir, com `ALTERACAO` e o `valorAnterior` da situação;
  remarcar é cancelar e agendar de novo. O agendamento só se inicia no dia
  dele (*"Este agendamento é para {data}."*); o cancelado ouve *"Este
  agendamento foi cancelado."*; sem o id, o início usa o agendamento de hoje
  de quem pede. **O número da sessão nasce no início**: nulo na agendada e na
  cancelada (CHECK `sessao_numero_so_iniciada`), o seguinte ao maior do
  paciente, com o paciente travado (`FOR NO KEY UPDATE`) e o índice único
  `(pacienteId, numero)` como garantia — o cancelado não gasta número, e dois
  inícios ao mesmo tempo não o repetem. Iniciar a agendada ou retomar a
  pausada entra na trilha como `ALTERACAO`, com a situação anterior; a pausada
  se retoma com o id dela, e não vira outra sessão. A agenda
  (`GET /api/agenda`) traz só as sessões de quem pede, no dia de Manaus, pelo
  horário, com uma linha *"Agenda de {dia}: N."*; as próximas do paciente
  (`GET /api/pacientes/:id/proximas-sessoes`), de hoje em diante, de qualquer
  profissional. A tela 3 voltou à versão publicada com o dia anterior e o
  próximo; a contagem a sincronizar continua só no desenvolvimento. Agendar e
  cancelar não contam em indicador, evolução, relatório nem "paciente sem
  sessão", e `temDados` passou a pedir uma sessão iniciada. O link da tela 12
  para a auditoria voltou. O PostgreSQL embutido roda em UTC, como o CI e o
  Neon: o adaptador pg do Prisma manda o instante sem o fuso, e o índice do
  dia de Manaus depende disso. Testes em `servidor/test/agenda.test.ts`,
  quebras no `docs/06`
- **Item 19c — o fuso do banco garantido e o resumo da agenda.** O
  adaptador pg do Prisma manda o instante em UTC sem o deslocamento, e o
  PostgreSQL o lê no fuso da sessão. A migração `fuso_do_banco` grava no
  próprio banco `timezone = UTC` (`ALTER DATABASE`), e toda sessão nova nasce
  em UTC, pela conexão direta ou pelo pooler; ela confere antes que quem a
  aplica é o dono do banco, e recusa quem não é, sem mudar nada.
  `GET /api/saude` responde 503 se o deslocamento da sessão não for zero, sem
  dizer qual é o fuso, e `conferir-papel` mostra o fuso da sessão do
  `sinctea_app`. Provado em `servidor/test/fuso.test.ts`, num banco que nasce
  em America/Manaus e é migrado por um dono que não é superusuário. Na tela 3,
  o resumo do topo não conta a cancelada (`resumoDaAgenda`), que continua na
  lista, riscada e com a etiqueta; o dia vem inteiro numa chamada, até 100
  sessões, e a tela o pagina. Quebras no `docs/06`
- **Item 20 — texto corrido justificado e as telas 15, 16 e 18.** Uma classe
  só, `.texto-corrido` (`src/index.css`): justificado, com hifenização pelo
  `lang="pt-BR"` da página e no máximo 65 caracteres por linha. Vale para o
  texto que se lê — redações do objetivo, a atividade de casa, o cartão de
  estratégias, a evolução da sessão, as considerações do relatório, as
  observações e o texto do aviso —; título, rótulo, botão, link com cara de
  botão e campo dentro dele voltam ao alinhamento de sempre e não partem
  palavra. Na tela 15, o objetivo sai do negrito. A tela 16 ocupa a largura,
  com a atividade à esquerda e o registro e o histórico à direita a partir de
  lg, e o `estreito` do `<Tela>` saiu, sem uso. Na tela 18, h2 para cada
  estratégia e h3 para "Para que serve" e os três blocos, em três colunas da
  mesma altura a partir de lg, e com o alerta embaixo entre md e lg; uma linha
  separa as estratégias, e no celular o botão ocupa a largura. Nada mudou no
  servidor nem nos contratos
- **Item 21 — dois textos a menos.** Na tela 14, o registro no conselho perdeu a
  dica, e os quatro campos da conta da equipe ficam numa linha a partir de lg;
  sem registro, quem recusa a emissão continua sendo a tela 10. O aviso do
  ambiente saiu do rodapé do app e, com ele, da folha impressa do relatório
  (tela 10b), em 29/10/2026, por decisão do Lucas; o `AvisoAmbiente` foi
  removido, e `src/publicacao.test.ts` confere que o texto não está no pacote
- **Item 22 — o registro de sessão sem conexão: PWA e fila no aparelho.** Os
  toques do "Como foi esta tentativa?" (tela 7) passam todos pela fila de
  `src/fila/`, com ou sem conexão: o toque ganha no aparelho um UUID v7 e o
  instante, é gravado no IndexedDB — só `id`, `usuarioId`, `sessaoId`,
  `objetivoId`, `resultado` e `ocorridoEm` — e só sai da fila quando o servidor
  confirma. Um por vez, em ordem, por conta (Web Locks entre abas); a falha de
  rede deixa o toque, a recusa definitiva o tira e aparece nas telas 3 e 7
  (*"N toques não foram aceitos: {motivo}"*). O servidor aceita o id e o
  instante do aparelho e é idempotente: o mesmo id com o mesmo conteúdo devolve
  o gravado, sem segunda criação na trilha; com outro, `CONFLITO`; o instante
  não passa de agora nem fica antes do início, com 5 minutos de tolerância; a
  ordem é a de chegada, com a sessão travada. A tela 7 conta e mede com os
  toques guardados marcados; iniciar, pausar, encerrar e a ocorrência ABC
  precisam de conexão e da fila vazia; "Sair" com fila confirma. A tela 3 conta
  a fila da conta na versão publicada, e `listarPendentesDeSincronizacao` saiu
  do contrato: o pendente só existe no aparelho. O `sw.js` é gerado no build
  (`pwa/trabalhador.ts`) com a lista exata dos arquivos do app e nunca guarda
  resposta da API; a versão nova espera o "Atualizar"; o servidor entrega o
  `sw.js`, o manifesto e a página com `no-cache`. A fonte saiu do Google Fonts
  para o pacote (`@fontsource/atkinson-hyperlegible`). O ícone é provisório, o
  "S" de SINCTEA (`scripts/gerar-icones.py`): o logotipo ainda não existe.
  Testes em `servidor/test/toques.test.ts` e `src/fila/fila.test.ts`, quebras
  no `docs/06`
- **Item 23 — envio de e-mail pelo Resend: "Esqueci minha senha" e os links
  por e-mail.** O módulo `servidor/src/email/` tem um transporte só, `POST` na
  API do Resend por fetch, sem SDK, com 10 s de tempo limite. Sem
  `RESEND_API_KEY`, fora de produção, a mensagem fica na memória e nunca sai;
  em produção, o servidor sobe, avisa no log que o envio está desligado, e a
  tela mostra o link para copiar, como antes. O link sai de `URL_PUBLICA`,
  nunca do Host do pedido. O e-mail leva só o nome da pessoa, para que serve, o
  link, a validade e o *"Se você não esperava este e-mail, ignore."*: nenhum
  dado de paciente, e o nome do sistema só na sigla. A chave fica numa closure
  do transporte, fora de log, erro e resposta; tempo esgotado, 4xx e 5xx viram
  `FALHOU`, vão para a trilha, e a tela oferece o link. `POST
  /api/auth/nova-senha` responde sempre 202 sem corpo, e o pedido só é
  examinado depois que a resposta saiu. Só a conta ativa que já definiu a senha
  recebe o link de recuperação — finalidade `RECUPERACAO`, migração
  `recuperacao_de_senha` —: 1 hora, uso único, invalida os links anteriores,
  derruba as sessões, sem o aviso da clínica, e depois de usado manda a
  confirmação, como o link de nova senha que a clínica gera. Os limites são
  contados na trilha (`RecuperacaoDeSenha`), e não em memória: 3 pedidos por
  conta e 10 por origem por hora, e 50 links por dia na clínica; o pedido de
  e-mail sem conta fica na trilha sem o e-mail. Os links de primeiro acesso e
  de nova senha das telas 5 e 14 também vão por e-mail, e a tela diz para onde
  (`textoDoEnvio`, em `compartilhado/src/dominio/recuperacao.ts`). Tela 1: o
  "Esqueci minha senha" abre o campo, e a resposta é uma só; tela 23: "Definir
  nova senha" e *"Este link não vale mais. Peça outro em Esqueci minha
  senha."*. O convite escolar continua sem e-mail. Testes em
  `servidor/test/recuperacao.test.ts`, `envio.test.ts` e `email.test.ts`,
  quebras no `docs/06`
- **Item 24 — a Trilha de Autonomia mínima** (objetivo 5.6 do pré-projeto;
  decisão do Lucas em 26/11/2026). A versão mínima do `docs/08`: nenhuma
  autoria nova, só projeções do que a equipe já escreveu no plano vigente, e a
  regra 4 inteira — nada gerado, resumido nem reescrito; o texto sai byte a
  byte. Um tipo só, `TrilhaAutonomia`, montado por `montarTrilha`
  (`compartilhado/src/dominio/trilha.ts`), o mesmo no mock e no servidor:
  *"Habilidades que {nome} já domina"* — os objetivos `DOMINADO` com
  `dominadoEm`, na redação acessível, com *"desde {mês de ano}"* no calendário
  de Manaus, do mais recente para o mais antigo — e *"Como apoiar {nome}"* —
  os cartões de estratégia dos objetivos do plano vigente, como foram escritos.
  Sem domínio, redação técnica, percentual, nível de suporte, diagnóstico,
  sessão, ocorrência nem evolução. `GET /api/pacientes/:id/trilha`, da equipe
  do paciente e da coordenação, e `GET /api/familia/filhos/:id/trilha`, de
  qualquer responsável vinculado, legal ou não, com a mesma resposta
  (`servidor/src/trilha/`); a escola, a administração e quem não tem vínculo
  ouvem `ACESSO_NEGADO`, na trilha com o paciente, e cada leitura deixa uma
  `LEITURA_AUTORIZADA` com o paciente, na entidade `TrilhaAutonomia`. Sem
  migração. A tela 26, um componente só nas duas áreas
  (`src/app/TrilhaDeAutonomia.tsx` e `src/componentes/FolhaTrilha.tsx`): o
  botão "Trilha de autonomia" na ficha (tela 5) e o link no painel da família
  (tela 15), para o filho escolhido; "Imprimir" leva só a folha — nome,
  *"Emitida em {data}"*, o subtítulo fixo e as duas partes —, como a do
  relatório (tela 10b). É o UC23, *Consultar a trilha de autonomia*. Testes em
  `servidor/test/trilha.test.ts`, quebras no `docs/06`
- **Item 25 — a verificação automática** (as metas de validação do `docs/08`;
  números no `docs/06`, seção 8). **Acessibilidade:** o axe (WCAG 2.2 AA:
  `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`) com o Playwright, em
  todas as rotas de cada perfil, com o menu aberto, em 1280 e 375 px, com e sem
  alto contraste e texto maior — 180 varreduras, nenhuma violação; o CI reprova
  com crítica ou séria. O pacote de produção, servido pelo Nest de produção, num
  banco descartável do job com a semente fictícia (`verificacao/servidor.mjs`),
  com a senha sorteada a cada execução: a semente nunca toca o Neon. Teclado: o
  "Pular para o conteúdo" é o primeiro foco, o menu prende e devolve o foco, e
  entrar, registrar um toque e autorizar a escola vão até o fim só com teclado.
  Corrigido: com o HashRouter, o `href="#conteudo"` trocava a rota e o foco caía
  no corpo da página (`src/ui/PularParaOConteudo.tsx`). **Cobertura:** v8, com o
  remapeamento pela árvore do código, cada pacote pelos próprios testes, numa
  execução por pacote (`verificacao/cobertura.mjs`; a soma numa execução só
  perdia cobertura, corrigido no item 26), e o CI reprova abaixo de 60% de linhas
  ou de ramos no domínio do compartilhado e em `acesso`, `familia`, `escola`,
  `auditoria` e `autenticacao` do servidor; o menor recorte crítico é a escola,
  com 71,2% dos ramos. **OpenAPI:** `docs/api/openapi.json`, gerado do código
  (`npm run openapi -w @sinctea/servidor`), com os perfis e a auditoria de cada
  operação, sem exemplo; `servidor/test/openapi.test.ts` reprova o arquivo
  desatualizado. O Swagger (`/api/docs`) só fora de produção e de teste, e o
  `@nestjs/swagger` é dependência de desenvolvimento: a imagem nem o tem.
  **Desempenho:** o Lighthouse na tela de entrada, em 3G simulado, só relatório:
  FCP 1.805 ms e LCP 1.805 ms no CI. **Offline:** 20 sessões, 202 toques, com a
  rede caindo e voltando ao acaso (semente fixa) e duas abas da mesma conta —
  cada toque no servidor uma vez, na ordem, e a fila vazia
  (`verificacao/offline/`). Os testes que atravessam os pacotes moram em
  `verificacao/`, fora deles: o teste de arquitetura proíbe um importar o outro
- **Item 27 — alcance por profissional** (a avaliação de uma psicóloga: ver o
  prontuário de paciente de qualquer profissional é antiético). A última
  funcionalidade antes do congelamento. A autoridade é da equipe, e não do
  perfil: a coordenação alcança dado clínico só dos pacientes de cuja equipe faz
  parte, como o profissional da clínica (`servidor/src/clinica/alcance.ts`).
  **A matriz de alcance** (`servidor/test/alcance.test.ts`) pede todas as rotas
  dos controladores — 87, sem as 10 de autenticação, e as que entrarem — com
  quem está fora da equipe: nenhuma resposta traz nada do paciente, e toda
  recusa fica na trilha. Ela achou um vazamento: a agenda listava as sessões de
  quem pede sem olhar a equipe, e quem saiu dela com um agendamento via o
  paciente; corrigido. Continuam sem motivo, porque são a função da coordenação
  e não abrem prontuário: a lista da tela 4 (com `daMinhaEquipe` e a marca
  *"Fora da sua equipe"*), os números e alertas da tela 11, ler e decidir só o
  plano em `AGUARDANDO_VALIDACAO` (tela 12) e a trilha (tela 13). Fora da
  equipe, a leitura responde 403 com o motivo `SUPERVISAO_NECESSARIA`, e a tela
  pede o *"Motivo do acesso de supervisão"*, de 10 a 500 caracteres
  (`src/app/clinica/AlcanceDoPaciente.tsx`). **A concessão é a própria linha da
  trilha** (`POST /api/pacientes/:id/supervisao`, só da coordenação:
  `CONCESSAO_ACESSO`, entidade `Supervisao`, com o paciente, quem pediu e o
  motivo no detalhe), imutável pelo gatilho, sem migração; vale 8 horas, só
  para ler, e cada leitura diz "(supervisão)" na trilha. As telas clínicas
  trazem a faixa *"Acesso de supervisão até {hora}: {motivo}"* e escondem o que
  escreveriam; o servidor recusa de todo jeito. Na ficha, a equipe vê
  *"Acessos de supervisão nos últimos 30 dias"*. **A equipe do paciente** é
  gerida pela coordenação (`GET`, `POST` e `DELETE /api/pacientes/:id/equipe`;
  a ação "Equipe" da tela 4, num diálogo, e o bloco da tela 5), sem supervisão e
  sem nada clínico: inclui profissional da clínica ativo, nunca a si mesma; o
  responsável pelo caso nunca sai; quem sai perde o acesso no pedido seguinte, e
  os agendamentos dele com o paciente são cancelados junto; `ALTERACAO` com a
  lista anterior, na entidade `EquipePaciente`. **A conta com mais de um
  perfil entra no de menor alcance** (`perfilDeEntrada`, em
  `compartilhado/src/dominio/perfis.ts`); antes, entrava o primeiro perfil
  gravado. A tela 21 diz que a troca é lá. O texto da tela 14 ao marcar a
  coordenação saiu em 07/12/2026, com os outros textos de apoio dela, por
  decisão do Lucas. O nome do paciente no filtro da tela 13 vem da lista, pelo id, e não da
  ficha. Onde os itens anteriores dizem "a equipe do paciente e a coordenação",
  vale desde o item 27: a coordenação da equipe, ou a de fora com a supervisão,
  só para ler. Nenhuma das 22 classes mudou. Testes em `servidor/test/alcance.test.ts`,
  `supervisao.test.ts` e `equipe.test.ts`, quebras no `docs/06`, seção 9
- `npm run criar-administrador -w @sinctea/servidor -- .env.producao --nome
  "Nome Completo" --email voce@exemplo.com` cria o primeiro administrador:
  nome e e-mail vêm da linha de comando, e só a senha é pedida, escondida e duas
  vezes. Da leitura do teclado, só caractere imprimível entra; o `\n` que o
  Windows manda depois do `\r` é pulado (`servidor/src/comandos/terminal.ts`).
  O build fica no script `pre`: com `npm run build && node`, o npm escapava os
  argumentos para dois passes do `cmd.exe`, e o nome com espaço chegava com `^`.
  Recusa se já houver administrador
- Depois do ensaio, o banco volta a ficar vazio:
  `npm run zerar-banco -w @sinctea/servidor -- .env.dono`, com a URL direta do
  dono num arquivo fora do git, apaga o esquema, aplica as migrações sem semente
  e devolve ao `sinctea_app` os privilégios do modelo, sem recriar o papel. Pede
  que se digite o nome do banco. `npm run conferir-papel -w @sinctea/servidor --
  .env.producao` é a conferência do B3, só leitura, como o `sinctea_app`. Os dois
  estão provados em `servidor/test/zerar.test.ts`; o zerar ainda não rodou no Neon

**Próximo, pela seção 0 do `docs/07`**

Até 19/10, nesta ordem, um commit por item, enviado à main — o CI testa, migra e
o Render publica. Cada item leva o módulo do servidor (*guards*, mapeador para os
tipos do compartilhado, auditoria pelo interceptador), o cliente em
`src/servicos/api`, a tela ligada e os testes de integração das regras que toca:
1. ~~Autenticação de verdade (D5): entrar, sair, sessão atual e primeiro acesso
   por link; os *guards* (D7), o interceptador de auditoria e o comando do
   primeiro administrador~~ — feito em 16/10
2. ~~Usuários e profissionais; meus dados profissionais~~ — feito em 16/10
3. ~~Pacientes, com o cadastro do responsável; plano, do "Criar plano" ao cartão
   de estratégias; sessão~~ — feito em 16/10
4. ~~Família, escolas (com cadastro pelo responsável), consentimento, convite e
   a área da escola~~ — feito em 16/10
5. ~~O front publicado só com a API: o mock fora do pacote, as telas fora do
   caminho principal fora da navegação e das rotas, e sem `entrarDemonstracao`,
   avisos de demonstração nem `/dev/estados`~~ — feito em 16/10
6. ~~Avisos da escola na clínica, eventos comportamentais na ficha e a
   leitura clínica, para fechar o ciclo clínica–escola~~ — feito em 17/10

Não se corta, nem com pressa: as regras 1, 2, 3, 5 e 6 provadas por teste contra
a API no caminho principal, o *trigger* da auditoria, o papel que não é dono e o
argon2id.

**Até a banca, em 14/12/2026** (revisto em 29/11/2026)

- **O código congela em 07/12/2026.** Depois disso, só correção de defeito, com
  teste que o prove.
- **Antes da banca, a Etapa 13** — que deixa de ser "16/11 a 23/11": a avaliação
  com usuários (SUS e testes de tarefa), o artigo, os slides, o vídeo de
  contingência e o ensaio.
- **Depois do ensaio, o zerar-banco**, quando o Lucas pedir.

O envio de e-mail, com a recuperação de senha sem passar pela clínica, saiu das
pendências em 25/11/2026 (item 23).

**Decisão de 29/11/2026: o mock fica.** A remoção completa de `servicos/mock`
saiu das pendências e virou decisão. O mock fica fora do pacote publicado — o
plugin `semMockNoPacote` o troca por um módulo vazio, e `src/publicacao.test.ts`
confere — e continua sustentando os testes das regras
(`src/servicos/mock/regrasInviolaveis.test.ts`) e o desenvolvimento sem
`VITE_API_URL`. Removê-lo é trabalho futuro.

As duas decisões que aguardavam a orientadora foram tomadas pelo Lucas em
26/11/2026: a data final passa a ser a banca, em 14/12/2026, e a Trilha de
Autonomia entra na versão mínima do `docs/08` (item 24).

As entregas de documentação do pré-projeto — matriz de rastreabilidade, BPMN, C4
e estados do Objetivo — não vivem neste repositório; o estado de cada uma está no
`docs/08`.

**Afirmações que o código ainda não sustenta**

Enquanto não se resolverem, não devem ser afirmadas na defesa:

1. **Quem responde legalmente não se corrige.** Na edição do responsável
   (item 8), o `responsavelLegal` do vínculo não se edita: a resposta dada no
   cadastro fica como está, e não há, no sistema, como corrigi-la. Limite
   declarado em 18/10.

A meta 8.5 da ODS 8 saiu desta lista em 26/11/2026 (item 24), com o limite
exato: a trilha de autonomia é uma projeção mínima do que a equipe já escreveu —
as habilidades dominadas do plano vigente, na redação acessível, e os cartões de
estratégia —, sem entidade de registro funcional. O sistema não registra
experiência de trabalho, e nenhuma das 22 classes mudou.

O sistema sem rede saiu desta lista em 21/11/2026 (item 22), com o limite
exato: só os toques do "Como foi esta tentativa?" funcionam sem conexão, e só
com a tela da sessão já aberta; iniciar, pausar, encerrar e a ocorrência ABC
precisam de conexão; reabrir o app sem conexão abre pelo *service worker*, mas
não registra — a sessão não tem cópia no aparelho, de propósito, e a tela diz
que os toques guardados sobem quando a conexão voltar.

O professor sem recuperação de senha saiu desta lista em 25/10/2026: a
administração gera o link para nova senha dele, com motivo (item 13), como a
coordenação gera o do responsável (item 8). Desde o item 23, o link também vai
por e-mail, e o professor pode pedir o dele em "Esqueci minha senha".

O endereço do Render saiu desta lista em 17/10/2026: o B6 conferiu no ar `/`,
`/api/saude` com a última migração e o 404 em JSON (tag `etapa-9`). O
Auto-Deploy do Render está em *After CI Checks Pass*, conferido no painel em 18/10.

O cartão de estratégias saiu desta lista em 16/10/2026: o terapeuta o escreve
na tela 6, com conteúdo, e não existe mais cartão em branco.

O hash do termo de consentimento saiu desta lista em 04/10/2026: `hashTermo`
passou a ser `sha256:<versão>:<hex>` calculado sobre os campos que compõem o
termo, e a família reabre o texto da versão registrada pela própria tela 17.

**Revisões do modelo**
- 20/09/2026 — `Perfil` deixou de ser classe e virou enumeração · `VinculoFamiliar`
  e `ConviteEscolar` criados · `atuacao` desceu de `ProfessorAEE` para
  `VinculoEscolar` · a família nomeia a escola no `Consentimento`; o professor
  declara turma, turno e atuação ao aceitar o convite
- 21/09/2026 — `Objetivo` ganhou `dominadoEm`; `OcorrenciaComportamental` trocou
  `preliminar` por `leituraClinicaEm`. As duas datas existem para o painel da
  coordenação poder contar quando cada transição aconteceu
- 26/09/2026 — `RelatorioEvolucao` criada, a 22ª classe. Relatório emitido é
  documento clínico: guarda o conteúdo como saiu e o hash dele, porque gerar de
  novo a partir dos dados de hoje produziria outro documento
- 11/10/2026 — `RegistroAuditoria` ganhou `valorAnterior : String`. Guarda o JSON
  canônico **apenas dos campos que mudaram**, na versão anterior — nunca o
  registro inteiro, por minimização. Hoje o preenchem a correção de ocorrência
  escolar, a edição de objetivo e das datas do plano, a do responsável e,
  desde o item 13b, a dos perfis e da situação da conta e a dos dados
  profissionais; nas demais ações é nulo
- 15/10/2026 — o diagrama alcançou o banco: `RegistroAuditoria` mostra
  `pacienteId : UUID [0..1]`, que é fotografia, sem chave estrangeira;
  `RelatorioEvolucao` ganhou `destinatario : Destinatario`, e `conteudoEmitido`
  passou de `Blob` a `String`, o JSON canônico que o hash resume
- 18/10/2026 — `Sessao` ganhou `evolucao : String [0..1]`: o registro
  documental da sessão (Resolução CFP 001/2009), escrito pelo profissional ao
  encerrar, nunca gerado. Preenchida se, e só se, a sessão está encerrada
- 16/11/2026 — `Sessao.numero` passou a `Integer [0..1]`: nasce no início da
  sessão; a agendada e a cancelada não têm número. `Sessao` ganhou
  `cancelar()` (item 19b)

**Termo de consentimento**

O texto do termo vive em `compartilhado/src/dominio/termo.ts`, versionado. **Versão antiga
nunca é removida:** um termo aceito há seis meses precisa poder ser
reapresentado com as palavras daquela época. O texto renderizado não é gravado —
ele se reproduz da versão mais os campos do `Consentimento`, e o resumo prova
que nenhum deles mudou. O diagrama de classes não muda por causa disso: a versão
viaja dentro do próprio `hashTermo`.

**Pendências conhecidas do modelo**
- Não existe entidade de registro funcional: a trilha de autonomia (item 24)
  é projeção do que já existe, e a meta 8.5 fica no limite declarado acima
- `usuario.email` é único com diferença de maiúsculas: `Ana@x` e `ana@x` seriam
  duas contas. Na Etapa 10, o login normaliza para minúsculas, e a unicidade
  passa a valer sobre `lower(email)`
- `percentualMinimo`: o domínio aceita de 1 a 100 (`validarNovoObjetivo`), mas o
  CHECK do banco aceita de 0 a 100. Alinhar numa migração
- `sessoesConsecutivas` e `ordem` não têm CHECK de no mínimo 1 (o `numero` ganhou
  o dele no item 19b, na sessão iniciada)
- O `sinctea_app` só precisa ler `_prisma_migrations`: revogar o INSERT, o
  UPDATE e o DELETE dele nessa tabela

## 8. Divisão de trabalho entre as duas sessões de IA

| | Onde | O quê |
|---|---|---|
| **Cowork** | Aplicativo desktop, na nuvem | Documentação, diagramas, textos, decisões de projeto |
| **Claude Code** | Terminal, nesta pasta | Implementação, testes, git |

Documento novo, diagrama novo ou decisão de arquitetura: vai para o Cowork. Código:
vem para cá. Se durante a implementação aparecer uma contradição na documentação,
**não a resolva por conta própria** — registre e leve ao Cowork.
