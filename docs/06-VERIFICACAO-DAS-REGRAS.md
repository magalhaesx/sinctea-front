# 06 · Verificação das seis regras invioláveis

Lido no código em 12/10/2026 — não na memória, nem nos outros documentos.
Atualizado no mesmo dia, com a correção do achado 1 e as novas redações das
regras 1 e 2 no CLAUDE.md. Revisto em 13/10/2026: a regra 6 voltou a exigir o
registro de toda leitura e escrita de dado do paciente (achado 2). Na Etapa 9,
tipos, contratos e domínio foram para `compartilhado/src/`, e os caminhos e
números de linha foram refeitos para essa versão. Em 14/10/2026 entrou a seção 7,
sobre o servidor.

---

## 1. Três maneiras de uma regra estar garantida

Elas não valem o mesmo, e o documento existe para não confundi-las.

1. **Provada por teste.** Existe asserção que falha se a regra for violada. É a
   mais forte: quem quebrar a regra amanhã descobre na mesma hora.
2. **Garantida por construção.** Não existe caminho de código que faça o
   contrário. Mais fraca: nada impede que alguém acrescente esse caminho amanhã,
   e nenhum teste vai acusar.
3. **Convenção de front-end.** Depende de o cliente se comportar. Só vira
   garantia quando o servidor existir e aplicar a mesma regra.

**Como "falha se for violada" foi conferido.** Para cada teste citado na
terceira coluna, a regra foi quebrada de propósito no código, a suíte inteira
rodou, e a quebra foi desfeita. O teste só aparece na tabela se
falhou. As quebras e o que cada uma derrubou estão na seção 4. Quando uma
quebra **não** derrubou teste nenhum, isso está na quarta coluna — é o caso
mais importante do documento.

---

## 2. A tabela

Toda regra é aplicada na camada de serviços (`src/servicos/mock`) ou no módulo
de domínio que ela chama (`compartilhado/src/dominio/regras.ts`). **Nenhuma das seis está
aplicada só na interface.** A única afirmação que existia só na interface — a de
que apenas o responsável legal autoriza a escola — passou a valer no serviço
(achado 1).

| Regra | Onde é aplicada (arquivo e função) | Teste que falha se for violada | O que esse teste não prova |
|---|---|---|---|
| **1 · Quem autoriza a escola é o Responsável legal; convite de uso único, 72 h; sem autocadastro** | `consentimentosMock.conceder` (`mock/familia.ts:248`): `exigirPerfil(['RESPONSAVEL'])`, `exigirPacienteDaFamilia` e `exigirResponsavelLegal` (`mock/acesso.ts:52`) antes de tudo. `reemitirConvite` (`:306`) exige o mesmo; `revogar` (`:330`) não exige, de propósito.<br>`convitesMock.aceitar` (`mock/familia.ts:390`): `situacaoConvite` antes de criar a conta; `usadoEm` gravado no aceite (`:430`).<br>`calcularExpiracaoConvite` e `VALIDADE_CONVITE_HORAS` (`compartilhado/src/dominio/regras.ts:285`, `:19`).<br>`usuariosMock.convidar` (`mock/gestao.ts:114`): só `PERFIS_DE_EQUIPE` (`:91`). | *professor nao concede consentimento* · *terapeuta tambem nao concede*<br>*responsavel concede e recebe convite de uso unico com 72 horas* · *expira 72 horas depois de criado*<br>*os quatro estados do convite*<br>*o administrador nao cria professor nem responsavel por esta tela*<br>*responsavel nao legal recebe ACESSO_NEGADO ao conceder, e a negativa fica na auditoria* · *responsavel legal do mesmo paciente concede normalmente* · *gerar convite novo tambem amplia o acesso, e tambem exige a autoridade legal* · *responsavel nao legal consegue revogar um consentimento vigente do mesmo paciente* | **"Não existe autocadastro" é construção, não teste.** Nenhuma operação além de `convites.aceitar` cria `ProfessorAEE`; uma operação nova que criasse não seria acusada.<br>Coordenador e administrador não são testados em `conceder`: ficam de fora pela mesma lista de perfis, por construção.<br>A tela 17 esconder o formulário de quem não é responsável legal é conveniência: quem garante é o serviço. |
| **2 · Nenhum dado atravessa sem consentimento vigente e escopo, verificados a cada leitura** | `exigirAcessoEscola` (`mock/escola.ts:50`), primeira linha de `obterCartao`, `registrarOcorrencia` e `corrigirOcorrencia`.<br>Regra pura: `verificarAcessoEscola` (`compartilhado/src/dominio/regras.ts:251`) sobre `situacaoConsentimento` (`:224`).<br>Roda dentro de `responder` (`mock/infra.ts:39`), depois da latência: o consentimento é relido na hora da resposta. | *verificarAcessoEscola (UC21)* — os cinco casos, um por motivo<br>*escopo so de cartao nao permite registrar ocorrencia*<br>*a leitura seguinte a revogacao ja e negada e auditada* · *revogacao feita durante a latencia de uma leitura ja vale para ela* | **A regra é aplicada por chamada, não por estrutura.** Uma operação nova da escola que esqueça `exigirAcessoEscola` não é acusada. Tirar a verificação de `obterCartao` só foi pego pelos testes da regra 5, não pelos da regra 2.<br>No serviço não há teste de `SEM_CONSENTIMENTO` (professor pedindo o cartão de aluno sem vínculo), nem de `EXPIRADO` ou `AGUARDANDO_INICIO`. Esses motivos estão provados só na função pura.<br>`listarAlunos` não passa pela verificação, de propósito. Ver achado 3. |
| **3 · A escola nunca acessa evolução, plano, diagnóstico, laudo ou histórico de sessões** | Tipo `CartaoEscola` (`compartilhado/src/tipos.ts:739`) e projeção campo a campo em `obterCartao` (`mock/escola.ts:136`).<br>Contrato `ServicoAreaEscola` (`compartilhado/src/contratos.ts:141`): quatro operações, nenhuma clínica.<br>Nos demais serviços, `alcancaClinicamente` (`mock/acesso.ts:11`) devolve `false` para `PROFESSOR`, e as listas de `exigirPerfil` não o incluem. | *o cartao nao carrega nenhum campo clinico*<br>*professor nao alcanca nenhum servico clinico, e a tentativa e auditada*<br>*a escola nunca alcanca o relatorio, e a tentativa fica auditada*<br>*so quem alcanca o paciente confirma dominio ou registra leitura* | **O teste do cartão é uma lista de proibidos** (oito termos). Um campo clínico novo com outro nome — `hipotese`, `cid` — passaria.<br>**O tipo protege menos do que parece:** o compilador recusa `nivelSuporte` escrito direto no objeto (TS2353), mas aceita o mesmo campo vindo por *spread*. Conferido com `tsc`.<br>Nos testes, o professor só chama três serviços clínicos, o relatório, `confirmarDominio`, `registrarLeituraClinica` e o painel da coordenação. Os outros ficam fechados por construção, pelos mesmos `exigirPacienteClinico` e `exigirPerfil`. |
| **4 · Duas redações; a acessível é escrita pelo terapeuta, nunca gerada** | `validarNovoObjetivo` (`compartilhado/src/dominio/regras.ts:138`) recusa a acessível vazia.<br>`planosMock.adicionarObjetivo` (`mock/clinica.ts:57`) grava `dados.descricaoAcessivel.trim()`. É a única escrita do campo no código.<br>Projeções: `familia.listarObjetivos` (`mock/familia.ts:142`), `obterCartao` (`paraQue`), relatório por destinatário. | *objetivo sem descricao acessivel e recusado* · *recusa descricao acessivel vazia explicando por que o campo existe*<br>*a descricao acessivel e gravada como foi escrita*<br>*a familia recebe so a redacao acessivel* | **Os dois testes da regra provam a metade positiva:** a redação acessível é obrigatória na entrada e gravada como chegou. **Nenhum prova a metade negativa, "nunca gerada automaticamente".**<br>Um botão na tela 6 que preenchesse o campo a partir da redação técnica passou pelos 173 testes. O serviço recebe uma *string* e não tem como saber quem a escreveu.<br>Hoje vale por construção (não existe gerador, e não existe operação que altere a acessível depois de gravada) e por revisão de código. Nada impede que um gerador entre depois. |
| **5 · A revogação produz efeito imediato, sem cache que sobreviva a ela** | `consentimentosMock.revogar` (`mock/familia.ts:330`) grava `revogadoEm` no próprio consentimento.<br>`situacaoConsentimento` (`compartilhado/src/dominio/regras.ts:224`) testa a revogação antes de tudo, sem carência.<br>`exigirAcessoEscola` relê o consentimento a cada chamada.<br>No cliente de API, `cache: 'no-store'` (`api/cliente.ts:41`). | *revogacao tem efeito imediato, sem carencia*<br>*a leitura seguinte a revogacao ja e negada e auditada*<br>*revogacao feita durante a latencia de uma leitura ja vale para ela* | **A ausência de cache é estrutural — não há camada de cache —, mas a verificação vai um pouco além do que parece.** O teste lê o cartão *antes* de revogar. Um cache dentro do serviço, da decisão ou do cartão, seria aquecido por essa leitura e serviria a seguinte. A quebra com um `Map` de permissões derrubou o teste.<br>**Não é verificado nada fora do serviço:** o `no-store` do cliente de API (stub, sem teste); o *service worker* do item 22, que só guarda os arquivos do app — nenhuma resposta da API, conferido no pacote por `src/publicacao.test.ts` —; e o que já está na tela. A revogação vale para a próxima leitura, e um cartão aberto continua aberto até o professor sair dele. |
| **6 · Toda leitura e escrita de dado do paciente é registrada, com a concessão e a negativa; registro imutável** | `auditar` (`mock/infra.ts:143`): `Object.freeze` em cada registro, acrescentado ao fim da trilha.<br>`negar` (`mock/infra.ts:170`) audita toda negativa de perfil ou alcance; `exigirAcessoEscola` audita a negativa por consentimento (`mock/escola.ts:67`).<br>Concessão em `conceder` e `aceitar`. Leitura autorizada em `obterCartao`, `listarAlunos`, `pacientes.obter`, `planos.obterPorPaciente`, `sessoes.listarPorPaciente`, `ocorrencias.listarPorPaciente`, `familia.listarObjetivos`, `relatorios.obter`, `indicadores.listarAlertas` e `auditoria.exportar`.<br>Contrato `ServicoAuditoria` (`compartilhado/src/contratos.ts:150`): só `listar` e `exportar`. Tipo `RegistroAuditoria` com campos `readonly` (`compartilhado/src/tipos.ts:781`). | *registros sao congelados*<br>*o contrato de auditoria so tem leitura*<br>*a concessao fica auditada com o nome da escola*<br>*le o cartao com consentimento vigente, e a leitura e auditada* · *a lista de alunos nao mostra quem nunca concedeu, e a consulta e auditada*<br>*a ficha de paciente de outro profissional e negada ao terapeuta*, e outras três que conferem a negativa na trilha | **Imutável, mas só o registro, não a trilha.** Os campos são `readonly`, o que o TypeScript verifica em tempo de compilação. **Em tempo de execução também há algo:** `Object.freeze` em cada registro, e um teste confere. Só que `banco.auditoria` é um *array* comum. Remover um registro — a quebra apagou a concessão ao revogar — passou pelos 173 testes. Imutabilidade de verdade é permissão de banco, tabela só de inserção, e isso é do servidor.<br>**O mock não cumpre a regra 6.** Parte das leituras e escritas de dado do paciente não deixa registro; a lista está no achado 2, com destino na Etapa 10. Das que deixam, só as duas leituras da escola, `obterCartao` e `listarAlunos`, têm teste que falha sem o registro: tirar a auditoria da leitura da ficha passou pelos 173. O teste dos três momentos só confere que cada tipo aparece ao menos uma vez.<br>Tentativa sem sessão (`NAO_AUTENTICADO`) não entra na trilha: não há quem registrar. |

### A mesma tabela, separada pelos três tipos de garantia

- **Provado por teste:** quem pode conceder — só o responsável legal — e quem
  pode encerrar — qualquer responsável vinculado —, as 72 horas, o uso único do
  convite, a administração não criar professor; o escopo e a revogação na
  leitura da escola; o cartão sem os oito termos proibidos e o professor negado
  nos serviços que os testes chamam; a redação acessível obrigatória e gravada
  como foi escrita; a leitura seguinte à revogação negada, mesmo com cache
  dentro do serviço; o registro congelado, o contrato da trilha só de leitura e
  a concessão, as duas leituras da escola e a negativa auditadas.
- **Garantido por construção:** não haver autocadastro de professor; não haver
  gerador nem edição da redação acessível; não haver camada de cache; a escola
  ter só as quatro operações do seu contrato; não haver operação que apague ou
  altere registro da trilha.
- **Convenção de front-end:** o `no-store` do cliente de API; nenhum botão gerar
  a redação acessível na tela 6; e, até o servidor existir, todas as linhas
  acima. É o que diz a seção 6.

---

## 3. Achados

A primeira leitura encontrou três. O primeiro foi corrigido no código; o
segundo é pendência, com destino na Etapa 10; o terceiro virou texto da regra 2.

### Achado 1 — a restrição ao responsável legal só existia na interface (resolvido)

A ficha do paciente (tela 5) marca cada responsável como "Responsável legal" ou
"Não responde legalmente", e o comentário do componente diz que só o primeiro
autoriza a escola (`src/app/clinica/Ficha.tsx:22`). O serviço não verificava
isso: Gustavo Ferrer, pai de Noah e com `responsavelLegal = false` nos dados de
demonstração, concedeu acesso à escola, e o consentimento nasceu `VIGENTE`.

**Correção.** A regra 1 passou a dizer "Responsável legal".
`exigirResponsavelLegal` (`mock/acesso.ts:52`) entrou em `conceder` e em
`reemitirConvite`, porque convite novo também amplia o acesso. A negativa entra
na trilha como qualquer outra. `revogar` ficou sem a exigência, de propósito:
ampliar o acesso exige a autoridade legal, e encerrar não pode ser dificultado.
Nas telas 15 e 17, quem não é responsável legal vê as autorizações e pode
encerrá-las, sem nenhuma oferta de autorizar.

### Achado 2 — leituras e escritas de dado do paciente sem registro (pendente, Etapa 10)

A regra 6 exige o registro de toda leitura e escrita de dado do paciente: é a
meta do pré-projeto, *100% das operações de leitura e escrita sobre dado
sensível registradas*. A redação de 12/10, que tratava a regra como piso e só
obrigava o registro na fronteira da clínica, foi revogada em 13/10 (`docs/08`):
foi escrita sem o pré-projeto à vista.

**O mock não cumpre a regra, e não vai ser ajustado** — ele sai na Etapa 12. No
servidor, um interceptador registra toda leitura e escrita de dado do paciente,
sem depender de cada função lembrar de auditar (`docs/07`, D7, Etapa 10). As
tabelas abaixo são o que o interceptador precisa cobrir, e o que o teste portado
precisa conferir.

**Leituras sem registro**

| Operação | Quem lê |
|---|---|
| `sessoes.obter`, `sessoes.listarAgenda`, `sessoes.listarPendentesDeSincronizacao` | Equipe clínica |
| `pacientes.listar`, `planos.listarAguardandoValidacao` | Equipe clínica |
| `relatorios.previsualizar`, `relatorios.listarPorPaciente` | Equipe clínica |
| `ocorrencias.listarAvisosDaEscola` | Equipe clínica |
| `atividades.listarPorPaciente`, `obter` e `listarExecucoes` | Equipe clínica ou família |
| `consentimentos.listarPorPaciente` | Equipe clínica ou família |
| `familia.listarFilhos` | Família |
| `convites.obter` | Quem tem o token, sem sessão |

**Escritas sem registro**

| Operação | Quem escreve |
|---|---|
| `sessoes.registrarAtividade`, `sessoes.desfazerUltimoRegistro`, `sessoes.pausar` | Quem conduz a sessão |
| `ocorrencias.registrarNaSessao` | Quem conduz a sessão |
| `atividades.registrarExecucao` | Família |

**Já registradas no mock:** as leituras `pacientes.obter`,
`planos.obterPorPaciente`, `sessoes.listarPorPaciente`,
`ocorrencias.listarPorPaciente`, `relatorios.obter`, `indicadores.listarAlertas`,
`familia.listarObjetivos`, `areaEscola.obterCartao` e `areaEscola.listarAlunos`;
as escritas de plano e objetivo, a prescrição e o encerramento de atividade, a
abertura e o encerramento de sessão, a ocorrência da escola e a leitura clínica,
o cadastro de paciente e a emissão de relatório; a concessão, a revogação e o
convite; e a exportação da trilha.

**Decidido pelo Cowork em 13/10, fora da regra 6:**

- os indicadores agregados — `resumo`, `sessoesPorProfissional` e `ponteEscola` —
  devolvem contagens da clínica inteira, sem paciente identificado. Não são dado
  do paciente, e ficam fora da regra 6. No servidor (item 19), o mesmo: só os
  alertas gravam leitura, uma linha por chamada e sem paciente, e a negativa
  dos quatro entra na trilha;
- a listagem da trilha, `auditoria.listar`, continua sem registro, pela decisão
  escrita em `mock/gestao.ts:45`: a trilha registrando a própria leitura viraria
  ruído. A exportação, `auditoria.exportar`, continua registrada.

### Achado 3 — a lista de alunos não passa pela verificação de consentimento (registrado)

`listarAlunos` (`mock/escola.ts:86`) devolve, de quem já concedeu algum dia, o
primeiro nome, a turma, o turno, a escola, a validade e a situação, **inclusive
depois da revogação**. Os escopos saem vazios quando não há vigência (`:113`). A
razão é o passo 27 do diagrama de sequência: a linha que some sem explicação faz
o professor supor defeito.

A exceção entrou na regra 2 do CLAUDE.md, com a lista exata dos campos. Turma,
turno e escola são os que o próprio professor declarou ao aceitar o convite ou
viu nele; nenhum campo é clínico.

---

## 4. Como os testes foram conferidos

Cada linha é uma quebra feita de propósito, com a suíte inteira rodando contra
ela. Nada disto foi commitado. A árvore voltou ao estado do commit depois de cada
quebra.

| Quebra | Testes que falharam |
|---|---|
| `conceder` aceita professor, terapeuta e coordenador | 2: os dois de quem não concede |
| Convite com 96 horas | 2: o de 72 horas no serviço e o da função pura |
| Aceitar não grava `usadoEm` | 1: *os quatro estados do convite* |
| A administração cria professor e responsável | 1 |
| `conceder` sem `exigirResponsavelLegal` | 1: *responsavel nao legal recebe ACESSO_NEGADO ao conceder* |
| `reemitirConvite` sem `exigirResponsavelLegal` | 1: *gerar convite novo tambem amplia o acesso* |
| `revogar` passa a exigir `exigirResponsavelLegal` | 1: *responsavel nao legal consegue revogar* |
| `obterCartao` sem `exigirAcessoEscola` | 2: **os dois da regra 5**, nenhum da regra 2 |
| Escopo ignorado | 2 |
| `nivelSuporte` no cartão, por *spread* | 1: *o cartao nao carrega nenhum campo clinico* |
| `alcancaClinicamente` verdadeiro para o professor | 3 |
| Gerador **no serviço**: preenche a acessível a partir da técnica, sem validação | 2 |
| Gerador **na tela 6**: o mesmo, antes de enviar | **0** |
| `revogadoEm` ignorado | 9 |
| Cache de permissão dentro de `exigirAcessoEscola` | 1: *a leitura seguinte a revogacao ja e negada e auditada* |
| Registro de auditoria sem `Object.freeze` | 1 |
| Leitura do cartão sem auditoria | 1 |
| Lista de alunos sem auditoria | 1: *a lista de alunos nao mostra quem nunca concedeu, e a consulta e auditada* |
| `negar` sem auditoria | 4 |
| Concessão registrada como `CRIACAO` | 1 |
| Revogar apaga a concessão da trilha | **0** |
| Leitura da ficha sem auditoria | **0** |
| `fimDaValidade` à meia-noite UTC do dia seguinte, a semântica antiga | 3: *vigente as 23:59:59.999 de Manaus no dia da validade; expirado a 00:00 do dia seguinte*, uma vez por fuso da máquina |
| `fimDaValidade` à 00:00 do próprio dia | 4: os três acima e *a validade vale o dia inteiro, e expira a 00:00 do dia seguinte em Manaus* |
| `emDataCivil` passando por `Date`, no fuso da máquina | 1: só com a máquina em Manaus. Em UTC e em Tóquio, a meia-noite UTC ainda cai no mesmo dia |
| `diaCivilEm` no fuso da máquina, e não no de Manaus | 4: o do aniversário e o do dia civil, com a máquina em UTC e em Tóquio |

As três linhas com zero são as que a tabela da seção 2 chama de "não prova".

---

## 5. Conferência no navegador

Feita em 12/10/2026, no servidor de desenvolvimento, com os dados de
demonstração.

**Tela 2, os quatro estados do token.** `demo-convite-valido` mostra quem
convidou, o aluno e a escola, o que o professor poderá ver, a validade e **"O que
você nunca verá" antes do formulário**, conferido pela posição no documento.
`demo-convite-usado`, `demo-convite-expirado` e `demo-convite-revogado` mostram
cada um título e texto próprios, sem formulário, com o caminho para a entrada do
sistema.

**História 1 — a família autoriza, o professor aceita e lê, a leitura fica
registrada.** A responsável autorizou a Escola Municipal Vitória-Régia para
Miguel, nos dois escopos, depois de abrir o termo. O convite foi aberto sem
sessão, e a conta de professor nasceu do aceite. A tela seguinte foi "Meus
alunos", e dali o cartão abriu. Na trilha, filtrada por entidade, aparecem, nesta ordem, a concessão da
família (`Consentimento`, com escola e escopos), a concessão do aceite
(`VinculoEscolar`) e a leitura autorizada do cartão.

**História 2 — a família encerra, o professor é recusado, a recusa fica
registrada.** A responsável encerrou o acesso, nas duas etapas. Ao entrar de novo,
o professor viu Miguel em "Meus alunos" marcado como "Acesso encerrado pela
família", sem caminho para o cartão. Pelo endereço que já conhecia, o cartão
recusou na primeira chamada: "A família encerrou o acesso a estas informações."
Em "Só tentativas negadas", a tentativa aparece com o nome do professor,
`CartaoEstrategia` e o motivo `REVOGADO`.

No servidor de desenvolvimento, cada leitura disparada por uma tela aparece duas
vezes na trilha. É o `StrictMode` do React executando o efeito duas vezes; no
build de produção sai uma vez só.

---

## 6. O limite

Tudo isto executa no navegador. As verificações demonstram onde a regra mora e
como se verifica, mas não constituem fronteira de confiança — quem roda o código
controla o cliente. Por isso a implementação de API, escrita contra os mesmos
contratos, não aplica regra de acesso nenhuma (`src/servicos/api/index.ts`): ali
quem decide é o servidor.

Este parágrafo e a seção 6.1.3 do artigo precisam dizer a mesma coisa. Mudou um,
muda o outro.

---

## 7. Servidor

Desde o passo 4 da Etapa 9 (14/10/2026), e com as migrações `caminhos_coerentes`
e `chaves_compostas_sem_cascata` do passo 4b, o servidor tem banco: PostgreSQL 17,
com o esquema em `servidor/prisma/schema.prisma` e a primeira migração em
`servidor/prisma/migracoes/`. Os testes do servidor rodam contra um banco de
verdade: um PostgreSQL 17 embutido e descartável na máquina de desenvolvimento,
o serviço `postgres:17` no CI. A seção 6 continua valendo para o mock; no
servidor, a primeira garantia que muda de categoria é a imutabilidade.

| O que | Onde é aplicado | Teste que falha se for violado | O que esse teste não prova |
|---|---|---|---|
| **A trilha de auditoria e o relatório emitido só crescem** (regra 6; documento clínico emitido) | Migração inicial: a função `recusar_alteracao()` e quatro *triggers* — `BEFORE UPDATE OR DELETE`, por linha, e `BEFORE TRUNCATE`, por comando, em `registro_auditoria` e em `relatorio_evolucao`. | `test/imutabilidade.test.ts`, nas duas tabelas: o INSERT passa; UPDATE e DELETE pelo cliente do Prisma são recusados; UPDATE, DELETE e TRUNCATE por SQL cru são recusados; a linha continua como foi gravada. | **O dono da tabela pode desligar o *trigger*** (`ALTER TABLE … DISABLE TRIGGER`) ou apagar a função. A proteção é a aplicação conectar com um papel que não é dono: a linha seguinte. |
| **A aplicação não é dona do banco** (regra 6; `docs/07`, D4) | `servidor/prisma/papel-aplicacao.exemplo.sql`: o papel `sinctea_app` só com `SELECT`, `INSERT`, `UPDATE` e `DELETE`, sem `CREATE` no esquema, sem `TRUNCATE` e sem posse de tabela. As migrações rodam no GitHub Actions, com o papel dono; a credencial dele não entra no Render. | `test/papel.test.ts`, que roda o próprio modelo versionado: o papel faz `INSERT` e `SELECT` na auditoria e altera e apaga linha de outra tabela; `UPDATE` e `DELETE` na auditoria são recusados pelo *trigger*; `TRUNCATE` por falta de privilégio; `DISABLE TRIGGER` por não ser dono; `CREATE TABLE` por falta de `CREATE` no esquema. | **O teste prova o modelo, não o Neon.** Que o Render conecta com `sinctea_app`, e não com o dono, é configuração da conta, conferida à mão no passo 5.<br>O papel ainda pode apagar linha das tabelas que não têm *trigger*. Isso é permissão de aplicação; quem decide o que se apaga é o serviço. |
| **Faixas fechadas e atributos [1..*]** (`docs/01`, seção 7) | Onze CHECKs na migração inicial. | `test/checks.test.ts`: `nivelSuporte` 4, intensidade 6 e escopos vazio são recusados, cada um conferido pelo nome da restrição, com o valor de dentro da faixa passando ao lado. | **Só três dos onze CHECKs têm teste.** Os de intensidade da ocorrência escolar, dos dois percentuais e de `perfis`, `passos`, `oQueFazer`, `oQueEvitar` e `objetivoIds` existem por construção. |
| **Caminhos coerentes:** quando uma linha chega a outra por dois caminhos, os dois levam ao mesmo lugar | Migração `caminhos_coerentes`: cinco chaves estrangeiras compostas — `vinculo_escolar` → consentimento e → convite, `ocorrencia_escolar` → vínculo, `ocorrencia_comportamental` → ocorrência da escola e → sessão — e três funções de *trigger*: o objetivo de atividade de casa e de registro de sessão é do mesmo paciente; os objetivos do relatório existem e são do paciente; o dono de plano, objetivo e sessão não muda. Composição sem cascata: apagar plano com objetivo ou sessão com registro é recusado.<br>Migração `chaves_compostas_sem_cascata`: as cinco chaves compostas com `ON UPDATE RESTRICT`. Com `CASCADE`, o padrão do Prisma, trocar o paciente de um consentimento levaria junto, em silêncio, o vínculo e as ocorrências para outro paciente. | `test/caminhos.test.ts`: para cada chave e cada *trigger*, o caso incoerente é recusado pelo nome da restrição ou pela mensagem, e o coerente passa; trocar o dono de plano, objetivo ou sessão é recusado; apagar um plano com objetivos é recusado.<br>Sem cascata na atualização: trocar o paciente de consentimento com vínculo, o paciente ou o professor de vínculo com ocorrência, o consentimento de convite já aceito e o paciente de ocorrência da escola que gerou evento comportamental é recusado, cada um pelo nome da chave de quem aponta; outra coluna continua alterável. | **A chave de `ocorrencia_comportamental` → sessão não tem teste que a alcance.** A troca do paciente da sessão é recusada antes, pelo *trigger* `sessao_dono_fixo`; a chave fica como segunda barreira.<br>A restrição só vale com alguém apontando: o paciente de um consentimento sem vínculo ainda pode ser trocado no banco. Nenhuma operação do contrato faz isso. |
| **Autenticação de verdade** (`docs/07`, D5; seção 0, item 1) | `servidor/src/autenticacao/`: senha em argon2id; sessão no PostgreSQL (`sessao_login`), com cookie `httpOnly`, `Secure` e `SameSite=Lax`, que vale 24 horas desde o último uso; o banco guarda só o resumo SHA-256 do token, com CHECK do formato. Primeiro acesso por link (`acesso_inicial`): 72 horas, uso único garantido na própria gravação, só o resumo do token. E-mail gravado em minúsculas, com CHECK. Limite de tentativas: 5 senhas erradas para o mesmo e-mail em 15 minutos, ou 20 do mesmo IP, bloqueiam por 15 minutos, antes de conferir a senha. | `test/autenticacao.test.ts`: a mesma recusa para e-mail inexistente, senha errada e conta desativada; os atributos do cookie; só o resumo no banco; sair, vencer e desativar a conta derrubam a sessão; trocar para perfil que a conta não tem é negado e registrado; o link mostra nome e e-mail só quando vale, gasta-se uma vez — mesmo com dois pedidos ao mesmo tempo —, vence em 72 horas e é substituído pelo mais novo; o limite bloqueia o e-mail na sexta tentativa, mesmo com a senha certa, e libera depois de 15 minutos; vale igual para e-mail que não existe e para outra caixa do mesmo e-mail; acertar zera a contagem do e-mail; 20 erradas bloqueiam o IP. `test/comandos.test.ts`: o primeiro administrador nasce com argon2id, e-mail em minúsculas e a criação na trilha, e o segundo é recusado. | **O limite de tentativas mora na memória do processo.** O Render roda uma instância só, e reiniciar o servidor zera a contagem.<br>O `Secure` depende do HTTPS do Render; em `http://localhost`, o navegador aceita o cookie por exceção.<br>O tempo de resposta igual para e-mail existente ou não é construção (confere-se a senha contra um hash sem dono), e não tem teste. |
| **Toda leitura e escrita de dado do paciente é registrada pelo interceptador, e toda negativa pelo filtro** (regra 6; `docs/07`, D7) | `servidor/src/acesso/`: toda rota declara a auditoria, com `@Auditar` ou `@SemDadoDoPaciente`, e a guarda recusa a rota sem declaração. `InterceptadorAuditoria` grava o registro antes de a resposta sair; `FiltroErros` registra todo `ACESSO_NEGADO`, venha da guarda ou do serviço. | `test/autenticacao.test.ts`, com um controlador de teste: sem sessão, 401 e nada na trilha; perfil errado, 403 e a negativa registrada com o paciente; leitura autorizada registrada com paciente, perfil e origem; se o banco recusar o registro, o dado não sai; rota sem declaração não responde. `test/rotas.test.ts` percorre os controladores registrados e exige a declaração em cada rota. | **Hoje só o controlador de teste lê dado do paciente.** As rotas de verdade chegam no item 3, e cada uma precisa da declaração certa: o teste de rotas acusa a ausência, não o paciente errado.<br>**Limite declarado até 19/10:** a escrita é registrada depois de gravada, fora da transação dela. Se o registro falhar, a escrita fica e a resposta é erro. Depois de 19/10, a escrita e o registro passam para a mesma transação. |
| **Só a equipe nasce pela gestão de usuários, e a senha é da pessoa** (regra 1; `docs/07`, seção 0, item 2) | `servidor/src/usuarios/`: `convidar` só concede perfis de equipe, com o e-mail normalizado, e a conta nasce com uma senha que ninguém conhece e o link de primeiro acesso; o link novo invalida o anterior e só serve à equipe ativa que ainda não definiu a senha (item 13); ninguém tira o próprio perfil de administrador nem desativa a própria conta; desativar encerra todas as sessões; os dados profissionais só o dono altera. | `test/usuarios.test.ts`: outro perfil é negado e a negativa é registrada — inclusive na rota cuja declaração dependeria da resposta; responsável e professor são recusados no `convidar`; e-mail repetido em outra caixa é conflito; a pessoa entra só pela senha que definiu no link; o link anterior some; quem perde o perfil ativo cai na chamada seguinte; desativar derruba as sessões; id que não é uuid é 404. | **Quem gera o link poderia usá-lo.** Desde o item 23, o link também vai por e-mail, mas continua na tela de quem cadastra, para copiar quando o e-mail não chega; a trilha registra quem o gerou, e a pessoa descobre no primeiro acesso, porque o link já terá sido usado.<br>**Limite declarado em 16/10, revisto em 18/10 e em 25/10:** o responsável recupera a senha pela coordenação (item 8, abaixo); a equipe que já definiu a senha e o professor, pela administração, com motivo (item 13, abaixo). Desde o item 23, a própria pessoa também pede o link em "Esqueci minha senha", sem passar pela clínica, e o link que a clínica gera vai por e-mail e continua na tela de quem o gera. |
| **A clínica no servidor: alcance, regras 3 e 4, e a trilha com o paciente** (`docs/07`, seção 0, item 3) | `servidor/src/clinica/`: a guarda de perfis da clínica (terapeuta e coordenação) e o alcance (`alcance.ts`: o terapeuta, só a equipe do paciente; a coordenação, todos) antes de qualquer dado; a negativa leva o paciente para a trilha, mesmo quando a rota chega pelo plano, pelo objetivo ou pela sessão; a redação acessível é exigida e gravada como veio; o cartão só existe com conteúdo; quem escreve o plano não o valida; só quem conduz a sessão registra nela; a clínica só gera link para o responsável que ainda não definiu a senha. | `test/clinica.test.ts`: terapeuta de fora não vê, não lê e não escreve, e a negativa é registrada com o paciente; professor, administrador e quem não tem sessão são recusados em toda rota da clínica (regra 3); objetivo sem redação acessível e cartão em branco são recusados, e o que foi escrito é gravado como veio (regra 4); cada leitura, cada escrita — inclusive cada tentativa da sessão — entra na trilha com o paciente; o autor não valida o próprio plano; o encerramento atualiza o medidor; o domínio exige o critério. | **Duas barreiras, e o teste exercita uma.** Dar ao professor alcance clínico só no `alcance.ts` não derruba teste nenhum: a guarda de perfis recusa antes. O contrário — tirar a guarda e manter o alcance — derruba.<br>Os eventos comportamentais da ficha, a evolução, as atividades e o relatório ficam para depois de 19/10, e não têm teste contra a API. |
| **Família, escola, consentimento e convite: as regras 1, 2, 3, 5 e 6 contra a API** (`docs/07`, seção 0, item 4) | `servidor/src/familia/` e `servidor/src/escola/`: só o responsável legal concede e reemite o convite (`exigirResponsavelLegal`), e qualquer responsável vinculado encerra; o convite vale 72 horas, gasta-se uma vez na própria gravação, e o banco guarda só o resumo do token; a escola só lê por `exigirAcessoEscola`, que relê o consentimento e o escopo a cada chamada, sem cache; o cartão sai projetado campo a campo, e a família recebe do objetivo só a redação acessível; a negativa leva o motivo e o paciente para a trilha; a família cadastra a escola depois de ver as parecidas do mesmo município; o professor de mais de um aluno usa a mesma conta, com a senha dela, e a senha errada conta no limite de tentativas. | `test/escola.test.ts`, num banco que começa vazio: o responsável não legal que tenta conceder ou reemitir é recusado, e a tentativa fica na trilha com o paciente; o não legal encerra, e a leitura seguinte da escola já é negada, com o motivo; convite usado ou vencido não serve, e a tentativa fica na trilha; o convite novo derruba o anterior; os dois duram 72 horas; o banco tem o resumo, e não o token; fora do escopo, sem vínculo, revogado e vencido, cada um com o seu motivo; o cartão tem só as chaves da projeção e nada da redação técnica, e os objetivos da família também não; cada leitura, concessão, revogação e negativa está na trilha; e-mail da equipe não aceita convite; a senha errada no convite e na entrada somam no mesmo limite; só quem registrou corrige a ocorrência, em 30 minutos, e a versão anterior fica em `valorAnterior`. | **O uso único na corrida não tem teste.** Tirar `usadoEm: null` da gravação do aceite não derruba nada: a checagem anterior recusa o convite usado, e só dois aceites ao mesmo tempo chegariam à gravação. O primeiro acesso tem esse teste; o convite, não.<br>**Quem tem o link do convite pode aceitá-lo**, como no primeiro acesso: o convite passa pela mão da família, e a tela 17 mostra a ela quem aceitou.<br>A ocorrência da escola entra como evento preliminar, mas a clínica ainda não a lê pela API: os avisos da escola ficam para depois de 19/10, e a tela 19 diz que o registro foi guardado, e não que a terapeuta foi avisada. |
| **A evolução da sessão: escrita pelo profissional, lida só pela clínica** (item 7, parte 1; Resolução CFP 001/2009; regras 3, 4 e 6) | `servidor/src/clinica/servico-sessoes-clinicas.ts`: encerrar exige a evolução (`erroDaEvolucao`, do compartilhado) e a grava como veio; só quem conduz encerra. Migração `evolucao_da_sessao`: a coluna e o CHECK `sessao_evolucao_so_encerrada` — preenchida, e não em branco, se e somente se a sessão está encerrada —, com `NOT VALID`, para não inventar evolução nas sessões que o primeiro ensaio encerrou antes dela. A trilha diz que a evolução foi escrita, e não o que ela diz. O registro ABC na sessão volta à versão publicada: só quem conduz, só com a sessão em andamento, e com a leitura clínica de quem registrou. | `test/sessao.test.ts`, num banco vazio e com a família e a escola de verdade: aberta, a sessão não tem evolução; sem evolução, em branco, de outro tipo ou longa demais, o encerramento é recusado e a sessão continua aberta; só quem conduz encerra; o texto volta como foi escrito, e nenhum registro da trilha o contém; a equipe e a coordenação o leem no histórico, e o profissional de fora é negado e registrado; a família e a escola são recusadas nas rotas de sessão, e nenhuma resposta delas contém a evolução; o banco recusa evolução em sessão aberta e sessão encerrada sem ela. A ocorrência na sessão: só quem conduz, ABC completo, leitura clínica de quem registrou, na ficha e fora dos avisos, com o paciente na trilha. | **O “nunca pré-preenchido” na tela é construção, sem teste:** o campo abre vazio, e o front não tem teste de componente.<br>As sessões encerradas antes da migração continuam sem evolução, e o histórico diz isso; saem quando o banco for zerado. |
| **Editar objetivo e datas, só em rascunho ou devolvido, com a versão anterior do que mudou** (item 7, parte 2; regras 4 e 6) | `servidor/src/clinica/servico-planos.ts`: `editarObjetivo` (as duas redações e o critério; o domínio fica) e `editarDatas`, com o plano em `RASCUNHO` ou `DEVOLVIDO` (`planoEditavel`, do compartilhado); a redação acessível continua obrigatória (`validarNovoObjetivo`). O `valorAnterior` é o JSON canônico só dos campos que mudaram (`anterioresQueMudaram`); sem mudança, nada se grava e o interceptador não registra. | `test/edicao-plano.test.ts`: mudar só a redação acessível deixa na trilha só ela, com o paciente; mudar o critério, só o percentual; sem mudança, nenhum registro novo; redação acessível em branco e critério fora da faixa são recusados; o profissional de fora é negado e registrado, e o responsável nem chega à rota; as datas guardam só a anterior que mudou, e revisão antes do início é recusada; em validação e vigente, nada se edita, e devolvido volta a editar. `compartilhado/src/dominio/auditoria.test.ts`: os campos que mudaram e os nomes deles na trilha. | **A trilha de volta e o “continua na mesma tela” são do front, sem teste de componente.** Conferidos no navegador: cada passo da trilha é link; o Voltar e o Avançar do navegador percorrem lista, ficha e plano; salvar o objetivo ou as datas deixa a tela onde estava, com o foco no botão que abriu a edição. |
| **Duas contas no mesmo navegador: a janela diz que a conta mudou** (item 7, parte 3) | `src/servicos/api/cliente.ts`: toda resposta 401 ou 403 fora de `/auth/` avisa o ouvinte. `src/contexto/Sessao.tsx`: o ouvinte relê a sessão atual, uma vez só para várias negativas ao mesmo tempo, e `mudancaDaSessao` compara com o que a janela mostra. `src/app/AvisoDeJanela.tsx`: outra conta, outro perfil ou conta que saiu viram um aviso por cima de qualquer tela, com o foco nele e o botão de recarregar. | `src/contexto/mudancaDaSessao.test.ts`: a mesma conta e o mesmo perfil não mudam nada; outra conta dá o nome dela; outro perfil e a conta que saiu também aparecem; o cliente avisa no 401 e no 403, e o erro continua chegando à tela; a negativa de entrar e os outros erros não avisam. | **O aviso na tela é do front, sem teste de componente.** Conferido no navegador, com duas abas: a terapeuta numa, a mãe entra na outra, e a ficha aberta na primeira mostra *"Esta janela agora está com a conta de Patrícia Ficticia"*; recarregar leva ao painel da família.<br>Não é segurança: quem recusa é o servidor. O aviso só impede que a recusa pareça defeito. |
| **Nenhuma tela diz “terapeuta”: a pessoa aparece pelo nome e pela especialidade** (item 7, parte 4) | `src/app/perfis.ts`: o perfil `TERAPEUTA` aparece como “Profissional da clínica”; `comEspecialidade` e `papelNaTela` mostram “Ana Souza · Psicologia”. A sessão (`SessaoUsuario.especialidade`), a lista de pacientes e a fila de planos trazem a especialidade do servidor. `servidor/src/usuarios/servico-usuarios.ts`: convidar com o perfil de profissional da clínica exige a especialidade. O enum continua `TERAPEUTA` no código e no banco. | `src/publicacao.test.ts`: o pacote publicado não tem “terapeuta” nem “Terapeuta”, e tem “Profissional da clínica”. `test/usuarios.test.ts`: sem especialidade, o profissional da clínica é recusado, e a coordenação passa sem ela; a sessão leva a especialidade. `test/edicao-plano.test.ts`: a lista de pacientes e a fila de planos trazem a especialidade de quem responde e de quem escreveu. | **O teste confere o pacote, e não cada tela.** Uma tela que componha a palavra em pedaços passaria; o texto montado de dados também — o nome de uma pessoa cadastrada como “Ana Terapeuta” aparece como foi escrito.<br>O texto do termo de consentimento não tem a palavra; se tivesse, mudar exigiria versão nova. |
| **Editar o responsável: o e-mail só enquanto o primeiro acesso está pendente** (item 8, parte 1; regras 1 e 6) | `servidor/src/clinica/servico-pacientes.ts`, `editarResponsavel`: só a equipe do paciente e a coordenação (`exigirPacienteClinico`). Nome, telefone e parentesco mudam a qualquer momento. O e-mail vai para minúsculas, é único, nunca é o de uma conta da equipe ou da escola, e só muda enquanto a pessoa não definiu a senha — conferido antes e de novo na própria gravação (`ultimoAcessoEm: null` no filtro). Quem responde legalmente não se edita: o pedido que tenta mudar é recusado. O `valorAnterior` é o JSON canônico só do que mudou; sem mudança, nada se grava e nada se registra. | `test/responsavel.test.ts`: o e-mail digitado errado se corrige, e a trilha guarda o e-mail e o telefone anteriores, com o paciente; o link já entregue continua valendo, com o e-mail corrigido; sem mudança, nenhum registro; e-mail da equipe, da escola, de outra pessoa ou inválido, e dado faltando, são recusados; mudar quem responde legalmente é recusado; o profissional de fora é negado e registrado com o paciente, e o responsável nem chega à rota; depois da senha definida, trocar o e-mail é recusado, e a pessoa continua entrando com ele; nome, telefone e parentesco continuam editáveis, pela coordenação também, e a trilha guarda só eles. | **Quem responde legalmente não se edita: é limite declarado em 18/10, e não regra provada.** Uma resposta errada no cadastro fica como está: não há, no sistema, como corrigi-la.<br>O nome e o telefone são da pessoa: editados numa ficha, mudam em todas as fichas em que ela está.<br>As duas barreiras do e-mail se cobrem: tirar só a conferência não derruba teste nenhum (quebra abaixo), e a corrida entre definir a senha e editar o e-mail não tem teste. |
| **O link para nova senha do responsável: só a coordenação, com motivo, e o aviso no acesso seguinte** (item 8, parte 2; decisão de 18/10, que muda a de 16/10; regras 1 e 6) | `servidor/src/clinica/servico-pacientes.ts`, `linkNovaSenhaDoResponsavel`: só a coordenação — a rota tem `@Perfis('COORDENADOR')`, e o serviço confere de novo —, só para quem já definiu a senha, e com motivo (`erroDoMotivoDaNovaSenha`, do compartilhado), que vai para a trilha com quem gerou; o token, nunca. Enquanto o primeiro acesso está pendente, o link continua sendo o de primeiro acesso, com a equipe. O link é o mesmo `acesso_inicial` (migração `link_de_nova_senha`): 72 horas, uso único na própria gravação, só o resumo SHA-256, agora com `finalidade` e `geradoPorId`, e CHECKs que exigem o autor no link de nova senha e só ali. Usado, troca a senha e apaga todas as sessões da pessoa. `servidor/src/autenticacao/servico-autenticacao.ts`: a sessão leva o `avisoDeRedefinicao` — quando, e a pedido de quem — até a pessoa dar ciência (`POST /api/auth/aviso-de-nova-senha`), e `src/app/LayoutApp.tsx` o mostra acima de qualquer tela. | `test/responsavel.test.ts`: o profissional da equipe é negado, mesmo com motivo, e a negativa fica na trilha com o paciente; ele também não gera mais o link de primeiro acesso; sem motivo, só com espaços, de outro tipo ou longo demais, a coordenação é recusada e nenhum link nasce; para quem ainda não definiu a senha, este link é recusado; com motivo, o link vale 72 horas, o banco guarda só o resumo e quem gerou, e a trilha tem a coordenação, o perfil, o paciente e o motivo, sem o token; usado, as duas sessões abertas antes deixam de valer, a senha antiga é recusada e o link não vale de novo; a entrada e a sessão seguintes trazem o aviso com o instante e o nome da coordenação, até a ciência, e não depois; o primeiro acesso não traz aviso, e a ciência sem sessão é recusada; o banco recusa link de nova senha sem autor, primeiro acesso com autor e ciência antes do uso. `src/app/textoDaRedefinicao.test.ts`: o texto do aviso, com a data e a hora de Manaus. | **Quem gera o link poderia usá-lo.** É a mesma fragilidade do primeiro acesso, e o e-mail do item 23 não a tira, porque o link continua na tela: a separação de funções, o motivo na trilha e o aviso diminuem o risco, e não o tiram. Se a coordenação usar o link, quem vê o aviso é ela mesma; o responsável descobre porque a senha dele deixa de entrar.<br>**O professor recupera a senha pela administração** desde o item 13, com a mesma regra (abaixo).<br>O aviso na tela é do front, sem teste de componente; conferido no navegador.<br>As duas barreiras da coordenação se cobrem: tirar só a marca da rota, ou só a conferência do serviço, não derruba teste nenhum (quebras abaixo). |
| **Uma conta por aba: cada aba resolve a sessão só pelo cookie da vaga dela** (item 9; `docs/07`, D5, revisto em 24/10) | `servidor/src/autenticacao/servico-sessoes.ts`: cinco vagas, `sinctea_sessao_1` a `sinctea_sessao_5`, todas `httpOnly`, `Secure` e `SameSite=Lax`. `vagaLivre` dá a primeira vaga sem sessão que valha e recusa a sexta conta antes de conferir a senha e antes de gastar o link de primeiro acesso ou de nova senha, ou o convite. `resolver` lê só o cookie da vaga do cabeçalho `X-Sinctea-Aba` (de 1 a 5, e nada mais) e apaga o cookie antigo, `sinctea_sessao`, com a linha dele. `encerrar` apaga a sessão e o cookie só da vaga; `contasAbertas` devolve vaga, nome e perfil ativo das vagas que valem. `src/servicos/api/cliente.ts`: a aba guarda só o número da vaga em `sessionStorage` e o manda em toda chamada; o token não sai do cookie. | `test/vagas.test.ts`, com um navegador que guarda e apaga cookies como o de verdade: três contas, cada aba com a sua, e cada uma alcançando só o que é dela; a resposta de entrar não traz o token; sem o cabeçalho, ou com valor fora de 1 a 5, não há sessão, mesmo com todos os cookies; vaga sem cookie não tem sessão e não toma a de outra; a sexta conta é recusada com a mensagem, sem sessão nova, mesmo com senha errada, e a vaga liberada volta a ser a primeira livre; sair numa vaga não derruba a outra, nem da mesma conta; trocar de perfil vale só para a vaga; desativar encerra a conta em todas as vagas, e só ela; a lista de contas abertas traz só vaga, nome e perfil ativo — sem token, resumo ou e-mail — e deixa de fora a sessão vencida e o cookie inventado; ler a lista não abre sessão; o primeiro acesso usa a primeira vaga livre, e com as cinco ocupadas é recusado sem gastar o link; o cookie antigo é apagado com a linha e não abre sessão. `src/servicos/api/vaga.test.ts`: o cabeçalho vai em toda chamada, e não vai sem vaga, com vaga fora da faixa ou sem `sessionStorage`; entrar guarda só o número; sair o esquece mesmo sem rede; continuar como uma conta usa a vaga dela, e a esquece se ela não vale mais. | **A vaga não é segredo, e não precisa ser.** Quem tem o navegador nas mãos escolhe a vaga e usa a conta aberta nela, como antes usava a única; o limite continua sendo o do computador compartilhado: sair ao terminar.<br>**A aba duplicada leva a mesma vaga.** Se uma delas sai ou troca de perfil, a outra descobre na chamada seguinte, pelo aviso do item 7.<br>A lista *Contas abertas neste navegador* e a etiqueta *✓ Já definiu a senha* são do front, sem teste de componente; conferidas no navegador, com três abas ao mesmo tempo. |
| **Objetivo novo só em rascunho ou devolvido; a escola só vê o registro que a família autorizou** (item 10, divergências do `docs/03`; UC17; regras 2 e 4) | `servidor/src/clinica/servico-planos.ts`: `adicionarObjetivo` passa pela mesma recusa da edição (`exigirPlanoEditavel`), e o mock também: com o plano vigente ou na fila, o objetivo novo não entra sem a coordenação, e a família não lê a redação acessível dele antes da conferência. Na tela 6, "Adicionar objetivo" só aparece com o plano editável. `servidor/src/escola/servico-area-escola.ts`: o cartão da escola traz os escopos que a família deu, e a tela 18 só oferece "Registrar uma ocorrência" com o de registro. `src/app/familia/etiquetaDaAutorizacao.ts`: cada situação da autorização com a sua etiqueta, a que não começou como na ficha. | `test/edicao-plano.test.ts`: na fila e vigente, o objetivo novo é recusado com a mensagem da edição, e o plano fica com os objetivos que tinha, nem a coordenação acrescenta; devolvido, entra. `test/escola.test.ts`: o cartão traz só os escopos autorizados — o de Miguel, só o do cartão; o de Sofia, os dois. `src/servicos/mock/regrasInviolaveis.test.ts`: o mesmo no mock, e os testes da regra 4 passaram a escrever num plano novo, em rascunho. `src/app/familia/etiquetaDaAutorizacao.test.ts`: "Acesso ainda não começou", e uma etiqueta por situação. | **A conferência da situação e a gravação do objetivo não estão na mesma trava.** Se a coordenação aprovar o plano no mesmo instante em que o objetivo é gravado, ele entra; não há teste de corrida.<br>**Revisar o plano vigente continua sem caminho**: precisa de uma versão nova do plano, e está anotado como lacuna no `docs/03`.<br>Os textos da ficha (tela 5), o erro do envio (tela 6) e a frase da versão anterior (tela 19) são do front, sem teste de componente. A ficha e o erro do envio foram conferidos no navegador; as telas 17, 18 e 19, não, porque o banco local não tem autorização que ainda não começou nem acesso da escola vigente. |
| **O administrador nunca alcança dado clínico, nem pelo texto da auditoria; o link para nova senha da equipe e do professor é dele, com motivo** (item 13; regras 1, 3 e 6) | `servidor/src/usuarios/servico-trilha.ts`: a trilha administrativa (`GET /api/admin/trilha`, só `@Perfis('ADMINISTRADOR')`) devolve só registro **sem paciente e** de uma entidade da lista fechada `ENTIDADES_ADMINISTRATIVAS`, do compartilhado — `Usuario`, `Profissional`, `Escola` e `RegistroAuditoria`. As duas condições juntas: há registro clínico sem paciente (a leitura da lista de pacientes, a fila de planos, os avisos da escola, a lista de alunos) e há entidade da lista que, noutra rota, leva paciente (o link do responsável, item 8). A projeção é explícita, sem `ipOrigem` nem `pacienteId`; vinte por página, do mais recente; filtros de período nos dias de Manaus, de pessoa e de ação, validados antes do banco; nenhuma rota edita, apaga ou exporta. Uma conferência defensiva recusa a página se aparecer entidade fora da lista. Ler a trilha é `LEITURA_AUTORIZADA` de `RegistroAuditoria`, sem paciente, e a negativa de quem não é administrador fica nela pela mesma entidade. `servidor/src/usuarios/servico-usuarios.ts`: `linkNovaSenha`, só do administrador, para a equipe e o professor ativos que já definiram a senha, com motivo (`erroDoMotivoDaNovaSenha`) na trilha, com quem gerou; o mesmo `acesso_inicial` do item 8, com `finalidade` e `geradoPorId`. O do responsável é negado: é da coordenação, na ficha. `novoLinkDeAcesso`, o de primeiro acesso, sem motivo, passa a valer só enquanto a pessoa não definiu a senha. Usado o link, a trilha diz quem o gerou (`geradoPor.nome`). No mock, a exportação da coordenação recortada por paciente passa a levar o `pacienteId`: sem ele, o id do paciente iria para a trilha administrativa pelo texto. | `test/administracao.test.ts`, com registros clínicos no banco — o paciente, a ficha, a lista, o responsável, o link de nova senha dele pela coordenação e as negativas do administrador na ficha e na lista: a trilha inteira, página por página, não tem nenhum registro com paciente, nenhuma entidade fora da lista, nem `pacienteId`, `ipOrigem`, o nome ou o id do paciente, e tem todo registro sem paciente da lista; coordenação, profissional, responsável e professor recebem 403, e a negativa fica na trilha como `RegistroAuditoria`, sem paciente; sem sessão, 401; a leitura entra na trilha, com o total, e aparece na consulta seguinte; vinte por página, do mais recente, sem perder registro entre as páginas; os filtros de pessoa, ação e período; filtro inválido é 422, e pessoa que não é uuid, 404; `PUT`, `PATCH` e `DELETE` não existem; nenhum registro de todo o banco tem `$argon2`, resumo, hexadecimal de 64 caracteres ou qualquer dos tokens gerados. O link: o do responsável é negado ao administrador, a negativa fica na trilha e nenhum link nasce; coordenação, profissional e professor são negados; sem motivo, vazio, só com espaços, de outro tipo ou com 501 caracteres, 422; quem não definiu a senha e a conta desativada, 409; a equipe que já entrou não recebe mais o link de primeiro acesso. **Do professor e da equipe**, cada um: 72 horas, só o resumo e quem gerou no banco, motivo na trilha sem o token; antes do uso, a senha antiga vale; usado, as duas sessões abertas antes caem, a senha antiga é recusada e o link não vale de novo; a trilha diz *Senha redefinida pelo link de nova senha que Zélia Administradora gerou*; o uso, a entrada e a sessão seguintes trazem o aviso com o nome da administração, até a ciência. `src/servicos/mock/regrasInviolaveis.test.ts`: as mesmas recusas no mock, e a trilha administrativa do mock sem paciente, nem pelo texto da exportação recortada. | **A conferência defensiva não tem teste que a derrube sozinha:** a consulta já recorta, e tirá-la não muda nada (quebra abaixo). Ela só serve se a consulta mudar e esquecer o recorte.<br>**A lista vale pelo que se grava hoje.** Uma entidade da lista com texto de paciente e sem `pacienteId` passaria; o comentário de `ENTIDADES_ADMINISTRATIVAS` exige gravar o paciente junto em todo recorte por paciente, e o teste só cobre o que as rotas de hoje gravam.<br>**`valorAnterior` vazio:** nenhuma alteração de conta o preenchia, e a coluna *O que mudou* mostrava “—”. Resolvido no item 13b, abaixo, para perfis, situação e dados profissionais; os links continuam sem, porque não há campo de conta que mude.<br>**Quem gera o link poderia usá-lo**, como no item 8; o motivo, quem gerou e o aviso diminuem o risco, e não o tiram.<br>A tela 25 e o formulário do motivo são do front, sem teste de componente; conferidos no navegador com dados de teste locais. |
| **O que mudou na conta vai para a trilha; a escola cadastrada pela família sai sem o nome dela** (item 13b; regras 3 e 6) | `servidor/src/usuarios/servico-usuarios.ts`: `alterarPerfis`, `desativar`, `reativar` e `atualizarMeusDadosProfissionais` devolvem, com o resultado, a versão anterior só dos campos que mudaram, em JSON canônico (`ComAnterior`), e o controlador a entrega ao interceptador (`comAnterior`). Os perfis comparam como conjunto (`perfisQueMudaram`, do compartilhado): a mesma lista em outra ordem não é mudança. Nada mudou: nulo. Só quatro campos chegam lá — `perfis`, `ativo`, `especialidade` e `registroConselho` —, nunca a senha nem token. `servidor/src/usuarios/servico-trilha.ts`: o registro de `Escola` feito por um responsável (`semNomeNaTrilhaAdministrativa`) sai sem `usuarioId` e sem `usuarioNome`, e o filtro por pessoa não o alcança, porque pelo id a tela 14 diria o nome; a tela 25 mostra “Um responsável”. O banco continua com o nome. `compartilhado/src/dominio/auditoria.ts`: a lista sai separada por vírgula, o booleano como “Sim” ou “Não”, o vazio como “Em branco”, e a tela 25 dá aos perfis o nome de gente. O mock faz o mesmo. | `test/administracao.test.ts`: os perfis de antes, se o conjunto mudou, e nulo na mesma lista em outra ordem, e a trilha administrativa o mostra; desativar guarda `{"ativo":true}`, reativar `{"ativo":false}`; o dono muda a especialidade, depois o registro, e cada vez só o campo que mudou fica, e nada na terceira, sem mudança; toda versão anterior de conta no banco só tem os quatro campos, e nenhuma tem `$argon2`, senha ou token; a escola cadastrada pela mãe tem o nome dela no banco e, na trilha administrativa, `usuarioId` e `usuarioNome` nulos, sem o nome nem o id em lugar nenhum do item, e o filtro pela mãe traz os registros da conta dela, com o nome, e nenhum de escola. `compartilhado/src/dominio/auditoria.test.ts`: o conjunto dos perfis, a leitura de lista, sim ou não e em branco, e o predicado da escola. `src/servicos/mock/regrasInviolaveis.test.ts`: perfis e situação com o valor anterior, e a escola cadastrada pelo responsável sem o nome nem no filtro. | **O registro dos dados profissionais continuava como `Usuario`** (“Conta”, na tela 25): passou ao `Profissional` no item 13c, abaixo.<br>**A regra da escola vale pela entidade e pelo perfil.** Se outro registro, de outra entidade, ligar uma família a algo que o administrador não precisa saber, ele aparece com o nome. Hoje, sem paciente e na lista, o responsável só aparece na escola, na própria conta e nas próprias negativas.<br>**Nada mudou, e a trilha registrava mesmo assim:** nos perfis e nos dados profissionais, deixou de registrar no item 13c, abaixo. |
| **A troca de perfis com nome de tela; os dados profissionais no Profissional; sem mudança, sem registro** (item 13c; regra 6) | `compartilhado/src/dominio/perfis.ts`: `NOME_DO_PERFIL` saiu do front para o domínio, e `detalheDosPerfis` grava *"Perfis: Coordenador clínico, Profissional da clínica"*; a tela 25 mostra o detalhe como foi gravado, sem traduzir. Os registros de antes de 26/10 ficam com o nome interno. `servidor/src/usuarios/controlador-usuarios.ts`: o `PUT /usuarios/eu/dados-profissionais` registra na entidade `Profissional`, que já está em `ENTIDADES_ADMINISTRATIVAS`. `servidor/src/usuarios/servico-usuarios.ts`: sem mudança, `alterarPerfis` e `atualizarMeusDadosProfissionais` não escrevem, e o controlador dispensa o registro (`comAnterior`, com a edição), como nas edições da clínica. O mock faz o mesmo. | `test/administracao.test.ts`: a troca de perfis grava os nomes de tela, sem nenhum nome interno, e a tela 25 recebe o detalhe igual; a mudança de especialidade fica no `Profissional`, sem paciente, com a versão anterior, e aparece na trilha administrativa; salvar os mesmos perfis em outra ordem e os mesmos dados profissionais, com espaços em volta, não deixa registro nenhum, e a linha do banco continua igual. `test/usuarios.test.ts`: a alteração dos dados profissionais está no `Profissional`. `compartilhado/src/dominio/perfis.test.ts`: o detalhe na ordem recebida e nenhum nome de tela com "terapeuta". `src/servicos/mock/regrasInviolaveis.test.ts`: os três pontos no mock. | **Gravar os mesmos dados profissionais de novo não deixa rastro** (quebra abaixo): a tabela não tem data de atualização, e o registro já é dispensado pelo controlador.<br>**Só a edição deixa de registrar sem mudança.** Desativar a conta já desativada, ou reativar a ativa, continua gerando `ALTERACAO`, com o valor anterior nulo; a tela 14 só oferece cada ação no estado em que ela muda algo. |
| **Atividades de casa: a clínica que alcança o paciente prescreve e encerra; a família vinculada vê e registra, uma vez por dia; escola e administração nunca** (item 15; UC07 e UC14; regras 3, 4 e 6) | `servidor/src/atividades/servico-atividades.ts`: prescrever e encerrar passam por `exigirPacienteClinico` — a equipe do paciente ou a coordenação; ver a atividade, a lista e as execuções e registrar como foi, por `exigirPacienteDaFamilia` — qualquer responsável vinculado, legal ou não. Professor e administrador caem no alcance clínico, que os nega, e as rotas de `controlador-atividades.ts` já os recusam por `@Perfis`. O objetivo tem de ser do plano `VIGENTE` do paciente, o mesmo recorte que a família lê na tela 15; que a atividade e o objetivo são do mesmo paciente, o *trigger* `atividade_casa_mesmo_paciente` (migração `caminhos_coerentes`) já garantia no banco. A validação é `validarNovaAtividadeCasa`, do compartilhado, a mesma da tela 9 e do mock: título até 120 caracteres, descrição e dicas até 1.000, de 1 a 10 passos de até 300, frequência de 1 a 7, e o vídeo só `https://`, até 500 (`ehEnderecoDeVideo`); a observação da família, até 500 (`erroDaObservacaoDaFamilia`). Um registro por atividade por dia, no dia civil de Manaus: o índice único `(atividadeId, dataRealizacao)`, da migração `execucao_uma_por_dia`, recusa o segundo, e a recusa diz quem registrou; conferir que a atividade está ativa e gravar vão na mesma transação, com `FOR SHARE` na linha da atividade, e o encerramento que chega junto espera. Para a família, a lista sai só com as ativas, seja qual for o filtro; a encerrada ainda se abre pelo endereço, com o histórico. A resposta leva o objetivo só pelo id; desde o item 15b, também a redação acessível (linha abaixo). Na trilha: `LEITURA_AUTORIZADA`, com o paciente, em listar, obter e listar execuções; `CRIACAO` em prescrever e em registrar; `ALTERACAO` em encerrar; a observação da família não entra. `src/componentes/CartaoAtividadeFamilia.tsx`: o vídeo vira o link "Ver o vídeo", em nova aba, com `rel="noopener noreferrer"`, só se `ehEnderecoDeVideo`. O mock faz o mesmo, menos a trilha. | `test/atividades.test.ts`: a criação com o objetivo vigente, ativa, sem o passo vazio, com uma linha na trilha e o paciente; o objetivo do plano em rascunho, o vigente de outro paciente, o id inventado e o ausente são 422, e nada se grava; o vídeo `javascript:` e `http:`, onze passos, título de 121 caracteres e frequência 8 ou em texto são 422; o profissional fora da equipe é negado nas cinco rotas, o responsável de outro paciente nas quatro da família, a família ao prescrever e ao encerrar, e o professor do próprio aluno e o administrador nas seis — cada negativa deixa uma linha `ACESSO_NEGADO`, com o paciente onde a rota ou o serviço o conhece; a mãe e o pai leem a lista e a atividade, uma linha por leitura, sem a redação técnica nem o domínio; o pai, que não é legal, registra, no dia de Manaus, com uma linha `CRIACAO` sem a observação; o segundo registro do dia é 409, *Hoje já foi registrado por Paulo Ficticio.*, sem linha nova; quatro pedidos ao mesmo tempo dão um registro e uma linha; às 22h30 de Manaus, com o relógio fixo, o registro fica no dia de Manaus; com a linha da atividade presa por um encerramento em curso, o registro espera e é recusado com *Esta atividade foi encerrada pela equipe.*; desempenho fora dos três e observação de 501 caracteres são 422; encerrar é uma linha `ALTERACAO`, encerrar de novo é 409, a encerrada some da lista da família com qualquer filtro e segue na da clínica, e o registro nela é 409, com as palavras da tela 16; no banco, o índice recusa o segundo registro do dia e o *trigger* recusa o objetivo de outro paciente. `compartilhado/src/dominio/regras.test.ts`: cada limite, um acima; `javascript:`, `data:`, `http:` e endereço sem servidor. `src/componentes/CartaoAtividadeFamilia.test.tsx`: o link com `target` e `rel`, e nenhum link sem `https://`. `src/servicos/mock/regrasInviolaveis.test.ts`: o plano vigente, um registro por dia e a lista da família no mock. | **A marca da rota e o alcance do serviço se cobrem:** tirar só o `@Perfis` não derruba teste nenhum (quebra abaixo), porque o serviço nega de novo.<br>**O mock não registra a família na trilha**, nem as leituras: é o achado 2, e o mock sai na Etapa 12.<br>**O dia vem do relógio do servidor.** O teste fixa o relógio às 22h30 de Manaus; um servidor com o relógio errado gravaria o dia errado.<br>As telas 9, 15 e 16 são do front, sem teste de componente além do cartão; conferidas no navegador com dados de teste locais. |
| **Para que serve e quem registrou; o registro de hoje na tela 16; os limites da atividade no banco** (item 15b; UC07 e UC14; regras 3, 4 e 6) | `servidor/src/clinica/mapeadores.ts`: `OBJETIVO_DA_ATIVIDADE` busca do objetivo só a `descricaoAcessivel`, e `paraAtividade` a põe em `paraQue`, em todas as rotas de `servico-atividades.ts`; a redação técnica nem chega ao mapeador. `QUEM_REGISTROU` lê o nome do usuário a cada leitura, e `paraExecucao` o põe em `responsavelNome`: a execução não guarda cópia. O mock faz o mesmo na resposta (`comParaQue` e `comQuemRegistrou`, em `src/servicos/mock/familia.ts`). `src/componentes/CartaoAtividadeFamilia.tsx`: "Para que serve" logo abaixo do título, no cartão que é o mesmo da tela 16 e da prévia da tela 9. `src/app/familia/registroDeHoje.ts`: `lugarDoRegistro` decide o que fica no lugar do "Como foi hoje?" — a encerrada primeiro; depois o registro de hoje, no dia de Manaus (`diaCivilEm`), com *Você já registrou hoje.* ou *Hoje já foi registrado por {nome}.*; senão, o formulário — e `quemRegistrou` dá o nome no histórico só quando foi outro responsável; a tela 16 só os mostra. Quem decide o registro continua sendo o índice único. A migração `atividade_limites`: `atividade_casa_frequencia_semanal_faixa` (1 a 7), `atividade_casa_passos_faixa` (1 a 10, no lugar de `atividade_casa_passos_nao_vazio`), `atividade_casa_url_video_https` (nulo, ou começando com `https://`, em minúsculas, com até 500), `atividade_casa_titulo_tamanho` (1 a 120), `atividade_casa_descricao_tamanho` e `atividade_casa_dicas_tamanho` (até 1.000) e `execucao_atividade_casa_observacao_tamanho` (até 500); e o índice só de `atividadeId` sai, porque o único `(atividadeId, dataRealizacao)` começa por ele. `ehEnderecoDeVideo` deixou de aceitar `HTTPS://` em maiúsculas, como o CHECK. | `test/atividades.test.ts`: a atividade prescrita, a lista da clínica e da família, a obtida e a encerrada trazem o `paraQue` igual à redação acessível, e nada do que a família recebe — a lista, a atividade, o registro, o histórico e a encerrada — contém a redação técnica nem o domínio; o registro e o histórico, para a equipe, a coordenação, a mãe e o pai, dizem quem registrou, e o nome corrigido na rede de apoio aparece na leitura seguinte e na recusa do segundo registro. `test/checks.test.ts`, por INSERT em SQL, por fora do domínio: frequência 0 e 8; passos vazios, nulos e onze; vídeo `javascript:`, `http:`, `HTTPS://` e de 501 caracteres; título vazio e de 121; descrição e dicas de 1.001; observação de 501 — cada um recusado pelo nome do CHECK, e o valor no limite passa —; e os índices da execução são só o único e a chave primária. `src/app/familia/registroDeHoje.test.ts`: sem registro de hoje, com o da própria pessoa, com o de outro responsável, às 22h30 de Manaus, a encerrada antes do registro de hoje, e o nome no histórico. `src/componentes/CartaoAtividadeFamilia.test.tsx`: "Para que serve" depois do título e antes da frequência e da descrição, e nada dele sem redação. `compartilhado/src/dominio/regras.test.ts`: `HTTPS://` recusado. `src/servicos/mock/regrasInviolaveis.test.ts`: o `paraQue`, a redação técnica fora e o nome de quem registrou no mock. | **O banco não confere os 300 caracteres de cada passo:** CHECK não percorre o array sem função própria; o domínio confere.<br>**O "já registrado hoje" usa o relógio do aparelho**, no calendário de Manaus. Com o relógio errado, a tela mostra o formulário quando não devia, ou o esconde; quem decide continua sendo o índice único.<br>**A marcação das telas 9 e 16 não tem teste de componente:** tirar o nome do histórico da tela 9, ou mostrar o formulário fora do `lugarDoRegistro`, não derruba teste nenhum (quebras abaixo). A decisão está nas funções testadas, e as duas telas foram conferidas no navegador com dados de teste locais. |
| **A evolução por objetivo: só a equipe e a coordenação, sem texto livre; o domínio só no plano vigente, uma vez** (item 16; UC08; regras 3 e 6) | `compartilhado/src/dominio/evolucao.ts`: `montarEvolucao`, a mesma no mock e no servidor — na clínica, só sessão `ENCERRADA` com tentativa do objetivo, em ordem de número; em casa, as execuções das atividades do objetivo, ativas e encerradas; na escola, só a origem `ESCOLA`; e `atingiuCriterio`, de `objetivoAtingiuCriterio`. Cada entrada leva só data e medida. `servidor/src/clinica/servico-planos.ts`: `obterEvolucao` passa por `exigirPacienteClinico` e busca do banco só as colunas da medida, sem a evolução da sessão, a observação da família nem o texto da ocorrência; a rota `GET /api/objetivos/:id/evolucao` declara `LEITURA_AUTORIZADA` com o objetivo e o paciente. `confirmarDominio`: só no plano `VIGENTE` (*O domínio se confirma no plano vigente.*), o critério reconferido, e a gravação condicional (`updateMany` com o status diferente de `DOMINADO`); sem linha gravada, *Este objetivo já está marcado como dominado.* `regras.ts`: na `suficienciaComparacao`, a semana conta no calendário de Manaus — o instante vira o dia de Manaus, e o dia civil já é o dia. `src/app/clinica/blocoDoDominio.ts`: fora do plano vigente, o critério sem o botão. | `test/evolucao.test.ts`: a equipe e a coordenação leem, com uma linha `LEITURA_AUTORIZADA` cada, com o objetivo e o paciente; as séries certas — a sessão em andamento e a sessão sem o objetivo fora, a execução de atividade de outro objetivo fora, a da atividade encerrada dentro, a ocorrência da clínica fora —; nenhum texto livre na resposta, e só as chaves de cada série; 404 para id inválido; profissional fora da equipe, professor, responsável e administrador negados, cada um com uma linha `ACESSO_NEGADO`, e o profissional fora da equipe com o paciente; a confirmação recusada com o critério não atingido e fora do plano vigente, sem gravar; quatro confirmações ao mesmo tempo dão um 200, três 409 e uma linha na trilha; com o relógio fixo no domingo às 22h de Manaus e na segunda às 10h, o relato da escola e a sessão contam duas semanas, e não uma. `compartilhado/src/dominio/evolucao.test.ts`: cada recorte da montagem, e que texto que chega à função não passa. `regras.test.ts`: a semana de Manaus, no instante e no dia civil. `src/app/clinica/blocoDoDominio.test.ts`: o botão só no vigente, com o critério atingido e sem domínio. `src/servicos/mock/regrasInviolaveis.test.ts`: o mesmo no mock. `src/publicacao.test.ts`: a tela 8 e o botão da ficha no pacote. | **A semana da tela usa a data que vem do servidor**, e não o relógio do aparelho: a conta é do calendário de Manaus em qualquer fuso.<br>**A escola não registra por objetivo**: a série da escola é a do aluno, a mesma em todos os objetivos dele.<br>A marcação da tela 8 não tem teste de componente: a decisão do bloco do domínio está em `blocoDoDominio`, testada, e a tela foi conferida no navegador com dados de teste locais. |
| **O registro de auditoria: só a coordenação lê e exporta; o período em Manaus; a página no banco; sem o IP; ler e exportar entram na trilha** (item 17; UC19; regra 6) | `servidor/src/auditoria/controlador-auditoria.ts`: `GET /api/auditoria`, `/api/auditoria/exportacao` e `/api/auditoria/pessoas`, só com `@Perfis('COORDENADOR')`; não há `PUT`, `PATCH`, `POST` nem `DELETE`. A consulta e a exportação declaram `LEITURA_AUTORIZADA` em `RegistroAuditoria`; o controlador passa ao interceptador o detalhe, com o filtro descrito e o total, e o paciente do filtro (o contexto ganhou `detalhe`). A lista de pessoas é `@SemDadoDoPaciente`: só a negativa entra. `servico-consulta-auditoria.ts`: `validarFiltroAuditoria` (`compartilhado/src/dominio/auditoria.ts`) antes de tudo; o período de `inicioDoDia(desde)` a `fimDaValidade(ate)`; `count` e `findMany` com `skip` e `take`, 20 por página, por `ocorridoEm` e `id` decrescentes; a projeção campo a campo, sem `ipOrigem`; a exportação conta antes e recusa acima de `LIMITE_DA_EXPORTACAO`; as pessoas por `DISTINCT ON`, com o nome do registro mais recente. `csvDaAuditoria`, a mesma no mock: `montarCsv`, com o BOM e a proteção contra fórmula, sem a coluna do IP. `nomeDoArquivoDaAuditoria`, no dia de Manaus. `src/servicos/api/cliente.ts`: a resposta `text/csv` vira texto com o BOM preservado. A tela 13 usa a mesma validação antes de pedir, com o identificador da camada ativa (`ehIdentificador`, em `src/servicos/index.ts`). | `test/auditoria.test.ts`: profissional, administrador, responsável e professor negados nas três rotas, cada negativa com uma linha `ACESSO_NEGADO`; `PUT`, `PATCH`, `DELETE` e `POST` em `/auditoria` são 404, e o registro não muda; uma linha por consulta, e com o filtro de paciente a linha leva o paciente; o registro das 23h30 do dia D entra em `ate=D`, e o das 00h30 de D+1 não; 45 registros num dia dão páginas de 20, 20 e 5, total 45, do mais recente, mesmo com `porPagina=100`; o IP gravado no banco não aparece na consulta nem no CSV; sete filtros errados são 422 no campo certo, na consulta e na exportação, sem linha na trilha; a exportação leva os 45, com `text/csv`, o nome com o dia de Manaus, o BOM nos três primeiros bytes e uma linha com o filtro descrito, e com o paciente quando há; `=` e `@` no começo da célula saem protegidos; 10.000 registros exportam, 10.001 são recusados com a frase do limite e nenhuma linha; as pessoas vêm de toda a trilha, com quem só agiu em 2023, uma vez cada, com o nome mais recente, em ordem alfabética, e sem linha na trilha; e toda entidade declarada nas rotas do servidor está em `ENTIDADES_AUDITADAS`. `compartilhado/src/dominio/auditoria.test.ts`: cada campo do filtro, o identificador de quem chama, a descrição, o nome do arquivo às 23h30 de Manaus e o CSV sem IP e protegido. `src/servicos/api/exportacao.test.ts`: a rota e o CSV com o BOM. `src/servicos/mock/regrasInviolaveis.test.ts`: o filtro, o IP e as pessoas no mock. `src/publicacao.test.ts`: a tela 13 no pacote. | **O mock não registra a consulta**: os testes dele leem a trilha pelo `listar`. No servidor, registra.<br>**A lista de pessoas não entra na trilha**: são as opções do filtro, e não uma consulta; só a negativa entra.<br>**A ordem por `ocorridoEm` não tem índice próprio**: os índices da trilha são `(pacienteId, ocorridoEm)` e `usuarioId`. Sem filtro, o banco ordena a tabela inteira para cada página.<br>A marcação da tela 13 não tem teste de componente: pedir sem validar o filtro não derruba teste nenhum (quebra abaixo). A tela foi conferida no navegador com dados de teste locais. |
| **A tela 13 por extenso: a entidade com nome de gente, o paciente por busca, o CSV com a hora de Manaus, a ordem com índice** (item 17b; UC19) | `compartilhado/src/dominio/auditoria.ts`: `NOME_DA_ENTIDADE`, um nome para cada item de `ENTIDADES_AUDITADAS` (o tipo exige todos), e `nomeDaEntidade`, que devolve o nome técnico do que não está na lista; o filtro, a tabela e o CSV usam o nome, e o endereço e a API continuam com o técnico. `csvDaAuditoria`: a primeira coluna é "Data e hora (Manaus)" (`dataEHoraNaInstancia`, em `datas.ts`, DD/MM/AAAA HH:MM:SS) e a última, "Instante (UTC)". `src/app/coordenacao/BuscaDePaciente.tsx`: combobox do ARIA, com `pacientes.listar({ busca })` a partir de duas letras e até 20 sugestões (`sugestoesDePaciente.ts`); o nome do escolhido vem de `usarNomeDoPaciente`, a leitura da ficha da trilha de navegação, que agora não lê nada sem paciente. A migração `auditoria_ordem`: índice `(ocorridoEm DESC, id DESC)` em `registro_auditoria`. | `compartilhado/src/dominio/auditoria.test.ts`: toda entidade da lista com nome, sem nome repetido; o CSV com a hora de Manaus no começo, o instante em UTC no fim e a entidade por extenso. `datas.test.ts`: 03h30 em UTC é 23h30 do dia anterior em Manaus. `test/auditoria.test.ts`: o CSV pela API, com as duas datas e "Plano terapêutico", e a API com o nome técnico; o índice no catálogo. `sugestoesDePaciente.test.ts`: duas letras, 20 sugestões, as setas dando a volta, a região viva. `regrasInviolaveis.test.ts`: as onze colunas do CSV no mock. | **Cada busca de paciente entra na trilha**, como a lista da tela 4: é a leitura da lista de pacientes. O nome do escolhido é a leitura da ficha, e entra também.<br>A marcação da tela 13 não tem teste de componente: a tabela com o nome técnico não derruba teste (quebra abaixo). A busca foi conferida no navegador, pelo teclado. |
| **O relatório de evolução: só a equipe e a coordenação; só do plano vigente; com o registro no conselho de quem assina; o emitido é o texto canônico com o seu sha256, e não muda; toda operação na trilha** (item 18; UC09; regras 3, 4 e 6; documento clínico emitido) | `compartilhado/src/dominio/relatorio.ts`, o mesmo no mock, no servidor e na semente: `validarPedidoRelatorio` (o período em dias civis, com o fim nem antes do início nem depois de hoje; ao menos um objetivo; o destinatário de uma lista fechada; as considerações obrigatórias ao emitir e até 4.000 caracteres) e `montarConteudoRelatorio` (só o plano `VIGENTE`; as sessões encerradas, no dia de Manaus em que começaram; o objetivo de fora do plano recusado no campo; a família com a redação acessível e números em palavras, a equipe com a técnica e o percentual). `servidor/src/relatorios/`: `@Perfis('TERAPEUTA', 'COORDENADOR')` nas quatro rotas, e `exigirPacienteClinico` em cada uma, também ao abrir pelo id; a emissão confere o `registroConselho` de quem assina antes de montar; grava `conteudoEmitido` como o `jsonCanonico` do conteúdo e `hashConteudo` como o `resumoSha256` dele, que é o sha256 desse mesmo texto; `obter` lê o conteúdo do texto gravado, sem montar de novo. A prévia, a lista e a abertura declaram `LEITURA_AUTORIZADA`; a emissão, `CRIACAO`; todas com o paciente. Não há rota de editar nem de excluir, e os *triggers* da migração inicial recusam UPDATE e DELETE. A tela 10 usa a mesma validação antes de pedir e, sem plano vigente, só mostra a frase e os já emitidos; a 10b refaz o resumo no navegador. A impressão esconde a barra do topo, a trilha e os botões, e mantém o cabeçalho da folha (`src/index.css`). | `test/relatorios.test.ts`: professor, responsável e administrador negados nas quatro rotas, e o profissional de fora da equipe, inclusive ao abrir o relatório pelo id, cada negativa com uma linha e o paciente; sem registro no conselho, 409 e nada gravado, mas a prévia sai; sem plano vigente, nem prévia nem emissão; objetivo de outro paciente, 422 no campo; período invertido e no futuro, 422, e hoje vale; considerações vazias não emitem, 4.001 caracteres nem emitem nem pré-visualizam, 4.000 emitem; a sessão das 21h de Manaus no último dia entra, a das 00h30 do dia seguinte não; a família sem percentual nem a redação técnica; o hash é o sha256 do texto gravado, calculado à parte com o `crypto` do Node, e o `jsonCanonico` do que `obter` devolve é esse texto; uma sessão nova no período muda a prévia e não o emitido; UPDATE e DELETE recusados pelo *trigger*, e PUT, PATCH e DELETE são 404; a lista de um paciente não traz o relatório de outro; uma linha por operação, com o paciente; a recusa por validação não deixa linha. `compartilhado/src/dominio/relatorio.test.ts`: o pedido e a montagem. `regrasInviolaveis.test.ts`: o mock. `src/publicacao.test.ts`: as telas 10 e 10b, o botão da ficha e o cabeçalho da folha na impressão. | **O mock não registra a prévia**; o servidor registra.<br>**A conferência da tela 10b compara o que o servidor devolve com o resumo que ele mesmo devolve**: prova que o texto chegou como foi gravado, e só junto com o *trigger* prova que a gravação não mudou.<br>A marcação das telas 10 e 10b não tem teste de componente: a tela sem a conferência antes de pedir e sem a chave do paciente não derrubam teste (quebras abaixo). As duas foram conferidas no navegador com dados de teste locais, e a impressão, num PDF do próprio Chrome. |
| **Os indicadores da coordenação: só a coordenação; a janela em dias de Manaus; só o plano vigente gera alerta e revisão; paciente inativo fica fora; a escola com vínculo ATIVO; a ponte pelo registro da escola; conta e aponta, sem texto clínico** (item 19; UC18; regras 3 e 6) | `compartilhado/src/dominio/indicadores.ts`, o mesmo no mock e no servidor: `janelaPassada` e `janelaFutura` (dias civis de Manaus, hoje incluído), os rótulos com as duas pontas, `mediana` (nula com menos de três medidas), `sessoesDesdeORecorde`, `ordenarAlertas` (quem nunca teve sessão no topo; no consentimento, o que vence antes; empate pelo nome) e os quatro `alerta*`, que só alertam plano e objetivo do plano `VIGENTE`. Os limiares são os de `LIMIARES_ATENCAO`. `servidor/src/indicadores/`: `@Perfis('COORDENADOR')` nas quatro rotas; os números contados no banco (`count` e `groupBy`); os alertas calculados com o domínio sobre os pacientes ativos e paginados depois; a ponte pelo `registradaEm` da `OcorrenciaEscolar`, com a leitura do evento que ela gerou. Só `GET /api/indicadores/alertas/:motivo` declara `LEITURA_AUTORIZADA`: uma linha por chamada, sem paciente, com o motivo no detalhe, porque a coluna `idEntidade` é uuid. `resumo`, `sessoes-por-profissional` e `ponte-escola` declaram `@SemDadoDoPaciente` e não gravam leitura: só a negativa entra na trilha. A leitura de cada paciente fica no destino do alerta — plano, ficha ou evolução —, com o paciente. A tela 11 voltou à versão publicada, e a coordenação entra por ela. | `test/indicadores.test.ts`: profissional da clínica, responsável, professor e administrador negados nas quatro rotas, cada negativa com uma linha `ACESSO_NEGADO`; no banco vazio, `temDados` falso e tudo zero; a sessão das 00:00 de Manaus do primeiro dia entra, a das 23h30 do dia anterior e a em andamento não; o plano em rascunho não gera alerta nem revisão; a paciente inativa não conta em nada; quem nunca teve sessão vem no topo, pela última sessão encerrada, e a em andamento não conta como a última; no consentimento, o que vence antes, sem o revogado nem o da inativa; a escola só com vínculo ATIVO e consentimento vigente, e sai com o vínculo encerrado ou com a revogação; a janela e o tempo da ponte pelo registro, e não pelo fato; mediana nula com 2 leituras e 26 h com 3; aguardando sem recorte de tempo; nenhuma chave fora das de número, motivo, id e nome, e nenhum texto do banco; uma linha por chamada dos alertas, sem paciente, e nenhuma dos outros três; a coordenação abre o plano, a ficha e a evolução do alerta, e cada abertura fica na trilha com o paciente. `compartilhado/src/dominio/indicadores.test.ts`: a janela e os rótulos com a máquina em UTC, Tóquio e Manaus, a mediana, a ordem e os alertas. `regrasInviolaveis.test.ts`: o mock. `src/publicacao.test.ts`: a tela 11 e as quatro rotas no pacote. | **Limite de escala:** os alertas são calculados no servidor sobre todos os pacientes ativos, a cada chamada, e o objetivo parado lê os registros das sessões encerradas dos pacientes com plano vigente; a tela faz quatro chamadas, uma por grupo. Para a clínica do TCC, de dezenas de pacientes, cabe; com milhares, os alertas teriam de ser calculados em SQL ou guardados. Sem índice novo: `sessao.inicio`, `objetivo.dominadoEm` e `ocorrencia_escolar.registradaEm` não têm índice, e no volume do TCC a leitura sequencial basta.<br>**Cada abertura da tela 11 deixa quatro linhas na trilha**, uma por grupo de alertas.<br>**Duas camadas, cada uma sozinha sem teste no servidor:** o corte do plano vigente está na consulta e no domínio, e o consentimento revogado, no corte da consulta e no domínio; tirar só um dos dois não derruba teste do servidor (quebras abaixo), e o teste do domínio acusa o dele.<br>A tela 11 não tem teste de componente: a entrada da coordenação e o destino de cada alerta foram conferidos no navegador, com dados de teste locais. |
| **O agendamento: quem agenda é quem conduz; nada no passado nem além de 90 dias de Manaus; o banco recusa o mesmo horário e o mesmo paciente no mesmo dia; só o dono cancela, e só a agendada; só se inicia no dia; o número nasce no início, sem repetir e sem gastar com o cancelado; agendar e cancelar não contam como sessão** (item 19b; UC02 e UC10; regras 3 e 6) | `compartilhado/src/dominio/agenda.ts`, o mesmo no front, no mock e no servidor: `validarAgendamento`, `agendamentoPreenchido` (o horário no minuto, o local sem espaços nas pontas, o instante só com o fuso escrito), `instanteEmManaus`, `diaDoAgendamento`, `recusaDoInicio` e as mensagens de conflito. `encerradasEmOrdem` (`regras.ts`): só a encerrada, pelo número, em critério, evolução e relatório. `servidor/src/clinica/servico-sessoes-clinicas.ts`: `agendar` (alcance de `exigirPacienteClinico`, para quem pede), `cancelar` (dono, depois `updateMany` só da `AGENDADA`, com o paciente travado), `iniciar` (o paciente travado com `FOR NO KEY UPDATE`; o alvo lido depois da trava; `recusaDoInicio`; o número `max + 1`), `listarAgenda` (as do próprio profissional, `inicioDoDia` a `fimDaValidade`, pelo horário) e `listarProximas`. A migração `agendamento`: `numero` anulável; `sessao_numero_so_iniciada` (número e início juntos, só na que começou, número a partir de 1); `sessao_local_limite`; o índice único parcial `(pacienteId, numero)`; e os dois índices únicos parciais sobre `situacao = 'AGENDADA'` — `(profissionalId, inicioPrevistoEm)` e `(pacienteId, profissionalId, dia de Manaus)`. Trilha: agendar é `CRIACAO` com o paciente e o horário no detalhe; cancelar, `ALTERACAO` com `valorAnterior` `{"situacao":"AGENDADA"}`; iniciar a agendada ou retomar a pausada, `ALTERACAO` com a situação anterior (o interceptador aceita a ação vinda do serviço); a agenda, uma `LEITURA_AUTORIZADA` sem paciente, *"Agenda de {dia}: N."*; as próximas, uma com o paciente. | `test/agenda.test.ts`: responsável, administrador e profissional fora da equipe negados ao agendar, cada um com a linha `ACESSO_NEGADO`, e a do profissional com o paciente; a agendada nasce sem número nem início, com o local aparado, e a criação fica na trilha; passado, 91º dia, local vazio, local longo e sem horário recusados por campo, sem gravar nada, e o 90º dia às 23h30 aceito; o mesmo horário e o mesmo dia recusados com a mensagem no campo, e outro profissional da equipe aceito; os dois conflitos em corrida (`Promise.all`), um grava e o outro ouve o motivo; a borda das 23h30 de Manaus, nos dois sentidos; só o dono cancela (a equipe e a coordenação negadas, com o paciente); a cancelada libera o horário; cancelar duas vezes ou a iniciada, `CONFLITO`; a agenda só com as do profissional, no dia de Manaus, pelo horário, com a cancelada no lugar dela e a linha com o dia e o total; as próximas de hoje em diante, só agendadas, de toda a equipe; sem o id, o agendamento de hoje é iniciado, e não criado outro; outro dia e cancelado recusados; a pausada retomada com o mesmo número; o cancelado não gasta número; dois inícios ao mesmo tempo, números seguidos; o mesmo agendamento tocado duas vezes começa uma vez só; número repetido, agendada com número, iniciada sem número e local em branco recusados pelo banco; e, antes de qualquer sessão começar, agendar e cancelar não mexem nos indicadores (`temDados` falso), no "paciente sem sessão", na evolução, na prévia do relatório nem na ficha. `compartilhado/src/dominio/agenda.test.ts`: a validação e as horas de Manaus com a máquina em UTC, Tóquio e Manaus. `src/app/clinica/agendaDoDia.test.ts`: o botão de cada linha da agenda. `regrasInviolaveis.test.ts`: o mock. `src/publicacao.test.ts`: a agenda, o agendamento e o link da tela 12 no pacote, e a fila do offline fora dele. | **O banco em UTC.** O adaptador pg do Prisma manda o instante como relógio de UTC, sem o fuso, e o PostgreSQL o lê no fuso da sessão. O CI (postgres:17) e o Neon, pelo padrão, estão em UTC; o PostgreSQL embutido pegava o fuso da máquina (-04:00) e gravava cada instante 4 horas adiantado — consistente para o Prisma, mas o índice do dia de Manaus contava o dia de UTC. O embutido passou a subir com `TimeZone=UTC` (`test/apoio/banco.ts` e `scripts/banco.mjs`). O fuso do Neon não foi conferido daqui; o item 19c o fixou no próprio banco, na linha abaixo.<br>**O índice do mesmo horário compara o instante exato**: 14:00 e 14:30 do mesmo profissional convivem. Sobreposição de duração não existe no modelo (a sessão agendada não tem fim previsto).<br>**A tela 3 e a tela 5 não têm teste de componente:** o "Cancelar" só no agendamento de quem vai conduzir (tela 5) e o "Retomar" com o id da pausada (tela 7) foram conferidos no navegador, com dados de teste locais; o servidor recusa o resto.<br>O mock confere os dois conflitos sem índice, e não em corrida. |
| **O banco em UTC, gravado nele mesmo: toda sessão nova nasce com deslocamento zero, e a saúde recusa a que não nasce** (item 19c; regra 6 e as datas de toda a trilha) | A migração `fuso_do_banco`: um bloco `DO` que confere, com `pg_has_role(..., 'USAGE')`, que quem a aplica tem os privilégios do dono do banco e, só então, roda `ALTER DATABASE <banco atual> SET timezone TO 'UTC'`; quem não é dono é recusado antes de qualquer mudança. Vale pelo pooler, porque é o padrão do banco, e não opção de conexão nem `SET` por sessão. `GET /api/saude` lê `EXTRACT(TIMEZONE FROM now())` (`ServicoBanco.deslocamentoDaSessao`) e responde 503 com *"O banco de dados não está em UTC: os horários seriam gravados deslocados."*, sem dizer qual é o fuso. `conferirPapel` (`npm run conferir-papel`) mostra o fuso e o deslocamento da sessão do `sinctea_app`. | `test/fuso.test.ts`, num banco que nasce com o padrão em America/Manaus e é migrado por um dono que não é superusuário, como o `neondb_owner`: antes das migrações, a sessão nasce em -04:00; depois, toda conexão nova fica em UTC; o Prisma grava e lê as 23h30 de Manaus no instante que o SQL calcula com `extract(epoch)`, e o índice do mesmo dia de Manaus acerta a borda nos dois sentidos; quem não é dono é recusado e o banco fica como estava; a saúde responde 503 fora de UTC, sem o nome do fuso, do banco nem do papel, e 200 em UTC. `test/zerar.test.ts`: o item do fuso no `conferirPapel`. | **A sessão que já estava aberta continua com o fuso com que nasceu**: o padrão do banco vale para as sessões novas. Com o Neon já em UTC, nada muda; fora dele, a conexão antiga do pooler só se corrige ao ser reaberta, e a saúde aponta até lá.<br>O servidor de teste continua subindo com `TimeZone=UTC`, e `test/fuso.test.ts` passa sem ele (prova abaixo): o padrão do próprio banco vale sobre o do servidor.<br>A migração não muda tabela, coluna nem índice. |
| **Sem conexão, só os toques: a fila no aparelho guarda seis campos e nenhum texto clínico, envia em ordem e só tira o que o servidor confirmou; o reenvio não grava de novo; a recusa nunca some calada; o app guardado nunca guarda resposta da API** (item 22; `docs/07`, seção 3A; regras 3 e 6) | **Fila** (`src/fila/`): todo toque da tela 7 ganha no aparelho um UUID v7 e o instante (`gerarUuidV7`, `compartilhado/src/dominio/toque.ts`), é gravado no IndexedDB (`armazemIndexedDb`, só `id`, `usuarioId`, `sessaoId`, `objetivoId`, `resultado` e `ocorridoEm`, com o índice `[usuarioId, id]`) e só depois enviado. `criarFila`: um toque por vez, na ordem do id, dentro da trava da conta (Web Locks entre abas); falha de rede, 5xx, sessão de login vencida e limite de tentativas deixam o toque; a recusa definitiva (4xx) o tira e guarda o motivo na memória da aba, e `RecusasDaFila` o mostra nas telas 3 e 7; `desfazerUltimo` usa a mesma trava e nunca tira um toque a caminho. O envio corre ao abrir o app, ao voltar a conexão, ao voltar à aba e a cada 30 s. **Servidor** (`POST /api/sessoes/:id/registros`): o id e o instante do aparelho são opcionais; com eles, o registro é gravado com o id do aparelho; o mesmo id com o mesmo conteúdo (`mesmoToque`) devolve o gravado, sem gravar nem registrar de novo (`dispensarRegistro`); com outro conteúdo, `CONFLITO`; dois envios ao mesmo tempo, a chave primária decide. O instante não pode passar de agora nem ficar antes do início, com 5 minutos de tolerância (`erroDaIdentificacaoDoToque`). A sessão fica travada da leitura do maior `ordem` até a gravação: a ordem é a de chegada. **PWA**: o `sw.js` é gerado no build por `pwa/trabalhador.ts`, com a lista exata dos arquivos do app (HTML, JS, CSS, fontes, ícones e o manifesto); responde só por eles, só do cache, e nunca grava em tempo de execução. A versão nova espera o "Atualizar" (`src/pwa/versao.ts`, `AvisoDeVersao`), que espera a fila esvaziar. O servidor entrega `sw.js`, o manifesto e a página com `Cache-Control: no-cache`. A fonte passou do Google Fonts para o próprio pacote (`@fontsource/atkinson-hyperlegible`). | `test/toques.test.ts`: sem id, como antes; com id e instante, gravados os do aparelho; o reenvio devolve o mesmo registro, sem segunda linha nem segunda criação na trilha, mesmo depois de a sessão ser pausada; o mesmo id com outro resultado ou outro instante, `CONFLITO`; três envios simultâneos do mesmo id, um registro só; o instante no futuro ou antes do início recusado, e aceito dentro da tolerância nas duas pontas; id que não é UUID, recusado; cinco toques em sequência gravados na ordem de chegada, e não na do instante, e cinco ao mesmo tempo sem repetir ordem; outro profissional, a coordenação, o objetivo de outro plano e a sessão encerrada, recusados. `test/front.test.ts`: o tipo e o `no-cache` do `sw.js`, do manifesto e da página. `src/fila/fila.test.ts`, com o `fake-indexeddb`: a ordem, um por vez; a falha de rede deixa e o envio seguinte manda; a recusa sai e fica agrupada pelo motivo; a sessão vencida fica; cada conta só envia a sua; desfazer tira o último da sessão, e espera o que está a caminho; a fila sobrevive a fechar o app; no disco, só os seis campos. `compartilhado/src/dominio/toque.test.ts`: o UUID v7 crescente no mesmo milissegundo e com o relógio voltando, a tolerância e o mesmo toque. `src/publicacao.test.ts`: o manifesto e o tamanho real dos três ícones, o `sw.js` sem `/api`, sem gravação e com o `skipWaiting` só no pedido da tela, a lista com todos os arquivos do build, e a página sem o Google Fonts. | **O limite exato do offline:** só os toques do "Como foi esta tentativa?" funcionam sem conexão, e só com a tela da sessão já aberta. Iniciar, pausar, encerrar e a ocorrência ABC precisam de conexão e da fila vazia. Reabrir o app sem conexão abre pelo service worker, mas não registra: a sessão não tem cópia no aparelho, de propósito, e a tela diz que os toques guardados sobem quando a conexão voltar.<br>**A recusa fica na memória da aba**, e não no disco, que só guarda os seis campos: aparece nas telas 3 e 7 até a pessoa dar ciência, ou até fechar a aba.<br>**O toque guardado fica no aparelho depois de sair**, com seis campos e nenhum nome, e sobe quando a mesma conta entrar de novo naquele navegador; "Sair" com fila pede confirmação.<br>**As telas 3 e 7, o "Sair" e o aviso de versão não têm teste de componente:** a etiqueta, os bloqueios com o motivo, a confirmação de saída e a espera do "Atualizar" foram conferidos no navegador, com dados de teste locais.<br>O ícone é provisório: o "S" de SINCTEA, porque o logotipo ainda não existe (`scripts/gerar-icones.py`). |
| **"Esqueci minha senha" sem passar pela clínica: a resposta não diz se a conta existe; o link de recuperação vale 1 hora, uma vez, e derruba as sessões; os limites contados na trilha; o e-mail sai de `URL_PUBLICA`, sem dado de paciente; a falha do Resend nunca derruba a operação; a chave nunca aparece** (item 23; regra 6 e a minimização da LGPD) | **Recuperação** (`servidor/src/autenticacao/servico-recuperacao.ts`): `POST /api/auth/nova-senha` responde 202, sem corpo, sem olhar nada; o pedido só entra na fila no `finish` da resposta (`depoisDaResposta`), e a fila examina um por vez. A recusa pela origem vem antes de procurar a conta. Só a conta ativa, com perfil e com a senha definida (`ultimoAcessoEm`), recebe o link; os outros pedidos ficam na trilha como `ACESSO_NEGADO`, na entidade `RecuperacaoDeSenha`, sem ator — o de conta existente com a conta em `idEntidade`; o de e-mail sem conta com `idEntidade` nulo, sem o e-mail digitado, só com `ipOrigem`. Os limites são contados na própria trilha, e não em memória: 3 pedidos por conta e 10 por origem na última hora, qualquer que seja o resultado; 50 links gerados (`CRIACAO`) em 24 horas. `gerarAcessoInicial` com `RECUPERACAO`: 1 hora (`calcularExpiracaoRecuperacao`), sem autor, e apaga os links ainda não usados da conta. `concluirPrimeiroAcesso`: as sessões da conta caem, como antes; depois de `NOVA_SENHA` e de `RECUPERACAO`, vai a confirmação, sem esperar. Usado ou vencido, o link de recuperação responde *"Este link não vale mais. Peça outro em Esqueci minha senha."*. Migração `recuperacao_de_senha`: `RECUPERACAO` no enum `finalidade_acesso`; os CHECKs do item 8 já exigem o autor nulo e a ciência só na `NOVA_SENHA`. **E-mail** (`servidor/src/email/`): `ServicoEmail` escolhe ao subir — Resend, com `RESEND_API_KEY`, `EMAIL_REMETENTE` e `URL_PUBLICA`; memória, sem a chave e fora de produção; desligado, sem a chave em produção ou sem uma das outras duas, com o aviso no log. `linkPara` monta o link de `URL_PUBLICA`: o módulo nunca recebe o pedido. `transporteResend`: fetch com `AbortSignal.timeout` de 10 s; a chave numa closure, e não num campo; o corpo da resposta descartado sem ler; o log com o tipo da mensagem e o status, nunca o destinatário, o link ou o erro. `enviar` nunca lança. `mensagens.ts`: só o nome, para que serve, o link, a validade e o *"Se você não esperava este e-mail, ignore."*; a sigla, sem o nome por extenso, que diria o diagnóstico; o HTML escapado. Os links da clínica (telas 5 e 14) passam por `gerarEEnviarLink`, com o `envio` na resposta e o resultado no detalhe da trilha (`envioNaTrilha`). | `test/recuperacao.test.ts`, com o transporte de memória e o Express confiando no `X-Forwarded-For`: a mesma resposta — 202, sem corpo, os mesmos cabeçalhos — para a conta, a conta em maiúsculas, o e-mail sem conta, a conta desativada, a sem senha definida, o e-mail mal escrito e um número, e a resposta da conta que existe volta com o envio ainda preso; a trilha de cada um, sem o e-mail digitado em linha nenhuma; o link de 1 hora, sem autor; o anterior invalidado; o uso único e o vencido, com o texto da caixa; as duas sessões derrubadas, sem o aviso da clínica, e a confirmação com a data e a hora de Manaus; os três limites, e a volta depois da janela; 60 pedidos recusados no dia não impedem o envio, porque o teto conta os links gerados; o link de `URL_PUBLICA` com `Host`, `X-Forwarded-Host` e `Origin` forjados, no pedido e no link da administração; a equipe e a responsável recebendo os links por e-mail, a confirmação só depois de nova senha, e nenhum e-mail da responsável com o nome, o nascimento ou o id do paciente. `test/envio.test.ts`, com o Resend de mentira: o POST, o cabeçalho e o corpo; 5xx, tempo esgotado, 4xx e rede fora — a operação conclui, o link vale e a trilha registra a falha; a recuperação com o Resend fora; a chave em nenhum log (Nest, console, saída padrão e de erro), resposta ou linha da trilha. `test/email.test.ts`: o texto de cada e-mail, o escape, a sigla, os três modos e a chave fora do JSON e do `inspect` do serviço. `compartilhado/src/dominio/recuperacao.test.ts`, `src/componentes/LinkDePrimeiroAcesso.test.tsx` (enviado, falhou e desligado) e `src/publicacao.test.ts`. | **Nenhum e-mail de verdade saiu:** o Resend é de mentira nos testes, e a conferência no ar é do Lucas. *Enviado* quer dizer que o Resend aceitou: se ele aceitar e não entregar — spam, domínio sem verificação —, a tela diz *"Enviamos"*, e o *"Copiar link"* fica para isso.<br>**O tempo igual é estrutural, e não medido:** o teste prova que a resposta sai antes de o pedido ser examinado, e não mede os microssegundos até o `finish`.<br>**A origem é o IP que o proxy do Render põe** (`trust proxy` 1). Uma clínica inteira atrás do mesmo IP divide os 10 pedidos por hora.<br>**O teto conta só a recuperação:** os links da clínica e as confirmações também gastam a cota de 100 do Resend. Com as 50 recuperações do dia usadas, as 50 confirmações chegam ao limite, e o link da clínica naquele dia pode falhar — a tela, então, oferece o link.<br>**A fila é em memória:** reiniciar o servidor perde o pedido ainda não examinado, cuja resposta já saiu.<br>**O Host forjado não chega ao link porque o módulo de e-mail nunca recebe o pedido:** o teste confere o resultado, e não impede um caminho novo no futuro.<br>**As telas 1 e 23 não têm teste de componente:** o pedido, o e-mail mal escrito, o `?esqueci` e o *"Este link não vale mais"* foram conferidos no navegador, com dados de teste locais; o pacote leva os textos (`publicacao.test.ts`). |
| **A trilha de autonomia: a mesma resposta pela clínica e pela família; só o plano vigente; o texto como a equipe o gravou, byte a byte; nem domínio, nem redação técnica, nem percentual; a escola, a administração e quem não tem vínculo negados, e toda leitura e toda negativa na trilha com o paciente** (item 24; UC23, *Consultar a trilha de autonomia*; objetivo 5.6 do pré-projeto; regras 3, 4 e 6) | `compartilhado/src/dominio/trilha.ts`: `montarTrilha`, a mesma no mock e no servidor — só o plano `VIGENTE`; as habilidades são os objetivos `DOMINADO` com `dominadoEm`, do domínio mais recente para o mais antigo, com a redação acessível e o mês de Manaus (`mesCivilEm`); as estratégias são os cartões dos objetivos do plano vigente, por objetivo e na ordem em que foram escritos. A projeção é campo a campo, e o texto passa sem `trim`, sem `normalize` e sem acréscimo. `detalheDaTrilha` conta o que a trilha mostrou, sem copiar o texto. `servidor/src/trilha/`: `GET /api/pacientes/:id/trilha`, com `@Perfis('TERAPEUTA', 'COORDENADOR')` e `exigirPacienteClinico`; `GET /api/familia/filhos/:id/trilha`, com `@Perfis('RESPONSAVEL')` e `exigirPacienteDaFamilia` — qualquer responsável vinculado, legal ou não: ler não amplia o acesso de ninguém. A leitura do banco usa `select`: do objetivo, só o id, a redação acessível, a situação e a data do domínio. As duas rotas declaram a entidade `TrilhaAutonomia`, `LEITURA_AUTORIZADA` e o paciente do endereço; a negativa da marca da rota e a do alcance entram pelo filtro, com o paciente. Tela 26 (`src/app/TrilhaDeAutonomia.tsx` e `src/componentes/FolhaTrilha.tsx`): uma tela e uma folha nas duas áreas; a quebra de linha da equipe aparece (`whitespace-pre-line`); a impressão leva só a folha, com o título dela (`index.css`: `.folha-trilha` e `.so-no-papel`). | `test/trilha.test.ts`, num banco que começa vazio: a equipe lê só o plano vigente — um plano devolvido, gravado antes, com objetivo dominado e cartão, fica fora —, as habilidades do domínio mais recente para o mais antigo, com o mês de Manaus na borda (01/11 às 02h em UTC ainda é outubro), e os cartões por objetivo e na ordem em que foram escritos; a linha `LEITURA_AUTORIZADA` com a entidade, o paciente, a pessoa, o perfil e a contagem; a coordenação, a mãe (legal) e o avô (não legal) recebem a mesma resposta, cada um com a sua linha; o texto sai byte a byte, com acento combinado (NFD), quebra de linha e espaço no fim, comparado com o que está no banco; só as chaves do tipo, sem `descricaoTecnica`, domínio, percentual, nível de suporte, critério nem `dominadoEm`, nem os valores deles; sem plano vigente — o plano aguardando validação, com objetivo dominado e cartão, e o paciente sem plano —, as duas partes vazias, com a linha; 404 pelas duas portas; pela porta da clínica, o profissional fora da equipe, a mãe, a professora (com o cartão autorizado) e o administrador negados, e pela da família, a tia de outra criança, a equipe, a coordenação, a professora e o administrador, cada um com a linha `ACESSO_NEGADO` com o paciente e o motivo — o alcance para quem passa pela marca da rota, o perfil para quem não passa; sem sessão, 401. `compartilhado/src/dominio/trilha.test.ts`: a montagem, a ordem, o texto byte a byte, as chaves, o plano que não é o vigente, o `DOMINADO` sem a data, o mês de Manaus e as frases da tela. `src/servicos/mock/regrasInviolaveis.test.ts`: a família e a equipe leem a mesma trilha no mock, e a professora é negada nas duas portas, com a linha. `src/componentes/FolhaTrilha.test.tsx`: o cabeçalho, as duas partes pelo primeiro nome, o mês por extenso, a quebra de linha, os vazios e nenhum botão na folha. `src/publicacao.test.ts`: os textos, o botão da ficha, o link do painel e o cabeçalho e o título da folha no papel. | **A leitura do banco com `select` é defesa a mais:** se trouxesse a redação técnica, `montarTrilha` ainda a deixaria de fora, e nenhum teste cai (quebra abaixo). O que garante a resposta é a projeção.<br>**A folha impressa não é testada no navegador:** os testes leem o CSS do pacote. A impressão foi conferida no navegador, com as regras de `@media print` aplicadas na tela.<br>O empate de dois domínios no mesmo instante sai pelo id, ao contrário, e não tem teste.<br>*"Emitida em"* é o dia de Manaus do relógio do servidor, e não do aparelho.<br>O paciente inativo continua com a trilha legível pela equipe e pela família, como os objetivos da família. |
| **O relato da escola chega à clínica, e a leitura clínica é do profissional** (`docs/07`, seção 0, item 6; regras 3 e 6) | `servidor/src/clinica/servico-ocorrencias.ts`: os eventos da ficha passam por `exigirPacienteClinico`; os avisos, pelo mesmo `alcancaClinicamente`, de `alcance.ts`; só o evento da escola ainda sem leitura, registrado nos últimos sete dias. A leitura clínica confere o alcance, recusa o evento já lido e grava com a condição `leituraClinicaEm: null`, para que dois pedidos ao mesmo tempo não gravem duas. As três rotas declaram a auditoria. | `test/ocorrencias.test.ts`, num banco que começa vazio e com o caminho inteiro pelas rotas: o relato do professor aparece como aviso para a equipe e a coordenação, e não para o terapeuta de fora; na ficha, como evento preliminar com a origem; fora da equipe, a ficha e a leitura negam e a negativa fica com o paciente; professor e responsável são recusados nas três rotas; a leitura sai da lista de avisos e fica na ficha; a segunda leitura é conflito; quatro pedidos ao mesmo tempo gravam uma leitura e um registro; o aviso vale por sete dias; encerrado o acesso da escola, o relato continua na clínica. | **A lista de avisos atravessa pacientes**, e a trilha guarda quantos avisos saíram, sem dizer de quem — como a lista de pacientes.<br>**Duas barreiras na leitura, e cada uma sozinha segura a outra:** tirar a conferência do evento já lido não derruba teste nenhum, porque a trava da gravação recusa; tirar a trava só derruba o teste de corrida.<br>O registro de ocorrência na sessão continua fora do caminho principal. |
| **A versão publicada fala só com a API, e o mock não vai junto** (`docs/07`, seção 0, item 5) | `src/servicos/index.ts`: no build de produção, só a API, no `/api` do mesmo endereço. `vite.config.ts`, plugin `semMockNoPacote`: no build, o `./mock` vira um módulo vazio. `src/app/caminhoPrincipal.ts`: as telas fora do caminho principal saem das rotas e do menu, e as seções que dependem delas saem da ficha, da sessão, do painel da família e da fila de planos. A entrada de demonstração só existe com o mock. O servidor manda `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer` e `X-Frame-Options: DENY` em toda resposta, antes dos arquivos do front. | `src/publicacao.test.ts` roda o próprio build de produção e confere o pacote: fala com `/api`; não tem a senha de demonstração nem os personagens da semente; não tem a entrada de demonstração, a vitrine, nem um texto próprio de cada tela escondida; e, desde o item 21, não tem o aviso do ambiente. `servidor/test/front.test.ts`: os três cabeçalhos no `index.html`, num arquivo do front, na API e no 404, e sem `X-Powered-By`. | **O teste confere o pacote pelo texto.** Uma tela escondida que não tenha nenhum dos textos procurados passaria; a rota ausente se confere no navegador.<br>Os nomes do menu das telas escondidas continuam no pacote, filtrados em tempo de execução: o teste procura textos de dentro das telas, e não do menu.<br>O aviso do ambiente é conferido no pacote, e não em cada lugar onde aparece. |
| **Zerar o banco depois do ensaio, sem perder o papel** (`docs/07`, seção 0) | `servidor/src/comandos/zerar.ts`: recusa se quem conecta é o papel da aplicação ou não é o dono das tabelas; apaga e recria o esquema `public`; aplica as migrações; devolve ao papel os `GRANT` e o `ALTER DEFAULT PRIVILEGES` lidos do próprio `papel-aplicacao.exemplo.sql`, sem recriar o papel. A conferência do B3 (`conferirPapel`) roda como o papel e só lê; as duas tentativas são desfeitas. | `test/zerar.test.ts`: o papel nasce do modelo e grava dado e auditoria, como no ensaio; com a URL do papel, o zerar recusa e nada sai; com a do dono, o esquema volta com as 25 tabelas, as migrações versionadas e nenhum registro — nem a auditoria; o papel, com a mesma senha, passa na conferência e volta a gravar; a tabela de uma migração futura chega a ele; a conferência aponta o banco com uma migração a menos. | **O teste roda com um dono superusuário; no Neon, o dono não é.** O `DROP SCHEMA` pelo dono do banco é o que o próprio `prisma migrate reset` faz no Neon, mas o zerar ainda não rodou lá.<br>A conferência rodou no Neon em 17/10, como o `sinctea_app`, e passou inteira. |
| **A semente é a do mock, e só fictícia** | `servidor/prisma/semente.ts`, sobre `semente/dados.ts`, portado do mock. | `test/semente.test.ts`: a contagem de cada uma das 22 tabelas é a dos dados, e nenhuma está vazia; toda senha está em argon2id; o hash de cada relatório é o do conteúdo gravado; o resumo de cada termo confere com o consentimento gravado; todo e-mail é `.example`; nenhum token de convite é fixo; a semente se recusa sem senha e com usuário no banco. | A contagem vem dos mesmos dados que a semente grava: prova que nada se perdeu na gravação, e não que os dados estão certos. |
| **A dependência entre pacotes só vai num sentido** (`docs/01`, seção 1) | — | `src/arquitetura.test.ts`: `compartilhado/` não importa de `src/` nem de `servidor/`; `servidor/` não importa de `src/`; `src/` não importa de `servidor/` nem de `@prisma`. | Confere só o texto dos imports. Um import montado em tempo de execução (`import(variavel)`) passaria. |

### Quebras feitas no servidor

| Quebra | Testes que falharam |
|---|---|
| Migração sem o *trigger* de linha de `registro_auditoria` | 3: UPDATE e DELETE pelo cliente, os três por SQL cru, e a linha intacta |
| Migração sem o *trigger* de TRUNCATE de `relatorio_evolucao` | 2: os três por SQL cru e a linha intacta |
| Migração sem o CHECK de `nivelSuporte` | 1: *nivelSuporte 4 e recusado; 3 passa* |
| `servidor/` importando de `src/` por caminho relativo | 1 |
| `src/` importando de `servidor/` por caminho relativo | 1 |
| Chave composta `vinculo_escolar(consentimentoId, pacienteId)` rebaixada a simples | 1: *vinculo_escolar: o consentimento e do mesmo paciente* |
| Chave composta `ocorrencia_escolar(vinculoId, pacienteId, professorId)` rebaixada a simples | 1: *ocorrencia_escolar: o vinculo e do mesmo paciente e do mesmo professor* |
| Sem o *trigger* `registro_atividade_mesmo_paciente` | 1: *registro_atividade: o objetivo e do paciente da sessao* |
| Sem o *trigger* `plano_dono_fixo` | 1: *trocar o paciente do plano, o plano do objetivo ou o paciente da sessao e recusado* |
| Chave `vinculo_escolar(consentimentoId, pacienteId)` com `ON UPDATE CASCADE` | 1: *trocar o paciente de um consentimento com vinculo e recusado* |
| Chave `vinculo_escolar(conviteId, consentimentoId)` com `ON UPDATE CASCADE` | 1: *trocar o consentimento de um convite ja aceito e recusado* |
| Chave `ocorrencia_escolar(vinculoId, pacienteId, professorId)` com `ON UPDATE CASCADE` | 2: *trocar o paciente ou o professor de um vinculo com ocorrencia e recusado* e, por arrasto, o seguinte: a troca de professor passou, levou as ocorrências junto, e a ocorrência nova do teste seguinte já não encontrou o vínculo com o professor original |
| Chave `ocorrencia_comportamental(ocorrenciaEscolarId, pacienteId)` com `ON UPDATE CASCADE` | 1: *trocar o paciente de uma ocorrencia da escola que ja gerou evento comportamental e recusado* |
| Chave `ocorrencia_comportamental(sessaoId, pacienteId)` com `ON UPDATE CASCADE` | **0**: o *trigger* `sessao_dono_fixo` recusa a troca antes de a chave ser consultada |
| Papel da aplicação com `CREATE` no esquema | 1: *criar tabela e recusado: sem CREATE no esquema* |
| Papel da aplicação com `TRUNCATE` na auditoria | 1: *TRUNCATE e recusado por falta de privilegio* — o *trigger* de TRUNCATE ainda recusaria, mas com outra mensagem |
| Papel da aplicação dono da auditoria | 2: o de `TRUNCATE` e *desligar o trigger e recusado: o papel nao e dono da tabela* |
| Modelo do papel sem `ALTER DEFAULT PRIVILEGES` | 1: *toda tabela criada pelas migracoes da ao papel SELECT, INSERT, UPDATE e DELETE* |
| A guarda deixa passar perfil sem permissão | 1: *perfil sem permissao: 403, e a negativa entra na trilha com o paciente* |
| A guarda aceita rota sem declaração de auditoria | 1: *rota sem declaracao de auditoria nao responde* |
| O interceptador não registra a leitura | 2: a leitura autorizada e o dado que não sai sem registro |
| O interceptador grava o registro sem esperar a gravação | 1: *se o registro nao puder ser gravado, o dado nao sai*. **Passou na primeira vez:** a falha simulada estourava antes da espera. Com uma recusa de verdade do banco, que chega depois, o teste cai |
| O filtro não registra a negativa | 2: a troca de perfil negada e o perfil sem permissão |
| O login diz quando o e-mail não existe | 1: *a mesma recusa para e-mail inexistente, senha errada e conta desativada* |
| Sair não apaga a sessão do banco | 1 |
| Sessão vencida continua valendo | 1 |
| Cookie sem `HttpOnly` | 1 |
| O banco guarda o token, e não o resumo | 16: o CHECK do formato recusa a gravação, e quase tudo cai |
| Primeiro acesso sem a trava de uso único na gravação | 1: *dois pedidos ao mesmo tempo com o mesmo link: so um define a senha* |
| Limite de tentativas desligado, por e-mail e por IP | 4: os do e-mail e o do IP |
| Limite de tentativas só por e-mail, sem o do IP | 1: *por IP: 20 erradas, em e-mails diferentes, bloqueiam o IP* |
| `convidar` aceita responsável e professor | 1 |
| `convidar` não normaliza o e-mail | 2: o CHECK do banco recusa a maiúscula |
| O administrador tira o próprio perfil de administrador | 5: o primeiro teste tira, e os seguintes perdem quem administra |
| Desativar não encerra as sessões | 1 |
| Link novo não invalida o anterior | 1 |
| Dados profissionais sem conferir quem é profissional | 1: o responsável recebe erro do banco, e não a recusa |
| O filtro volta a depender da resposta para registrar a negativa | 1: *outro perfil e negado ao listar e ao convidar*. **Foi um defeito de verdade, achado por este teste:** a negativa do `convidar` não entrava na trilha |
| O terapeuta alcança qualquer paciente | 4 |
| O professor alcança dado clínico, só no alcance | **0**: a guarda de perfis recusa antes |
| A clínica sem a guarda de perfis, só com o alcance | 1: a lista de pacientes devolve vazio, e não recusa |
| Objetivo sem a validação da redação acessível (regra 4) | 1 |
| Cartão sem a validação do conteúdo | 1 |
| A negativa perde o paciente que o serviço conhece | 2 |
| A leitura e a escrita perdem o paciente que o controlador conhece | 4 |
| Qualquer um da equipe registra na sessão de outro | 1 |
| Quem escreveu o plano o valida | 1 |
| A clínica gera link para responsável que já definiu a senha | 1 |
| Encerrar não atualiza o medidor do objetivo | 1 |
| Domínio sem conferir o critério | 2 |
| Primeiro acesso aceita link vencido | 1: *link vencido: EXPIRADO, e nao define senha*. **Passou na primeira vez:** a trava da gravação também recusa link vencido, com outra mensagem. O teste passou a conferir a mensagem |
| O responsável não legal concede (regra 1) | 1: *responsavel nao legal tenta conceder* |
| Encerrar exige o responsável legal | 2: *o responsavel nao legal encerra* e, por arrasto, *revogar de novo* |
| Reemitir o convite sem exigir o responsável legal | 13: *reemitir o convite tambem amplia o acesso* e, por arrasto, doze: o convite que o pai gerou derrubou o da mãe, e a professora não chegou a entrar |
| O aceite sem conferir antes a situação do convite | 1: *usado uma vez*. A gravação ainda recusa, mas a tentativa não entra na trilha |
| O aceite sem `usadoEm: null` na gravação | **0**: a checagem anterior recusa antes; só uma corrida chegaria lá |
| O banco guarda um resumo que não é o do token | 16 |
| O convite reemitido dura 96 horas | 1. **Passou na primeira vez:** só o primeiro convite tinha a duração conferida. O teste passou a conferir os dois |
| O primeiro convite dura 96 horas | 1 |
| O e-mail da equipe aceita o convite | 5: *segundo aluno, mesmo e-mail* e, por arrasto, quatro seguintes |
| A senha errada do convite fora do limite de tentativas | 3: *a senha errada no convite conta no mesmo limite* e, por arrasto, dois: o aceite que devia ser bloqueado deu à professora um aluno a mais |
| A escola lê sem conferir o consentimento (regra 2) | 3: fora do escopo, revogado e vencido |
| A escola lê sem conferir o escopo | 1 |
| A redação técnica no cartão da escola (regra 3) | 1 |
| A redação técnica nos objetivos da família | 1 |
| A leitura da escola ignora a revogação (regra 5) | 1: *a leitura seguinte da escola ja e negada* |
| A leitura do cartão sem registro na trilha (regra 6) | 1 |
| A negativa da escola sem o paciente | 3 |
| A terapeuta cadastra escola | 1 |
| Outro professor corrige a ocorrência | 1 |
| A correção sem a versão anterior na trilha | 1 |
| O perfil volta a se chamar “Terapeuta” | 1 |
| Um texto da escola volta a dizer “terapeuta” | 1 |
| Convidar sem exigir a especialidade | 1 |
| A sessão sem a especialidade | 1 |
| A lista de pacientes sem a especialidade | 1 |
| O cliente não avisa a negativa | 1 |
| O cliente avisa também a negativa de entrar | 1 |
| A comparação ignora o perfil | 1 |
| Trocar o e-mail do responsável sem conferir antes o primeiro acesso, com a trava da gravação | **0**: a trava da gravação recusa, com a mesma mensagem |
| Trocar o e-mail do responsável sem a conferência e sem a trava | 2: *o e-mail já é o login* e, por arrasto, o seguinte, que achou o e-mail trocado |
| Editar o responsável com o registro inteiro no `valorAnterior` | 2 |
| Editar o responsável sem recusar o e-mail da equipe ou da escola | 1: o e-mail cai na recusa de outra pessoa, com a mensagem errada |
| Aceitar mudar quem responde legalmente | 2: *quem responde legalmente não se edita* e, por arrasto, o seguinte: o pedido recusado regravou o telefone |
| Editar o responsável sem o `valorAnterior` na trilha | 3 |
| Editar o responsável sem o alcance clínico | 2: o profissional de fora e, por arrasto, o nome que ele trocou |
| Editar o responsável sem o e-mail em minúsculas | 3: o CHECK do banco recusa a maiúscula |
| O link para nova senha sem `@Perfis('COORDENADOR')` na rota | **0**: o serviço confere de novo e recusa, com o paciente na trilha |
| O link para nova senha sem a conferência da coordenação no serviço | **0**: a rota recusa antes |
| O link para nova senha sem as duas | 2: *a equipe não gera* e, por arrasto, o seguinte, que achou o link que a terapeuta gerou |
| O link para nova senha sem exigir o motivo | 1 |
| A trilha sem o motivo | 1 |
| O link para nova senha sem quem o gerou | 3: o CHECK do banco recusa a gravação, e o uso e o aviso caem por arrasto |
| Usar o link não encerra as sessões | 1: *as duas sessões abertas antes deixam de valer* |
| A sessão sem o aviso | 1 |
| A ciência do aviso não fica gravada | 1 |
| O link para nova senha para quem ainda não definiu a senha | 2: *este link é recusado* e, por arrasto, o primeiro acesso do pai, cujo link o novo invalidou |
| A equipe gera link de primeiro acesso depois da senha definida | 2: o teste do item 3 e o deste item |
| A migração sem o CHECK do autor do link | 1 |
| A migração sem o CHECK da ciência depois do uso | 1 |
| O aviso sem dizer a pedido de quem | 1 |
| O aviso com a hora em UTC, e não a de Manaus | 1 |
| Sem o cabeçalho da aba, a sessão cai na vaga 1 | 2: *sem o cabeçalho, não há sessão* e *ler a lista não abre sessão* |
| Toda sessão abre na vaga 1 | 8 |
| Sem o limite de cinco: a sexta conta toma a última vaga | 2: a sexta conta e o link de primeiro acesso com as cinco ocupadas |
| Sair encerra todas as sessões da conta | 1: *sair numa vaga não derruba a outra* |
| Sair apaga o cookie de todas as vagas | 2: *sair numa vaga não derruba a outra* e a vaga liberada, que deixou de ser a primeira livre |
| A lista de contas abertas com o e-mail | 1 |
| A lista de contas abertas com a sessão vencida | 1. **Passou na primeira vez:** o teste só tinha um cookie inventado, que já fica de fora por não ter linha no banco. Entrou uma sessão de verdade, vencida |
| O cookie antigo fica | 1 |
| Entrar confere a senha antes de ver se há vaga | 1: a sexta conta com senha errada recebe 401, e não a recusa das vagas |
| O primeiro acesso gasta o link antes de ver se há vaga | 1: *com as cinco ocupadas, o link continua valendo* |
| Trocar de perfil vale para todas as sessões da conta | 1 |
| O front não manda o cabeçalho da aba | 2 |
| Entrar não guarda a vaga | 1 |
| Sair só esquece a vaga se o servidor responder | 1 |
| O servidor acrescenta objetivo em qualquer situação do plano | 1: *em validação, nada se edita; devolvido, volta a editar; vigente, nunca mais* |
| O mock acrescenta objetivo em qualquer situação do plano | 1 |
| O cartão da escola sem os escopos | 2: o cartão projetado e o de Sofia, com os dois escopos |
| O cartão da escola com todos os escopos, autorizados ou não | 1: o de Miguel, que só tem o do cartão |
| A autorização que não começou volta a dizer "Prazo terminado" | 2: a etiqueta dela e a de uma etiqueta por situação |
| A trilha administrativa sem o recorte de paciente | 1: *o administrador não recebe nenhum registro com paciente* — o link do responsável, que é `Usuario`, aparece |
| A trilha administrativa sem a lista de entidades | 5: a conferência defensiva recusa a página, e toda leitura da trilha cai |
| Só a conferência defensiva fora | **0**: a consulta já recorta |
| O IP na resposta da trilha | 1 |
| A coordenação também lê a trilha administrativa | 1: *quem não é administrador recebe a recusa* |
| Ler a trilha sem entrar na trilha | 3: a leitura, a paginação, que lê até haver mais de duas páginas, e o filtro de período, que conta a leitura |
| A trilha do mais antigo para o mais recente | 2 |
| A administração gera o link de nova senha do responsável | 1 |
| O link de nova senha da administração sem exigir o motivo | 1 |
| O link da administração sem quem o gerou | 2: o do professor e o da equipe, que viram primeiro acesso, sem aviso |
| O link de primeiro acesso, sem motivo, para a equipe que já definiu a senha | 1 |
| O link de nova senha para quem ainda não definiu a senha | 1 |
| A trilha do uso sem o nome de quem gerou o link | 3: o do professor, o da equipe e, por arrasto, a recusa da trilha, que usa a sessão nova da profissional |
| Mock: a exportação recortada por paciente sem o paciente | 1: o id do paciente aparece na trilha administrativa pelo texto |
| Mock: a trilha administrativa sem o recorte de paciente | 1 |
| Perfis sem o valor anterior | 1 |
| Perfis comparados pela ordem | 1, no compartilhado |
| Desativar sem o valor anterior | 2: a situação e, por arrasto, a contagem das versões anteriores de conta |
| Reativar sem o valor anterior | 1 |
| Dados profissionais sem o valor anterior | 2: o do dono e a contagem |
| Dados profissionais com o registro inteiro no valor anterior | 1 |
| O `senhaHash` na versão anterior da desativação | 3: a situação, a dos quatro campos e a de nenhuma senha na trilha |
| A escola da família com o nome na trilha administrativa | 1 |
| O filtro por pessoa traz a escola da família | 1 |
| Mock: a escola da família com o nome | 1 |
| Mock: perfis sem o valor anterior | 1 |
| O detalhe da troca de perfis com o nome interno | 1 |
| Os dados profissionais na entidade `Usuario` | 1 |
| O controlador registra a edição sem mudança | 2: a de perfis em outra ordem, do 13b, e a sem mudança, do 13c |
| Os perfis se gravam mesmo sem mudança | 1: a linha do banco muda de ordem |
| Os dados profissionais se gravam mesmo sem mudança | **0**: os mesmos valores não deixam rastro, e o registro já é dispensado |
| Domínio: o detalhe com o nome interno | 1, no compartilhado |
| Mock: o detalhe com o nome interno | 1 |
| Mock: os dados profissionais na entidade `Usuario` | 2: o do 13c e o do relatório, que confere o registro do conselho |
| Mock: perfis registrados sem mudança | 1 |
| Mock: dados profissionais registrados sem mudança | 1 |
| Atividade com objetivo de plano que não é vigente | 1 |
| Atividade com objetivo de outro paciente | 1: o *trigger* do banco ainda recusa, mas com erro 500, e não com o campo |
| O vídeo sem a validação do compartilhado | 2: o `javascript:` passa e, por arrasto, a lista da família, que ganha uma atividade a mais |
| A migração com índice comum, e não único | 5: o segundo registro, os quatro ao mesmo tempo, o índice no banco e, por arrasto, os dois do encerramento |
| O registro sem conferir que a atividade está ativa | 2: a atividade encerrada e o encerramento que chega junto |
| A lista da família segue o filtro pedido | 1 |
| Encerrar sem o alcance clínico | 7: o profissional de fora encerra, e os seguintes, por arrasto |
| A leitura da clínica sem o alcance | 1 |
| O registro sem o vínculo familiar | 3 |
| `GET /atividades/:id` sem `@Perfis` | **0**: o alcance clínico do serviço nega professor e administrador de novo |
| `GET /atividades/:id` sem `@Perfis` e sem o alcance clínico | 2 |
| O registro da família sem linha na trilha | 2 |
| O registro da família na trilha sem o paciente | 2 |
| Encerrar sem a condição na gravação | 1 |
| O dia do registro em UTC, e não em Manaus | 1. **Passou na primeira vez:** eram 16h40 em Manaus, e os dois dias coincidiam. O teste com o relógio fixo às 22h30 entrou |
| A observação da família sem limite | 1 |
| O desempenho sem conferência | 1: o banco recusa o valor fora do enum, mas com erro 500 |
| A leitura da família sem linha na trilha | 1 |
| O registro sem `FOR SHARE` na linha da atividade | 1. **Passou na primeira vez:** nenhum teste segurava a linha. O teste do encerramento em curso entrou, e derrubou a quebra nas três vezes em que ela rodou |
| O cartão vira link sem conferir o `https://` | 1 |
| O link do vídeo sem `rel` | 1 |
| Mock: a lista da família segue o filtro | 1 |
| Mock: dois registros no mesmo dia | 1 |
| Mock: objetivo de plano que não é vigente | 1 |
| O bloco da tela 15 de novo fora da versão publicada | 1: *leva as atividades de casa do item 15* |
| O `paraQue` com a redação técnica | 2: o do item 15, sem nada clínico para a família, e o do 15b |
| O objetivo inteiro na resposta, ao lado do `paraQue` | 2: os mesmos |
| O `paraQue` vazio | 1 |
| A lista sem o objetivo (uma rota sem o `paraQue`) | 3: a lista quebra com erro 500, e os testes que a leem caem juntos |
| O nome de quem lê, e não de quem registrou | 2 |
| O nome guardado na primeira leitura, como cópia | 1: o nome corrigido na rede de apoio não aparece |
| Sem o CHECK da frequência | 1 |
| Os passos sem o teto de 10 | 1 |
| O CHECK antigo dos passos mantido, sem o novo | 1: a recusa vem com o nome antigo, e o onze passa |
| O vídeo sem exigir `https://` | 1 |
| O vídeo sem o limite de 500 | 1 |
| O vídeo sem diferenciar maiúsculas | 1 |
| O título sem o mínimo | 1 |
| O título sem o máximo | 1 |
| Sem o CHECK da descrição | 1 |
| Sem o CHECK das dicas | 1 |
| Sem o CHECK da observação | 1 |
| O índice só de `atividadeId` mantido | 1 |
| Domínio: `HTTPS://` em maiúsculas aceito | 1, no compartilhado |
| Mock: o `paraQue` com a redação técnica | 1 |
| Mock: sem o nome de quem registrou | 1 |
| O registro de hoje no dia UTC | 1: às 22h30 de Manaus |
| Sempre *Você já registrou hoje.* | 2 |
| Qualquer registro conta como de hoje | 2 |
| O formulário mesmo com registro de hoje | 1 |
| O registro de hoje antes da encerrada | 1 |
| O nome sempre no histórico da tela 16 | 1 |
| O cartão sem "Para que serve" | 1 |
| "Para que serve" depois da descrição | 1 |
| A tela 9 sem quem registrou | **0**: a marcação da tela não tem teste de componente; conferida no navegador |
| A tela 16 mostra o formulário fora do `lugarDoRegistro` | **0**: idem; a decisão está em `lugarDoRegistro`, testada |
| A evolução sem o alcance clínico | 2: o profissional fora da equipe lê (os outros três a marca da rota ainda recusa), e o id inválido vira erro 500 |
| A leitura da evolução na trilha sem o paciente | 1 |
| A leitura da evolução na trilha sem o objetivo | 1 |
| A sessão em andamento entra na série | 2: a montagem no compartilhado e as séries pela API |
| A sessão sem o objetivo entra na série | 2: idem |
| A execução de atividade de outro objetivo entra | 2: idem |
| A atividade encerrada sai da casa | 1, pela API: a montagem não sabe da atividade, quem a deixava de fora era a consulta |
| A ocorrência da clínica entra na série da escola | 2: a montagem e as séries pela API |
| A casa leva a linha inteira | 3: duas na montagem e o "nada de texto livre" pela API, que pega a chave a mais |
| A escola leva a linha inteira | 3: idem |
| O servidor busca o texto da ocorrência, e a montagem o deixa passar | 1: o texto do relato aparece na resposta |
| `atingiuCriterio` sempre verdadeiro | 2: a montagem e a API |
| Confirmar fora do plano vigente | 1 |
| A confirmação sem a gravação condicional | 1: quatro 200 e quatro linhas. Rodada três vezes, caiu nas três; o código certo passou nas três |
| A confirmação sem reconferir o critério | 2: o critério não atingido e, por arrasto, a confirmação simultânea |
| Mock: confirmar fora do plano vigente | 1 |
| Mock: a evolução sem o alcance | 1 |
| A semana em UTC | 2: a do compartilhado e a do relógio fixo no domingo às 22h, pela API |
| O dia civil tratado como instante na semana | 1: a segunda-feira da casa cai no domingo, na semana anterior |
| O botão do domínio fora do plano vigente | 1 |
| A tela 8 e o botão da ficha de novo atrás do caminho principal | 1: *leva a evolução por objetivo do item 16* |
| A tela 8 ignora a situação do plano | 1, por tabela: o teste do pacote; com o vigente fixo, o build deixa a frase de fora. O `blocoDoDominio` segue certo |
| O rótulo do último ponto acima do topo do gráfico | 1 |
| A trilha aberta aos outros perfis | 2: os quatro perfis negados passam, e a lista de pessoas perde a negativa |
| O período em UTC | 1: o registro das 23h30 de Manaus cai no dia seguinte |
| O serviço obedece ao `porPagina` de quem pede | **0**: o controlador nem passa o `porPagina` ao serviço |
| A página de 100, no próprio serviço | 1 |
| Do mais antigo para o mais recente | 1 |
| O IP na projeção | 1 |
| Sem o limite da exportação | 1 |
| O limite recusa os 10.000 exatos | 1 |
| A consulta sem linha na trilha | 1 |
| A linha sem o paciente do filtro | 2: a da consulta e a da exportação |
| A exportação sem linha na trilha | 1 |
| O servidor sem a validação do filtro | 1: o identificador inválido vira erro 500, e o período em ISO passa |
| As pessoas com o nome mais antigo | 1 |
| As pessoas só dos 100 registros mais recentes | 1: quem só agiu em 2023 some |
| Uma rota de excluir registro | 1 |
| O CSV sem o BOM | 2: os bytes da exportação e o `montarCsv` no compartilhado |
| Entidade fora da lista aceita | 2: o servidor e o domínio |
| `ExecucaoAtividadeCasa` fora da lista | 2: a leitura das declarações das rotas e o domínio |
| O fim antes do início aceito | 2: idem |
| Identificador sem conferência | 2: idem |
| O arquivo com o dia em UTC | 1, no domínio: às 23h30 de Manaus |
| O CSV com a coluna do IP | 1, no domínio |
| O CSV sem a proteção contra fórmula | 3: a exportação, o CSV da trilha e o `celulaCsv` |
| Mock: sem a validação do filtro | 1 |
| Mock: com o IP | 1 |
| Mock: as pessoas sem conferir o perfil | 1 |
| O cliente sem o BOM (`text()`) | 1. **Achado antes da quebra:** a primeira versão usava `text()`, que descarta o BOM, e o teste novo do cliente acusou |
| O cliente lê o CSV como JSON | 1 |
| A tela 13 e o item do menu de novo atrás do caminho principal | 1: *leva o registro de auditoria do item 17* |
| A tela 13 pede sem validar o filtro | **0**: a marcação não tem teste de componente; a validação é a do domínio, testada, e a tela foi conferida no navegador |
| Entidade da lista sem nome por extenso | 1, no domínio (e o tipo também acusa) |
| O CSV com o nome técnico da entidade | 2: o CSV pela API e o do domínio |
| O CSV sem a hora de Manaus | 2: idem |
| O CSV sem o instante em UTC | 3: idem, e as onze colunas no mock |
| A hora no relógio UTC | 2: a hora de Manaus e o CSV, no domínio |
| A migração sem o índice da ordem | 1 |
| A tabela da tela 13 com o nome técnico | **0**: a marcação da tela não tem teste de componente; conferida no navegador |
| A busca a partir de uma letra | 2 |
| Cem sugestões | 1 |
| As setas sem dar a volta | 1 |
| O nome do paciente lido sem paciente no endereço | **0**: o hook não tem teste; leria a lista de pacientes a cada abertura da tela 13 |
| O plano em rascunho vira documento | 2: o domínio e o servidor (prévia e emissão) |
| Objetivo de fora do plano entra | 3: o domínio, o servidor e o mock |
| O dia da sessão em UTC | 2: a sessão das 21h de Manaus no último dia, no domínio e no servidor |
| A sessão em andamento entra | 1, no domínio. O servidor só lê as encerradas, e não acusa |
| A família lê a redação técnica (regra 4) | 4: o domínio, o servidor e dois no mock |
| A família lê percentual | 3: o domínio, o servidor e o mock |
| O período invertido passa | 2: o domínio e o servidor |
| O período no futuro passa | 2: idem |
| Emite sem considerações | 4: o domínio, o servidor, a trilha sem linha da recusa e o mock |
| Considerações até 40.000 | 2: o domínio e o servidor |
| Emite sem registro no conselho | 1 |
| Grava o JSON que não é o canônico | 1: o sha256 calculado à parte sobre o texto gravado |
| O resumo de outra coisa | 1: idem |
| `obter` monta o conteúdo de novo, em vez de ler o texto | 1: *uma sessao nova no periodo muda a previa, mas nao o emitido* |
| A marca da rota aceita todo perfil | **0**: a segunda camada, `exigirPacienteClinico`, recusa quem não é da clínica. Com as duas fora, em `obter`, 2 |
| A prévia sem o alcance do paciente | 1: o profissional de fora da equipe |
| `obter` sem o alcance do paciente | 1: idem, ao abrir pelo id. **Teste novo:** antes, o de fora da equipe só era tentado na prévia, na emissão e na lista |
| A lista de todos os pacientes | 1. **Teste novo:** nenhum conferia que a lista de um paciente não traz o relatório de outro |
| A prévia sem linha na trilha | 1 |
| A emissão na trilha sem o paciente | 1 |
| `obter` na trilha sem o paciente | 1 |
| O banco sem o *trigger* do emitido | 1 |
| Mock: emite sem registro no conselho | 1 |
| A ficha sem o botão "Emitir relatório" | 1: *leva o relatorio de evolucao do item 18*. **Teste reforçado:** o texto sozinho também é o botão da tela 10, e a primeira versão do teste não acusaria |
| As rotas do relatório de novo atrás do caminho principal | 1: idem |
| A impressão sem o cabeçalho da folha | 1. **Achado no navegador:** `header { display: none }` da impressão escondia também o cabeçalho da folha — paciente, período e destinatário saíam do PDF. Corrigido, e o teste entrou |
| A tela 10 sem a chave do paciente | **0**: a marcação não tem teste de componente. **Achado no navegador:** indo de um paciente a outro pelo endereço, os objetivos escolhidos (e as considerações) do primeiro iam no pedido do segundo; o servidor recusou o objetivo de outro paciente |
| A tela 10 pede sem a conferência do domínio | **0**: a marcação não tem teste de componente; o servidor recusa com a mesma validação |
| A janela sem contar hoje, um dia a mais para trás | 7: os rótulos e a janela, nos três fusos, e *a sessão das 23h30 do dia anterior*, no servidor. **Teste reforçado:** o servidor montava a borda com a própria janela do domínio, e a primeira rodada não acusou |
| O dia de hoje em UTC, e não em Manaus | 6, no domínio, com a máquina em UTC, Tóquio e Manaus. O servidor só acusaria entre 20h e meia-noite de Manaus |
| O rótulo sem as pontas | 6: o domínio, o servidor e dois no mock |
| A revisão do último dia fora da janela | 3, no domínio |
| Mediana com duas medidas | 2: o domínio e o servidor |
| Quem nunca teve sessão vai para o fim | 4: o domínio, dois no servidor e o mock |
| O consentimento na ordem dos outros | 2: o domínio e o servidor |
| Plano sem revisão em qualquer situação, no domínio | 2: o domínio e o mock. O servidor também corta na consulta, e não acusa |
| Objetivo parado em qualquer plano, no domínio | 1: o domínio. O servidor também corta na consulta, e não acusa |
| Sessões desde o primeiro recorde, e não o último | 1 |
| A marca da rota aceita o profissional da clínica | 1 |
| Paciente inativo em acompanhamento | 1 |
| Sessão em andamento conta como feita | 1 |
| Revisão de plano que não é vigente | 1 |
| Objetivo dominado de paciente inativo | 1 |
| A última sessão de qualquer situação | 2. **Teste reforçado:** sem a sessão em andamento do Caio, nenhum teste distinguia |
| Paciente inativo sem sessão | 2 |
| Consentimento de paciente inativo | 1 |
| O consentimento revogado no corte da consulta | **0**: o domínio (`consentimentoVencendo`) recusa o revogado |
| O plano sem revisão: a consulta sem o corte do vigente | **0**: o domínio recusa o plano que não é vigente |
| A escola sem vínculo conta | 1 |
| A escola com vínculo ENCERRADO conta | 1 |
| A escola com consentimento revogado conta | 1. **Teste reforçado:** o revogado do teste não tinha vínculo, e a primeira rodada não acusou |
| O tempo até a leitura contado de quando aconteceu | 1 |
| A janela da ponte por quando aconteceu | 1. **Teste reforçado:** a ocorrência de 25 dias aconteceu há 35 |
| Aguardando leitura com o recorte de 30 dias | 1 |
| Sessões por profissional com quem não atende | 1: a coordenação e a administração apareciam com zero |
| Sessões por profissional com a em andamento | 1 |
| Os alertas sem linha na trilha | 1 |
| A linha dos alertas com o paciente | 1 |
| O resumo grava leitura | 1 |
| O alerta leva texto clínico | 2: as chaves e o próprio alerta |
| Os alertas sem ordenar | 3 |
| `temDados` sempre verdadeiro | 1 |
| Mock: a escola sem vínculo ATIVO conta | 1 |
| Mock: revisão de plano que não é vigente | **0**: o mock não tem teste da contagem de revisões; o servidor tem |
| Mock: a ponte pelo fato, e não pelo registro | **0**: nos dados do mock, o fato e o registro são o mesmo instante; o servidor tem o teste |
| A tela 11 de novo fora da versão publicada | 1: *leva os indicadores do item 19* |
| A coordenação entra de novo pela fila de planos | **0**: a entrada do perfil não tem teste; conferida no navegador |
| O alerta de plano leva à ficha, e não ao plano | **0**: o destino do alerta não tem teste de componente; conferido no navegador |
| Agendar no passado, no domínio | 2: o domínio e o servidor |
| O limite em 91 dias | 5: o domínio, nos três fusos, e o servidor |
| Local vazio aceito | 2 |
| Local sem limite de tamanho | 2: o domínio; no servidor, o CHECK `sessao_local_limite` recusa, e a resposta deixa de ser 422 |
| O dia do agendamento em UTC | 11: o domínio nos três fusos, o servidor, a agenda da tela 3 e o mock |
| O agendamento se inicia em qualquer dia | 5: o domínio, nos três fusos, e o servidor |
| O cancelado ouve "já foi encerrada" | 2 |
| O horário não vai ao minuto | 4: o domínio e três no servidor. **Teste reforçado:** a primeira rodada só o domínio acusou; o servidor ganhou o pedido com 30 segundos, recusado como o mesmo horário |
| A ordem das sessões leva a que não foi encerrada | 8: critério, evolução e relatório, no domínio e no servidor |
| O instante sem o fuso escrito | 2. **Teste reforçado:** a primeira rodada só o domínio acusou; o servidor ganhou o pedido sem fuso |
| Agendar sem conferir o alcance | 2 |
| Agendar sem a validação do domínio | 1 |
| A agenda de todos os profissionais | 1 |
| A agenda no dia de UTC | 1 |
| A agenda fora de ordem | 1. **Teste reforçado antes da rodada:** nenhum dia tinha duas sessões do mesmo profissional |
| As próximas com a cancelada e a iniciada | 1 |
| Cancelar sem conferir o dono | 1 |
| Cancelar em qualquer situação | 1 |
| Cancelar sem o valor anterior | 1 |
| Iniciar sem travar o paciente | 1: os dois inícios ao mesmo tempo |
| O número de volta a `count + 1` | 3 |
| Sem o id, o agendamento de hoje ignorado | 1 |
| Iniciar sem a recusa do dia e do cancelado | 1 |
| A agendada começa sem número | 2: o CHECK recusa |
| A trilha do início sempre como criação | 3 |
| A agenda sem o dia e o total na trilha | 2 |
| `temDados` conta o agendamento | 1 |
| Todo conflito vira "mesmo horário" | 5 |
| A pausada retomada como se fosse agendada | 1 |
| Migração sem o índice do mesmo horário | 5 |
| Migração sem o índice do mesmo dia | 5 |
| O índice do mesmo dia em UTC | 2: a borda das 23h30 |
| O índice do mesmo horário sem ser parcial | 1: o cancelado não libera o horário |
| Migração sem o número único por paciente | 1 |
| Migração sem o CHECK do número | 1 |
| Migração sem o CHECK do local | 1 |
| Mock: sem o conflito do mesmo horário | 1 |
| Mock: o cancelado gasta número | 1 |
| Mock: sem o id, o agendamento de hoje ignorado | 1 |
| Mock: só o dono cancela | 1 |
| Mock: `temDados` conta o agendamento | **0**: os dados do mock sempre têm sessão iniciada; o servidor tem o teste |
| A agendada de dia passado oferece "Iniciar" | 1 |
| A cancelada oferece "Cancelar" | 1 |
| A agenda de novo fora da versão publicada | 1: *leva a agenda e o agendamento do item 19b* |
| A fila do offline na versão publicada | 1 |
| O link da tela 12 de novo só no desenvolvimento | 1 |
| Tela 5: "Cancelar" no agendamento de outro profissional | **0**: a tela não tem teste de componente; conferido no navegador, e o servidor recusa com a negativa na trilha |
| Tela 7: "Retomar" sem o id da pausada | **0**: a tela não tem teste de componente; conferido no navegador. Era o comportamento de antes do item: retomar criava outra sessão |
| Sem a migração `fuso_do_banco` | 3: as conexões novas continuam em -04:00, o instante sai deslocado e a recusa ao intruso não acontece |
| A migração sem conferir o dono | 1: o intruso ouve o erro do PostgreSQL, e não o da migração |
| A migração com `SET` só na própria sessão | 3 |
| A saúde sem conferir o deslocamento | 1 |
| A saúde só recusa deslocamento positivo | 1: Manaus é negativo |
| A saúde diz o deslocamento no motivo | 1 |
| O `conferir-papel` sem o fuso | 1 |
| O resumo da tela 3 conta a cancelada | 1 |
| **Prova, e não quebra:** o teste do fuso sem o `TimeZone=UTC` do servidor de teste | Passa: os 6 testes, com o servidor de teste no fuso da máquina |
| O instante do toque no futuro aceito | 2: o domínio e o servidor |
| O instante antes do início da sessão aceito | 2: o domínio e o servidor |
| Sem tolerância de relógio | 4: o domínio e três no servidor. **Teste reforçado:** o teste do domínio usava a própria constante, e só o servidor acusava; agora ele confere os 5 minutos |
| O mesmo toque sem conferir o instante | 2 |
| O mesmo toque sem conferir o resultado | 2 |
| O UUID v7 sem o contador do mesmo milissegundo | 2, no domínio |
| O reenvio sem a consulta antes de gravar, só com a chave primária | 1: o reenvio depois de a sessão ser pausada |
| O reenvio grava outra criação na trilha | 2 |
| O id do aparelho ignorado | 6 |
| Sem a trava da sessão | 1: os cinco toques ao mesmo tempo repetiam a ordem |
| O instante do aparelho ignorado | 4 |
| Sem validar o id e o instante | 1 |
| Outro conteúdo com o mesmo id tratado como reenvio | 1 |
| O reenvio só com a sessão em andamento | 1 |
| Fila: a recusa definitiva fica na fila | 1 |
| Fila: a falha de rede tira o toque da fila | 3 |
| Fila: sem a trava | 1: desfazer tirava da fila o toque a caminho |
| Fila: sem separar por conta | 1 |
| Fila: grava o objeto inteiro | 1: só os seis campos |
| Fila: desfazer tira o primeiro, e não o último | 1 |
| Fila: envia o último primeiro | 6 |
| O sw guarda as respostas | 1 |
| O sw com rota para /api | 1 |
| A versão nova assume na instalação | 1 |
| O manifesto sem o ícone maskable | 1 |
| O Google Fonts de volta | 1 |
| O `sw.js` sem `no-cache` no servidor | 1 |
| Tela 7: o toque direto no servidor, sem a fila | **0**: a tela não tem teste de componente; conferida no navegador, com os cinco toques sem conexão subindo uma vez cada |
| Tela 7: encerrar com toque na fila | **0**: idem; os bloqueios com o motivo conferidos no navegador |
| "Sair" sem confirmar com fila | **0**: idem; a confirmação conferida no navegador |
| "Atualizar" sem esperar a fila | **0**: o aviso de versão não tem teste de componente; a atualização foi conferida no navegador, sem fila |
| "Esqueci minha senha": o pedido examinado antes da resposta, e a resposta esperando por ele | 9: *a mesma resposta*, pelo tempo limite, e por arrasto os outros oito, com a fila presa no envio que o teste segura |
| O e-mail sem conta guardado na trilha | 1 |
| A conta desativada recebe o link | 2: o e-mail que não devia sair e a linha da trilha |
| A conta que ainda não definiu a senha recebe o link | 2: idem |
| Sem o limite por conta | 1 |
| Sem o limite por origem | 1 |
| Sem o teto da clínica | 1 |
| O teto contado por todo pedido, e não pelos links gerados | 1. **Passou na primeira vez:** nenhum teste tinha recusas bastantes no dia. **Teste reforçado:** 60 pedidos recusados no dia não impedem o envio |
| As janelas dos limites sem o fim no agora | 2: os 50 links do teste do teto, gravados no futuro, passam a contar para os pedidos seguintes |
| O link de recuperação com 72 horas | 1 |
| A recuperação sem invalidar os links anteriores | 1 |
| A recuperação sem derrubar as sessões | 1 |
| O link de recuperação usado ou vencido com o texto do primeiro acesso | 2 |
| O link usado sem a finalidade | 3: os dois de recuperação e o do primeiro acesso |
| Sem o e-mail de confirmação | 3: a recuperação, a equipe e a responsável |
| A confirmação também depois do primeiro acesso | 2: a equipe e a responsável |
| A data e a hora do e-mail em UTC, e não em Manaus | 6: quatro do conteúdo e dois da recuperação |
| O e-mail com o nome do sistema por extenso | 2 |
| O HTML sem escapar o nome | 1 |
| O e-mail do responsável com o nome do paciente | 1 |
| `URL_PUBLICA` ignorada: o link sai do endereço de desenvolvimento | 3: o link de 1 hora e os dois com o Host forjado |
| Sem a chave em produção, a memória no lugar do envio desligado | 1 |
| A chave guardada como campo do serviço | 1 |
| O corpo da resposta do Resend no log | 2: o unitário e o de nenhum log com a chave |
| A mensagem do erro de rede no log | 2: idem |
| O 5xx do Resend derruba a operação | 6 |
| Sem o tempo limite | 3 |
| O envio do link sem o resultado na trilha | 2 |
| A migração sem o valor `RECUPERACAO` | 11 |
| Telas 5 e 14: o link sem dizer que foi por e-mail | 2 |
| Tela 1: sem o pedido, que volta à ajuda | 1: o pacote sem os textos do item 23 |
| Tela 23: o link de recuperação que não vale mais com o texto do primeiro acesso | **0**: a tela não tem teste de componente, e o texto continua no pacote; conferida no navegador, com o link usado e o vencido |
| Trilha (servidor): o plano sem o filtro de `VIGENTE` | 2: o plano devolvido, gravado antes, toma o lugar do vigente, e a resposta perde as habilidades e o texto |
| Trilha (servidor): a porta da clínica sem o alcance | 3: o profissional fora da equipe lê, o motivo da negativa, e o id que não existe deixa de ser 404 |
| Trilha (servidor): a porta da família sem o vínculo | 3: a tia de outra criança lê, o motivo, e o 404 |
| Trilha (servidor): a porta da família com o alcance da clínica | 5: a mãe e o avô negados, e por arrasto o texto, as chaves e o paciente sem plano |
| Trilha (servidor): a leitura do banco traz a redação técnica, o domínio e o percentual | **0**: `montarTrilha` projeta campo a campo, e nada disso chega à resposta. O `select` é defesa a mais; a garantia é a projeção (quebra *o objetivo inteiro na habilidade*, abaixo) |
| Trilha (servidor): a porta da clínica aberta à família, à escola e à administração | 1: o motivo. O alcance ainda nega os três, com o paciente, mas como *"Paciente fora do alcance do perfil."* |
| Trilha (servidor): a porta da família sem a marca do perfil | 1: idem, pelo vínculo: *"Responsável não vinculado ao paciente."* |
| Trilha (servidor): a linha da leitura sem o paciente | 5: as leituras e as negativas pela marca da rota, que tiram o paciente do endereço |
| Trilha (servidor): a linha com a entidade `Paciente` | 4 |
| Trilha (servidor): a leitura sem linha na trilha | 3 |
| Trilha (servidor): o detalhe da linha copia a resposta | 2 |
| `TrilhaAutonomia` fora das entidades auditadas | 1: toda entidade declarada nas rotas está na lista |
| Trilha (domínio): o plano que não é o vigente entra | 1 no compartilhado; 0 no servidor, que já busca só o vigente |
| Trilha (domínio): o objetivo em aquisição entra nas habilidades | 3 no compartilhado e 2 no servidor |
| Trilha (domínio): o `DOMINADO` sem a data do domínio entra | 3 no compartilhado; 0 no servidor, que não tem esse dado: só a confirmação do domínio escreve o `DOMINADO`, e com a data |
| Trilha (domínio): as habilidades do mais antigo para o mais recente | 2 no compartilhado e 2 no servidor |
| Trilha (domínio): a redação acessível aparada (`trim`) | 2 e 2 |
| Trilha (domínio): a redação acessível normalizada (NFC) | 2 e 2 |
| Trilha (domínio): a redação acessível completada com ponto final | 2 e 2 |
| Trilha (domínio): o objetivo inteiro na habilidade | 2 e 2: as chaves do tipo, e a redação técnica não está nelas |
| Trilha (domínio): os cartões de plano que não é o vigente | 1 no compartilhado; 0 no servidor, que já busca só o vigente |
| Trilha (domínio): os cartões em ordem inversa | 1 e 2 |
| Trilha (domínio): o mês do domínio em UTC, e não em Manaus | 2 e 1: 01/11 às 02h em UTC ainda é outubro em Manaus |
| Trilha (mock): a porta da clínica sem o alcance | 1: a professora lê |
| Trilha (mock): a porta da família sem o vínculo | 1: idem |
| Tela 26: a quebra de linha da equipe some | 1 |
| Tela 26: a folha sem o subtítulo fixo | 1 |
| Tela 26: a folha sem a data em que foi emitida | 1 |
| Tela 26: o "Imprimir" dentro da folha | 1 |
| Tela 5: a ficha sem o botão da trilha | 1: o pacote sem o botão |
| Tela 15: o painel da família sem o link da trilha | 1: o pacote sem o link |
| Impressão: o cabeçalho da folha da trilha some do papel | 1 |
| Impressão: o título da folha da trilha não vai para o papel | 1. **Passou na primeira vez:** a conferência do pacote não olhava a classe `.so-no-papel`. **Teste reforçado:** a regra do papel e a da tela |
| Impressão: o título da folha da trilha também na tela | 1, depois do reforço |
| Editar objetivo em qualquer situação do plano | 1 |
| Editar as datas em qualquer situação do plano | 1 |
| A edição sem a validação da regra 4 | 1 |
| O registro inteiro no `valorAnterior` | 3 |
| Sem mudança, a edição entra na trilha mesmo assim | 1 |
| A edição sem o `valorAnterior` na trilha | 3 |
| Encerrar sem exigir a evolução | 1: o banco ainda recusa, pelo CHECK, mas com erro 500, e não com o motivo |
| A migração sem o CHECK da evolução | 1 |
| A evolução copiada para a trilha | 1 |
| A evolução fora da resposta | 2 |
| A ocorrência na sessão sem exigir quem conduz | 1 |
| A ocorrência na sessão como evento preliminar | 1 |
| A ocorrência na sessão sem o paciente na trilha | 1 |
| Os eventos da ficha sem conferir o alcance (regra 3) | 1 |
| Os avisos sem o filtro de alcance | 1: o terapeuta de fora passa a ver o aviso, com o nome do paciente |
| Os avisos com os eventos já lidos | 2 |
| Os avisos sem a janela de sete dias | 1 |
| A leitura clínica sem conferir o alcance | 1 |
| A leitura clínica sem conferir o evento já lido | **0**: a trava da gravação recusa a segunda leitura |
| A leitura clínica sem a trava da gravação | 1: *quatro pedidos ao mesmo tempo*. **Passou na primeira vez:** a conferência anterior segurava a segunda leitura feita em sequência. O teste de corrida entrou, e derrubou a quebra nas três vezes em que ela rodou |
| A leitura clínica sem o paciente na trilha (regra 6) | 1 |
| A lista de avisos sem registro da consulta | 1 |
| O painel do terapeuta de novo fora da versão publicada | 1: *leva o ciclo clinica–escola do item 6* |
| O build sem o plugin que tira o mock | 1: *nao leva o mock* |
| Zerar sem devolver os privilégios ao papel | 2: a conferência e a tabela futura |
| Zerar sem conferir quem é o dono | 1: o papel chega ao `DROP SCHEMA`, recusado pelo banco com outra mensagem |
| Os privilégios sem o `ALTER DEFAULT PRIVILEGES` | 2 |
| A conferência sem comparar as migrações | 1. **Passou na primeira vez:** nenhum teste tinha um banco atrasado. O teste entrou |
| A escolha da implementação volta a depender só de `VITE_API_URL` | 3: o mock, a entrada de demonstração e as telas escondidas voltam ao pacote |
| Todas as telas no caminho principal | 2: as telas escondidas e, por arrasto, a entrada de demonstração, que só some pela mesma condição |
| A entrada de demonstração sem a condição | 2: a entrada e, por arrasto, o mock — o bloco cita a senha de demonstração |
| A API sem `/api` como endereço padrão | 1 |
| Sem `X-Frame-Options` | 1 |
| Os arquivos do front registrados antes dos cabeçalhos | 1: o `index.html` e o arquivo do front saem sem eles |
| `src/` importando `@prisma/client`, `@prisma/adapter-pg`, `prisma/config` ou `@sinctea/servidor` | 1 em cada caso. **A de `@prisma/client` passou na primeira vez**: a expressão regular exigia uma barra depois de `@prisma/`. Corrigida, as quatro falham |

Cada quebra foi desfeita depois de rodar, e a migração ou o modelo do papel voltou idêntico, byte a
byte. Como cada execução cria um banco do zero, alterar a migração vale para o
teste seguinte sem tocar em banco nenhum já existente.

---

## 8. Verificação automática (item 25)

Em 28/11/2026, as metas de validação do pré-projeto (`docs/08`) viraram
verificações que rodam a cada push, no CI. Os números abaixo são do run
46169981439 do workflow Publicar, no commit `7c36e3b`, com os três jobs verdes
(`verificar`, `navegador` e `migrar`). Os relatórios completos ficam como
artefatos do run: `cobertura` e `navegador` (Playwright e Lighthouse).

### 8.1 Acessibilidade — meta: nenhuma violação crítica ou séria (WCAG 2.2 AA)

O axe-core 4.14 (`@axe-core/playwright` 4.14.0, Playwright 1.65.1, Chromium), com
as tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa` e `wcag22aa`, sobre o pacote de
produção servido pelo Nest de produção (`NODE_ENV=production`), num banco
descartável do próprio job, migrado e semeado com os dados fictícios da semente
(`verificacao/servidor.mjs`). A senha das contas fictícias é sorteada a cada
execução e não é impressa; o Neon não entra, e o job não tem segredo nenhum.

| Perfil | O que passa pelo axe |
|---|---|
| Sem conta | Entrar; entrar com "Esqueci minha senha" aberto; convite válido e convite que não existe; primeiro acesso válido e link que não existe; `/sobre` |
| Profissional da clínica | Painel, pacientes, cadastrar paciente, ficha, plano, sessão a iniciar e sessão em andamento, evolução, atividades, relatório, relatório emitido, trilha de autonomia, perfil e ajuda; o menu aberto |
| Coordenação | Indicadores, validar planos, auditoria, perfil e ajuda; o menu aberto |
| Administração | Usuários, trilha administrativa e perfil; o menu aberto |
| Família | Painel, autorizar a escola, atividade de casa, trilha de autonomia, perfil e ajuda; o menu aberto |
| Escola | Meus alunos, cartão de estratégias, registrar ocorrência, perfil e ajuda; o menu aberto |

Cada perfil passa em quatro variantes: 1280 px e 375 px, cada uma sem e com
"Alto contraste" e "Texto maior" ligados. São as 28 rotas do produto (as 3 de
acesso e as 25 de `/app`), mais `/sobre`.

**Resultado: 180 varreduras, nenhuma violação de impacto nenhum** — nem crítica
nem séria, que reprovam o CI, nem moderada ou menor, que ficariam no relatório.

**Teclado**, cinco testes, sem clique: o "Pular para o conteúdo" é o primeiro foco,
na entrada e no app, e leva o foco ao conteúdo; o menu abre pelo teclado, prende o
foco em 40 Tab e 40 Shift+Tab, e devolve o foco ao botão pelo Esc e pelo botão de
fechar; entrar, registrar um toque — do painel, pelo menu, até o registro no
servidor — e autorizar o acesso da escola, até o convite, vão até o fim só com
Tab, Shift+Tab, Enter, Espaço, setas, Esc e digitação.

**Corrigido:** o "Pular para o conteúdo" não funcionava em tela nenhuma. Com o
HashRouter, o `href="#conteudo"` trocava a rota — o `#conteudo` virava o endereço
de uma tela que não existe, o app voltava ao início e o foco caía no corpo da
página. `src/ui/PularParaOConteudo.tsx`, nos dois layouts, só move o foco ao
`<main>`. O axe não acusava: o link e o alvo existem; só o teclado mostrou.

**O que esta verificação não prova.** O axe acha a parte da WCAG que se confere
por máquina; a adequação do texto alternativo, a ordem de leitura com sentido e a
carga cognitiva continuam com a avaliação humana (`docs/08`, objetivo 5.9). Só o
Chromium. Nenhum leitor de tela de verdade. O axe vê o estado carregado de cada
tela, com o menu aberto à parte; mensagens de erro de formulário, confirmações e a
gaveta de cada etapa não passam todas por ele. O zoom de 400% e a largura de 320 px
(reflow) não foram medidos; 375 px foi.

### 8.2 Cobertura — meta: 60% ou mais nas regras críticas

O vitest 3.2 com o provedor v8 (`@vitest/coverage-v8` 3.2.7), com o remapeamento
pela árvore do código: o arquivo que nenhum teste carrega conta 0%. Sem isso, as
telas apareciam com uma linha só, coberta, e o front passava de 86%. **Cada pacote
é medido pelos próprios testes, numa execução do vitest por pacote**
(`verificacao/cobertura.mjs`), e o CI reprova abaixo de 60% de linhas ou de ramos
em cada recorte crítico.

**Corrigido em 29/11/2026 (item 26).** Até então, os três pacotes eram medidos
juntos, numa execução só, e a soma dos projetos perdia cobertura: os módulos de
acesso do servidor, que rodam em toda requisição, saíam com 91,9% das linhas em
vez de 100%, a escola com 85,0% em vez de 98,4%, e o total do front variava de uma
execução para a outra (29,8% no run do CI de 28/11, 26,9% numa execução local
de 29/11). Medido sozinho, cada
pacote dá sempre o mesmo número. A tabela publicada antes, com o run 46169981439,
estava subestimada no servidor; esta a substitui.

| Recorte | Linhas | Ramos | Arquivos |
|---|---:|---:|---:|
| Front (`src`), pelos testes do front | 29,6% | 18,7% | 106 |
| Compartilhado (`compartilhado/src`), pelos testes do compartilhado | 92,5% | 86,6% | 17 |
| Servidor (`servidor/src` e a semente), pelos testes do servidor | 87,9% | 80,5% | 75 |
| Todos os pacotes | 51,8% | 39,7% | 198 |
| **Regra crítica** · domínio (`compartilhado/src/dominio`) | 92,5% | 86,7% | 14 |
| **Regra crítica** · acesso (`servidor/src/acesso`) | 100,0% | 95,8% | 3 |
| **Regra crítica** · consentimento (`servidor/src/familia`) | 98,6% | 78,9% | 2 |
| **Regra crítica** · escola (`servidor/src/escola`) | 98,4% | 71,2% | 5 |
| **Regra crítica** · auditoria (`servidor/src/auditoria`) | 100,0% | 86,5% | 5 |
| **Regra crítica** · autenticação (`servidor/src/autenticacao`) | 96,1% | 87,0% | 8 |

O domínio do compartilhado conta só os testes do próprio pacote: o servidor e o
front também o executam, mas a medida de cada pacote é a dos testes dele.

O front fica baixo porque as telas são verificadas no navegador (8.1), e não por
teste de unidade: a cobertura do vitest não vê o Playwright. O que o front tem de
lógica — a fila, o mock, as regras de tela — está nos testes.

**O que esta verificação não prova.** Linha executada não é linha conferida: a
cobertura diz o que os testes percorrem, e não o que afirmam. O que garante as
regras são os testes citados nas seções 2 e 7, quebrados de propósito.

### 8.3 Contrato da API (OpenAPI)

`docs/api/openapi.json` é gerado do próprio servidor (`npm run openapi -w
@sinctea/servidor`, com o `@nestjs/swagger` 12.1.2): 83 caminhos e 92 operações,
cada uma com a área, os perfis que podem chamá-la ou a marca de pública, e o que
registra na trilha, lidos das mesmas marcas que a guarda e o interceptador leem.
Sem exemplo nenhum. `servidor/test/openapi.test.ts` reprova o CI se o arquivo
versionado ficar diferente do gerado, se uma operação vier sem área, perfis ou
auditoria, ou se aparecer exemplo, e-mail ou algo com cara de token.

A interface do Swagger (`/api/docs`) sobe só fora de produção e de teste. O
`@nestjs/swagger` é dependência de desenvolvimento: a imagem Docker, que instala
só as de produção, nem o tem, e o CI confere o 404 de `/api/docs` na imagem
rodando. O `@scarf/scarf`, que vem com ele, fica sem mandar estatística de
instalação (`scarfSettings` no `package.json` e `SCARF_ANALYTICS` no CI).

**O que esta verificação não prova.** Os corpos de pedido e de resposta não têm
esquema: os controladores recebem `Record<string, unknown>` e validam no domínio
do compartilhado. O documento diz quem chama e o que fica registrado, e não a
forma de cada campo.

### 8.4 Desempenho — meta: primeiro conteúdo em menos de 2 s em 3G

O Lighthouse 13.6.0, na tela de entrada do pacote de produção servido pelo Nest de
produção, com o celular emulado e o perfil 3G do próprio Lighthouse
(`mobileRegular3G`: 300 ms de ida e volta, 700 kbit/s, CPU 4 vezes mais lenta), pelo
método simulado. Só relatório: não reprova o CI.

| Medida (CI, Linux) | Valor |
|---|---:|
| Primeiro conteúdo (FCP) | 1.805 ms |
| Maior conteúdo (LCP) | 1.805 ms |
| Speed Index | 1.805 ms |
| Tempo de bloqueio (TBT) | 8 ms |
| Nota de desempenho | 98 |

**Dentro da meta.** Na máquina de desenvolvimento (Windows), 1.803 ms.

**O que esta verificação não prova.** É medida de laboratório, simulada, de uma
tela só, e não de uso real. O servidor local não comprime as respostas; o que a
borda do Render fizer não entra na medida. A tela de entrada é a mais leve; as da
clínica, depois de entrar, não foram medidas.

### 8.5 Offline — meta: 100% de 20 sessões sincronizadas, sem perda nem duplicação

`verificacao/offline/sincronizacao.test.ts`, o quarto projeto do `npm test`: a fila
do aparelho de verdade (`src/fila`) contra o servidor de verdade, num banco
descartável. A rede é de mentira, com semente fixa (20261128): a cada pedido, cai
com 20% de chance e volta com 40%; no ar, perde a resposta depois de o servidor
gravar com 15%. Duas abas da mesma conta, cada uma com a sua vaga, dividem o
IndexedDB (`fake-indexeddb`) e a trava, e no meio da execução uma delas fecha e
abre de novo. A tela manda enviar depois de cada toque, a outra aba às vezes
também, e as duas correm ao mesmo tempo. Cada sessão só se encerra com a fila
vazia, como na tela 7.

| Medida | Valor |
|---|---:|
| Sessões | 20 |
| Toques | 202 |
| Pedidos ao servidor | 335 |
| Com a rede caída | 92 |
| Com a resposta perdida depois de gravar (reenviados) | 41 |
| Aceitos | 202 |

**Resultado: 100%.** Os 202 toques estão no servidor uma vez cada, na ordem em
que foram tocados, com o objetivo, o resultado e o instante do aparelho; uma
criação por toque na trilha; as 20 sessões encerradas; a fila vazia e sem recusa.
Os números se repetem a cada execução.

**O que esta verificação não prova.** O IndexedDB é o `fake-indexeddb`, e a trava
é a da memória, a mesma para as duas abas: o caminho do navegador
(`travaDoNavegador`, com o Web Locks, e o IndexedDB de verdade) não passa por
este teste. A rede falha na chamada, e não no pacote. A tela 7 não toca: o toque
pela tela é o do teste de teclado (8.1), com conexão.

### 8.6 Quebras do item 25

| Quebra | Testes que falharam |
|---|---|
| axe: o botão do menu sem nome acessível | 1: a varredura da coordenação |
| axe: o texto secundário com contraste baixo (`--color-tinta2` em `#a3b1b4`) | 1: idem |
| Teclado: o "Pular para o conteúdo" trocando a rota, como antes | 1 |
| Teclado: a gaveta sem prender o foco | 1 |
| OpenAPI: a rota muda e o documento não | 2: o documento desatualizado e a operação da trilha que sumiu |
| OpenAPI: a interface do Swagger também em produção | 1 |
| OpenAPI: um contato com e-mail no documento | 2: o documento desatualizado e o e-mail |
| Offline: o servidor ignora o id do aparelho | 1: os reenvios gravam de novo |
| Offline: a fila apaga o toque antes de o servidor confirmar | 1: a rede caída perde o toque |
| Offline: a fila envia o último toque primeiro | 1: a ordem |
| Cobertura: o limite dos ramos da escola em 75%, acima dos 69,7% medidos | O run reprova: *Coverage for branches (69.74%) does not meet "servidor/src/escola/\*\*" threshold (75%)*. Refeita em 29/11/2026, com cada pacote medido sozinho: *Coverage for branches (71.17%)*, e reprova do mesmo jeito |

As quatro do navegador rodaram duas vezes. Na primeira, três trocas não
compilavam — o TypeScript recusa função e parâmetro sem uso, o build parava e o
teste rodava sobre o pacote anterior — e o filtro do Playwright não achava o teste
da coordenação. Refeitas com trocas que compilam e o filtro certo, as quatro
derrubaram o teste, e os mesmos testes passam sobre o pacote correto. Cada quebra
foi desfeita depois de rodar, e o pacote, recompilado.

---

## 9. Alcance por profissional (item 27)

Uma psicóloga que avaliou o sistema apontou como antiético ver os prontuários de
pacientes de qualquer profissional. Até o item 26, o profissional da clínica já só
alcançava a própria equipe, mas a coordenação alcançava todos, sem motivo. Desde o
item 27, a autoridade é da equipe, e não do perfil: a coordenação alcança dado
clínico só dos pacientes de cuja equipe faz parte. Fora dela, lê com o **acesso de
supervisão** — o motivo escrito, 8 horas, só leitura —, e a equipe do paciente vê
quem abriu, quando e por quê.

| O que | Onde | Teste |
|---|---|---|
| A equipe decide o alcance, para o profissional da clínica e para a coordenação | `exigirPacienteClinico` e `daEquipe` (`servidor/src/clinica/alcance.ts`); `src/servicos/mock/acesso.ts` | `servidor/test/alcance.test.ts` (a matriz); *item 27: o alcance por profissional vale sobre o mock* |
| Fora da equipe, a leitura da coordenação responde 403 com o motivo `SUPERVISAO_NECESSARIA`; a escrita exige a equipe | `alcance.ts` (`leitura`) | a matriz, passada da coordenação |
| Continuam sem motivo: a lista de pacientes (com `daMinhaEquipe`), os indicadores, a fila e a decisão do plano que aguarda validação (tela 12) e a trilha | `listar` (`servico-pacientes.ts`), `obterPorPaciente` e `planoAguardando` (`servico-planos.ts`, opção `validacao`) | *tela 12: a coordenacao de fora le e decide…*; a matriz |
| A concessão é a própria linha da trilha (`CONCESSAO_ACESSO`, entidade `Supervisao`), imutável pelo gatilho, sem migração; vale 8 horas, só para ler; cada leitura diz "(supervisão)" | `ServicoSupervisao` (`servidor/src/clinica/servico-supervisao.ts`), `supervisaoVigente` (`alcance.ts`), `InterceptadorAuditoria` | `servidor/test/supervisao.test.ts`, com o relógio controlado |
| A equipe vê na ficha os acessos de supervisão dos últimos 30 dias | `acessosRecentes` (`servico-supervisao.ts`) | *a equipe ve na ficha quem abriu, quando e por que* |
| A equipe do paciente é gerida pela coordenação: inclui profissional da clínica ativo, nunca a si mesma; o responsável pelo caso não sai; quem sai perde o acesso no pedido seguinte, e os agendamentos dele com o paciente são cancelados junto; `ALTERACAO` com a lista anterior | `ServicoEquipe` (`servidor/src/clinica/servico-equipe.ts`) | `servidor/test/equipe.test.ts` |
| A conta com mais de um perfil entra no de menor alcance | `perfilDeEntrada` (`compartilhado/src/dominio/perfis.ts`) | *item 27: a conta com mais de um perfil entra no de menor alcance…* |

### 9.1 A matriz de alcance

`servidor/test/alcance.test.ts` lê os controladores registrados no Nest e pede
**todas as rotas**, menos as 10 de autenticação — 87 hoje, e as que entrarem
depois: um parâmetro de rota sem dono na matriz faz o teste falhar. O banco é
semeado só para o arquivo, e o paciente-alvo é o que tem mais coisa dele:
relatório, atividade, relato da escola, cartão e consentimento.

Três passadas: o profissional da clínica que nunca foi da equipe; o que saiu dela
com um agendamento de hoje com o paciente; e a coordenação de fora, sem
supervisão. Em cada uma:

- nenhuma resposta de sucesso traz o id ou o nome do paciente, nem o id de um
  plano, objetivo, cartão, sessão, relatório, atividade, ocorrência ou
  consentimento dele;
- toda recusa (403) deixa uma linha `ACESSO_NEGADO` de quem pediu e, nas rotas da
  clínica, com o paciente;
- a rota da clínica que chega ao paciente — pelo endereço, pelo corpo ou por um
  registro dele — responde 403: o alcance é conferido antes de qualquer outra
  coisa;
- para a coordenação, a leitura sai com `SUPERVISAO_NECESSARIA`, e só ficam
  abertas as rotas da função dela (lista, indicadores, fila de validação, trilha
  e a gestão da equipe, que não mostra nada clínico).

**O que a matriz achou, rodada antes de qualquer mudança:** quem nunca foi da
equipe não recebia nada do paciente em nenhuma rota. **Um vazamento:** a agenda
(`GET /api/agenda`, `listarAgenda` em `servidor/src/clinica/servico-sessoes-clinicas.ts`)
listava as sessões de quem pede sem olhar a equipe, e quem saiu da equipe com um
agendamento via o nome do paciente, o id dele e o da sessão. Corrigido: a agenda só
traz pacientes da equipe de quem pede. O mock tinha o mesmo filtro, corrigido junto.

**Qual perfil ficava ativo ao entrar, antes:** o primeiro perfil gravado na conta
(`usuario.perfis[0]`). A tela 14 grava os perfis na ordem em que as caixas são
marcadas; a conta da semente com coordenação, profissional da clínica e
administração entrava como coordenação.

### 9.2 Limites

- **A corrida entre retirar da equipe e iniciar a sessão não tem teste.** Retirar,
  incluir e iniciar travam o mesmo paciente, e o início reconfere a equipe dentro
  da trava; tirar a reconferência não derrubou teste nenhum (quebra abaixo).
- **Gerar o link para nova senha do responsável é escrita**, e a coordenação o
  gera só na própria equipe. O responsável tem o "Esqueci minha senha" (item 23).
- **A sessão em andamento ou pausada de quem sai da equipe fica como está**: só
  quem conduz a encerra, e ele já não alcança o paciente.
- **A tela esconde o que escreveria durante a supervisão; quem recusa é o
  servidor.** As telas não têm teste próprio disso; o servidor, sim.

### 9.3 Quebras do item 27

| Quebra | Testes que falharam |
|---|---|
| A agenda sem o filtro da equipe (o vazamento que a matriz achou) | 1: *quem saiu da equipe, com agendamento de hoje com o paciente* |
| A coordenação alcança todos, como antes | 7: a passada da coordenação na matriz, a tela 12 e cinco da supervisão |
| A leitura de fora sem o motivo `SUPERVISAO_NECESSARIA` | 4 |
| A supervisão deixa escrever | 1: *escrever durante a supervisao* |
| A supervisão sem prazo | 2: o relógio controlado, no servidor e no mock |
| A leitura com a supervisão sem "(supervisão)" na trilha | 1 |
| A ficha mostra os acessos de supervisão a quem lê com ela | 1 |
| A supervisão sem conferir o motivo | 4: os motivos inválidos passam e, por arrasto, as concessões seguintes contam errado |
| O profissional da clínica pede supervisão (sem a marca da rota e sem a conferência do serviço) | 3 |
| A tela 12 sem a exceção da validação | 1 |
| A coordenação se inclui na equipe | 3: a recusa e, por arrasto, as duas seguintes, com a lista anterior errada |
| O responsável pelo caso sai da equipe | 2 |
| Retirar da equipe sem cancelar os agendamentos | 1 |
| A equipe gerida por qualquer perfil da clínica | 1 |
| A equipe alterada sem a lista anterior na trilha | 2 |
| O início da sessão sem reconferir a equipe na trava | **0**: a corrida não tem teste (9.2) |
| A conta entra no primeiro perfil gravado, como antes | 3: no domínio, na API e no mock |
| Os avisos da escola sem a equipe para a coordenação | 2 |
| A lista sem a marca da equipe | 1 |
| Mock: a coordenação alcança todos, como antes | 3 |
| Mock: a equipe sem conferir a coordenação | 1 |
| axe: o campo "Motivo do acesso de supervisão" sem rótulo | 1: a varredura da coordenação, *Form elements must have labels* |

Cada quebra foi desfeita depois de rodar; a do navegador, com o pacote
recompilado.

---

## 10. Correção de 07/12/2026 — as preferências no celular

Na tela de entrada, abaixo de 640 px, o rótulo "Preferências" e os três botões
dividiam uma linha só, que quebrava onde cabia: dois botões numa linha e um na
outra, desalinhados do rótulo. Agora o rótulo fica numa linha e os três botões
embaixo, em três colunas iguais; a partir de 640 px, tudo numa linha, como antes.
A gaveta do menu, estreita em qualquer largura, usa sempre as três colunas
(`BarraPreferencias estreita`, em `src/componentes/BarraPreferencias.tsx`).

`verificacao/navegador/leiaute.spec.ts` confere, em 360 e 375 px, sem e com
"Texto maior" e "Alto contraste", que os três botões estão na mesma linha, com a
mesma largura, e sem rolagem horizontal; e o mesmo na gaveta do menu.

| Quebra | Testes que falharam |
|---|---|
| A barra antiga, numa linha só que quebra onde cabe | 5: os quatro da entrada e o da gaveta |

A quebra foi desfeita, e o pacote, recompilado.

### 10.1 Tela 14 sem os textos de apoio (07/12/2026, decisão do Lucas)

Saíram o subtítulo (*"Quem tem conta, com que perfil e desde quando…"*), a frase
*"Esta tela cadastra apenas a equipe da clínica…"*, o texto que aparecia ao marcar
"Coordenador clínico" (item 27), no cadastro e na edição, e a dica da
especialidade. A dica desalinhava a especialidade dos outros três campos; sem
ela, os quatro ficam na mesma linha a partir de 1024 px. O rótulo continua
dizendo se a especialidade é obrigatória, e o servidor continua recusando o
perfil de fora da equipe com a mesma frase.

`verificacao/navegador/leiaute.spec.ts` confere, em 1280 px e com o profissional
da clínica marcado, os quatro campos na mesma linha e os quatro textos fora da
tela.

| Quebra | Testes que falharam |
|---|---|
| A tela 14 de antes, com os textos | 1: *os quatro na mesma linha: 321, 321, 387, 321* — a especialidade 66 px abaixo |
