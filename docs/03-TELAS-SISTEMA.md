# 03 · Telas do sistema

Revisão de 25/10/2026, atualizada em 06/12. A especificação de setembro dizia o
que construir; esta diz o que existe, conferido no código até o item 27. Os
textos entre aspas são os que a pessoa lê na tela.

**Situação de cada tela:**

- **no ar**: está na versão publicada, sinctea.onrender.com.
- **só no desenvolvimento**: fica fora do caminho principal (`docs/07`, seção
  0). A rota nem existe na versão publicada, até o serviço dela chegar ao
  servidor. Nunca aparece com dado simulado (`src/app/caminhoPrincipal.ts`).

A numeração de setembro continua. Três telas nasceram depois:

- a 23, para definir a senha;
- a 24, para cadastrar o paciente;
- a 25, a trilha administrativa.

---

## Perfis e o que cada um alcança

O código diz `TERAPEUTA`; a tela diz **"Profissional da clínica"** (item 7).
Nenhuma tela diz "terapeuta". Quem atende aparece pela especialidade:
"Ana Souza · Psicologia".

| Perfil, como aparece | No ar | Só no desenvolvimento |
|---|---|---|
| Profissional da clínica | 3, 4, 24, 5, 6, 7, 8, 9, 10, 26 | — |
| Coordenador clínico | as da clínica, só dos pacientes da própria equipe (fora dela, com supervisão), 11, 12 e 13 | — |
| Administrador | 14, 25 | — |
| Responsável | 15, 16, 17, 26 | — |
| Professor / AEE | 22, 18, 19 | — |
| Todos | 20, 21 | — |
| Sem conta | 1, 2, 23 | — |

- Uma conta pode ter mais de um perfil. A troca é na tela 21.
- **Cada aba do navegador tem a sua conta** (item 9; `docs/07`, D5). Uma aba
  de administrador, uma de profissional e uma de responsável funcionam ao mesmo
  tempo, até cinco contas por navegador.

---

# Moldura

Vale para todas as telas de `/app`.

**Topo** (item 12):

- à esquerda, o botão ☰ e "SINCTEA · Continuidade terapêutica no TEA"; abaixo
  de 640px, só "SINCTEA";
- a partir de 1024px, à direita, o nome de quem está na sessão, com o papel
  embaixo, e o botão "Sair". Abaixo disso, os dois ficam dentro do menu.

O papel é a especialidade, para o profissional da clínica que a cadastrou. Para
os demais, é o nome do perfil.

**Acesso de supervisão** (item 27). Quando a coordenação abre um paciente de fora
da própria equipe, com o motivo escrito (tela 5), toda tela clínica daquele
paciente mostra a faixa *"Acesso de supervisão até {hora}: {motivo}"*, com a hora
de Manaus, e *"Durante a supervisão, só leitura. Escrever exige estar na equipe
do paciente."*

**Menu.** Fica atrás do botão ☰, em qualquer largura (item 12). Mostra só as
telas do perfil **ativo**. Esconder item de menu não é segurança: quem autoriza
é o servidor.

- o ☰ tem 44px e diz "Abrir o menu" ou "Fechar o menu", conforme o estado;
- abre como uma gaveta pela esquerda, por cima do conteúdo, com o fundo
  escurecido;
- dentro dela, os grupos do perfil ativo, com a tela atual marcada, e
  "Preferências": Texto maior, Alto contraste, Reduzir animação. Abaixo de
  1024px, também o nome, o papel e o "Sair". Os códigos UC só aparecem a partir
  de 1024px;
- é um diálogo modal: o foco vai para o primeiro item e fica preso na gaveta;
  Esc, o ✕ e o toque no fundo fecham, e o foco volta ao ☰; escolher uma tela
  fecha; o conteúdo atrás fica inerte; com "Reduzir animação", abre sem
  deslizar;
- o "Pular para o conteúdo" continua o primeiro item do teclado, e leva o
  foco ao conteúdo sem trocar a rota (item 25: com o `HashRouter`, o
  `href="#conteudo"` trocava a rota). Entrar, aceitar convite e definir senha
  não têm menu.

| Perfil ativo | Itens |
|---|---|
| Profissional da clínica | Painel do profissional · Pacientes |
| Coordenador clínico | Painel do profissional · Pacientes · Indicadores da clínica · Validar planos · Registro de auditoria |
| Administrador | Usuários e perfis · Trilha administrativa |
| Responsável | Painel da família · Autorizar a escola |
| Professor / AEE | Meus alunos |
| Todos | Perfil e preferências · Acessibilidade e ajuda |

**Trilha.** Toda tela do app tem um caminho de volta visível:

- formato: "Você está em: Área clínica › Pacientes › Ana › Plano Terapêutico
  Individual";
- os itens com destino são links;
- o último item é a própria tela, em negrito, com `aria-current="page"`;
- enquanto o nome do paciente carrega, a trilha diz "Paciente".

**Texto corrido** (item 20): o texto que se lê sai justificado, com
hifenização, em no máximo 65 caracteres por linha (`docs/02`, seção 2).

**Rodapé:** não há. O aviso *"Ambiente acadêmico do TCC SINCTEA. Não cadastre
dados de pacientes reais."* saiu das telas de acesso em 25/10/2026 e do resto do
app e do relatório impresso em 29/10/2026, por decisão do Lucas (item 21). A
regra continua: só dados fictícios (`docs/01`, seção 8).

**Aviso de senha redefinida** (item 8). Aparece acima de qualquer tela depois
que a pessoa usa um link de nova senha:

- texto: *"Sua senha foi redefinida pela clínica em {data} às {hora}, a pedido
  de {nome}. Se não foi você quem pediu, procure a clínica."*;
- a hora é a de Manaus;
- o aviso volta, em qualquer aba e em qualquer acesso, até a pessoa clicar em
  "Entendi". A ciência fica no servidor (`acesso_inicial.avisadoEm`).

**Aviso de janela** (item 7). Com uma conta por aba, só sobra um caso: a aba
duplicada, que leva a mesma conta. Se uma das duas sair ou trocar de perfil, a
outra mostra uma faixa no alto, que recebe o foco:

- *"Esta janela agora está com o perfil {perfil}. Recarregue a página para
  continuar."*;
- *"A conta desta janela saiu em outra janela. Recarregue a página para entrar
  de novo."*

**Aplicativo instalável** (item 22). O SINCTEA é uma PWA: tem manifesto, ícones
e um *service worker* que guarda só os arquivos do app (HTML, JS, CSS, fontes e
ícones), para abrir sem conexão. Ele nunca guarda resposta da API. A fonte,
Atkinson Hyperlegible, é servida pelo próprio sistema, sem Google Fonts. O
ícone é provisório: o "S" de SINCTEA, porque o projeto ainda não tem
logotipo.

- **Versão nova:** *"Nova versão disponível"*, com "Atualizar". Nunca recarrega
  sozinho. Com toques na fila, *"Atualizando assim que os N toques guardados
  subirem…"*.
- **Sair com toques guardados:** *"Sair com toques guardados?"* — *"N toques
  ainda não subiram. Eles ficam neste aparelho e sobem quando você entrar de
  novo."*, com "Sair mesmo assim" e "Continuar aqui". O foco começa em
  "Continuar aqui".

---

# Acesso

## 1 · Entrar · no ar
`/app/entrar` · sem conta · transversal ("Autenticar-se", `Usuario.autenticar()`)

**Conteúdo, nesta ordem:**

1. "Entrar no SINCTEA", com o subtítulo "A informação acompanha a pessoa, não
   a instituição".
2. **"Contas abertas neste navegador"** (item 9). Só aparece se houver alguma.
   - Cada linha: nome, perfil ativo e o botão "Continuar como {nome}".
   - Embaixo: "Ou entre com outra conta abaixo. Cada aba fica com a sua."
3. E-mail, senha e o botão "Entrar". O campo da senha tem o botão de olho
   (item 14, descrito na tela 23).
4. **"Esqueci minha senha"** (item 23). Abre, na própria tela, "Definir uma
   nova senha": *"Escreva o e-mail da sua conta. Mandamos para ele um link com
   que você escolhe a nova senha."*, o campo "E-mail da sua conta" e o botão
   "Enviar o link". Com `?esqueci` no endereço, a tela já abre no pedido.
   - A resposta é sempre a mesma: *"Se houver uma conta com esse e-mail,
     enviamos um link para definir uma nova senha. Ele vale por 1 hora."*, com
     *"Se não chegar em alguns minutos, confira a caixa de spam ou peça à
     clínica um link para nova senha."*
   - Nunca revela se o e-mail tem conta: mesmo status, mesma resposta, e o
     envio acontece depois da resposta.
   - Só recebe o link a conta ativa que já definiu a senha.
   - Limites, todos com a mesma resposta: 3 pedidos por e-mail por hora, 10 por
     IP por hora e 50 envios por dia na clínica inteira.
5. "Conhecer o SINCTEA", que leva a `/sobre`.

O bloco "Entrar para demonstração" só existe no desenvolvimento, com a
implementação simulada. Ele nem entra no pacote publicado (`docs/07`, D6).

**Mensagens.** Ficam numa região `role="alert"`, e o foco volta ao e-mail.

| Situação | Mensagem |
|---|---|
| Credencial errada, ou conta desativada | "E-mail ou senha incorretos." Nunca revela se o e-mail existe. |
| Cinco contas já abertas | "Já há 5 contas abertas neste navegador. Saia de uma delas para entrar com outra." |
| A conta da lista fechou | "A conta de {nome} não está mais aberta. Entre com o e-mail e a senha." |
| Limite de tentativas | A mensagem do servidor. O limite é 5 por e-mail ou 20 por IP em 15 minutos. |

**Regras:**

- sem CAPTCHA (e-MAG 6.8; WCAG 3.3.8);
- a sessão dura 24 horas desde o último uso, e por isso não expira sem aviso
  (WCAG 2.2.1);
- depois de entrar, a pessoa volta à tela que tentou abrir.

**Aceitação:** operável só por teclado · erro anunciado em região dinâmica · a
lista de contas abertas nunca mostra e-mail nem token.

## 2 · Aceitar convite · no ar
`/app/convite/:token` · Professor / AEE, ainda sem conta

O professor chega pelo link que a família entrega (tela 17). É o único caminho
de entrada da escola: **não existe autocadastro de professor.**

**Conteúdo, nesta ordem:**

1. "Aceitar o convite da família", com o subtítulo "{responsável} convidou
   você a acompanhar {aluno} na {escola}". A escola não é perguntada: quem a
   nomeou foi a família.
2. "O que você poderá ver": os escopos, e "O acesso vale até {data} e a
   família pode encerrá-lo quando quiser."
3. **"O que você nunca verá", antes do formulário:**
   - o plano terapêutico e os gráficos de evolução;
   - diagnóstico, laudos e relatórios clínicos;
   - o histórico de sessões da clínica.
4. O formulário.
   - *"Se você já tem conta no SINCTEA, use o mesmo e-mail e senha. O aluno
     novo entra na sua lista."*
   - Campos: nome, e-mail e senha, esta com o botão de olho (item 14).
   - Também pede turma, turno e "Como você atua com este aluno".
   - Botão "Aceitar o convite". Ao terminar, vai para a tela 22, já com a
     sessão aberta numa vaga da aba.

**Estados, cada um com texto próprio e o link "Ir para a entrada do sistema":**

- já usado: *"Cada convite vale para um único cadastro."*;
- expirado: *"O convite vale por 72 horas. Peça à família que gere outro: a
  autorização dela continua valendo, só o convite venceu."*;
- autorização encerrada antes do aceite: *"Quem decide é a família."*

**Aceitação:** a lista do que ele não verá aparece antes do formulário ·
errar a senha de uma conta que já existe conta no limite de tentativas.

## 23 · Definir minha senha · no ar
`/app/primeiro-acesso/:token` · quem recebeu o link, ainda sem senha

Ninguém conhece a senha de outra pessoa (`docs/07`, seção 0). Quem cadastra
entrega um link de uso único, e a própria pessoa escolhe a senha. O mesmo link
serve à nova senha de quem já tinha senha, sempre com motivo, que vai para a
trilha, e à recuperação que a própria pessoa pede (item 23):

- o do responsável, só a coordenação gera (item 8, tela 5);
- o da equipe e o do professor, só a administração gera (item 13, tela 14);
- a recuperação, a própria pessoa pede em "Esqueci minha senha" (tela 1).

| | Primeiro acesso | Nova senha | Recuperação |
|---|---|---|---|
| Título | "Definir minha senha" | "Escolher uma nova senha" | "Definir nova senha" |
| Subtítulo | "A conta de {nome} ({e-mail}) está pronta. Falta só a sua senha." | "Conta de {nome} ({e-mail}). Ao salvar, a senha anterior deixa de valer e as sessões abertas se encerram." | o mesmo da nova senha |
| Botão | "Definir senha e entrar" | "Salvar a nova senha e entrar" | "Salvar a nova senha e entrar" |

**Campos:** "Crie uma senha", com ao menos 8 caracteres, e "Repita a senha". Se
as duas não forem iguais: "As duas senhas não conferem."

**Botão de olho** (item 14). É o mesmo em todo campo de senha: aqui, nos dois
campos, e nas telas 1 e 2.

- Fica dentro do campo, à direita. O olho aberto mostra o que foi digitado; o
  olho cortado esconde de novo.
- É um botão de 44px, com o nome "Mostrar senha" para o leitor de tela e
  `aria-pressed` dizendo se está mostrando. Funciona com Tab, Enter e Espaço.
- O texto para antes do olho, também em 360px e com "Texto maior".
- Ao enviar o formulário, a senha volta a ficar escondida, para o navegador não
  a guardar como texto comum.

**Estados:**

- já usado;
- vencido (72 horas): *"Peça um novo a quem cadastrou você: a conta continua
  lá, só o link venceu."*;
- inexistente: *"Se um link mais novo foi enviado, só ele vale."*;
- conta desativada;
- recuperação vencida ou usada: "Este link não vale mais", com *"Peça outro em
  Esqueci minha senha."* e o link para a tela 1.

**Depois de salvar:**

- o link é gasto;
- as outras sessões da conta se encerram;
- abre-se a sessão nesta aba e a pessoa vai para o seu painel;
- se o link era de nova senha, aparece o aviso da moldura.

**Regras:**

- 72 horas no primeiro acesso e na nova senha; 1 hora na recuperação. Sempre
  uso único;
- o banco guarda só o resumo SHA-256 do código;
- um link novo invalida os anteriores ainda não usados da mesma conta;
- depois de uma nova senha ou de uma recuperação, vai um e-mail de
  confirmação: *"Sua senha do SINCTEA foi alterada em {data} às {hora}
  (Manaus). Se não foi você, procure a clínica."*

**Por e-mail** (item 23). O envio é pela API do Resend, a partir de
`nao-responda@sinctea.com.br` (o Render gratuito bloqueia SMTP):

| E-mail | Assunto | Validade dita no texto |
|---|---|---|
| Primeiro acesso (telas 5 e 14) | "Seu acesso ao SINCTEA" | 72 horas |
| Nova senha gerada pela clínica | "Link para nova senha do SINCTEA" | 72 horas |
| Recuperação | "Nova senha do SINCTEA" | 1 hora |
| Confirmação | "Sua senha do SINCTEA foi alterada" | — |

- o e-mail leva só o nome da pessoa, para que serve o link, o link, a
  validade e *"Se você não esperava este e-mail, ignore"* (menos na
  confirmação). **Nenhum dado de paciente, nem o nome da criança**: o e-mail
  passa por um serviço fora do Brasil;
- o link é montado com o endereço configurado no servidor (`URL_PUBLICA`), e
  nunca com o endereço que chega no pedido, que pode ser forjado;
- se o envio falhar, a operação conclui e a tela oferece o link para copiar.

---

# Área clínica

## 3 · Painel do profissional · no ar
`/app/clinica` · Profissional da clínica, Coordenador clínico · UC10, UC06

**Conteúdo:**

- o título é a data por extenso;
- o subtítulo conta a agenda: *"N sessões na agenda hoje"*, *"1 sessão na
  agenda hoje"* ou *"Nenhuma sessão na agenda hoje"*. A cancelada não entra
  na conta (item 19c), mas continua na lista, e o rodapé da paginação conta as
  linhas da lista, com ela. Em seguida, os avisos: *"· nenhum aviso novo"*,
  *"· 1 aviso novo"* ou *"· N avisos novos"*;
- **"Agenda do dia"** (item 19b), ou "Agenda de {data}" em outro dia:
  - "← Dia anterior", "Próximo dia →" e, fora de hoje, "Voltar para hoje";
  - cada linha: *"{hora} · {paciente} · {local}"*, com a etiqueta da situação:
    Agendada, Não iniciada, Em aberto, Pausada, Concluída ou Cancelada. A
    cancelada aparece riscada;
  - botões: "Iniciar" na agendada de hoje; "Abrir a sessão" na em aberto ou
    pausada; "Ver a sessão" na concluída. Os três levam à tela 7 naquela
    sessão;
  - "Cancelar" em toda agendada, de hoje, futura ou não iniciada, com
    confirmação em duas etapas: *"Cancelar o agendamento de {nome}, {data} às
    {hora}?"*, *"O horário fica livre. Para remarcar, agende de novo."*, "Sim,
    cancelar" e "Manter o agendamento". Depois: *"Agendamento cancelado:
    {nome}, {data} às {hora}."*;
  - vazia: *"Nenhuma sessão agendada para hoje. Para agendar, abra a ficha do
    paciente."*
- **"Avisos da escola"**: até cinco, dos últimos sete dias.
  - Cada aviso traz paciente, hora, escola e "Relato: {tipo} · intensidade N de
    5. A leitura clínica é sua."
  - Botões: "Registrar a leitura clínica" e "Abrir a ficha de {nome}".
- o botão "Ver meus pacientes".

**Regras:**

- a agenda é de quem atende: cada pessoa vê só as próprias sessões, inclusive
  a coordenação, e só de pacientes da própria equipe (item 27: quem saía da
  equipe com um agendamento via o nome do paciente). O dia é o de Manaus;
- "Não iniciada" é a agendada de dia passado que não começou. Só se inicia uma
  sessão no dia do agendamento;
- a tela pede o dia inteiro numa chamada, até 100 sessões, e pagina sozinha.
  Abrir o dia deixa uma linha só na trilha, com o dia e o total, sem paciente,
  como a lista de avisos: *"Agenda de {dia}: N."*;
- os avisos são só os eventos ainda preliminares: é a fila do que espera a
  leitura clínica. Registrada a leitura, o aviso sai da lista, e o histórico
  fica na ficha.

**Toques guardados neste aparelho** (item 22), contados da fila local da
conta: *"N toques aguardando sincronização"* — *"Estão guardados neste aparelho
e sobem assim que a conexão voltar. Você pode continuar registrando
normalmente."* Aparece também o aviso dos toques que o servidor não aceitou,
como na tela 7.

**Aceitação:** sem aviso, *"Nenhum aviso novo da escola nos últimos sete
dias."*, e não uma lista em branco.

## 4 · Lista de pacientes · no ar
`/app/clinica/pacientes` · Profissional da clínica, Coordenador clínico · UC01

**Conteúdo:**

- busca por nome;
- filtros: profissional responsável ("Nome · Especialidade"), nível de suporte e
  situação do plano, incluindo "Sem plano";
- os filtros ficam no endereço;
- tabela com paciente, idade, nível de suporte por extenso, profissional
  responsável, situação do plano e última sessão;
- 10 por página;
- o botão "Cadastrar paciente".

**Regras:**

- **a equipe decide o alcance** (item 27): o profissional vê só os pacientes de
  cuja equipe faz parte. A coordenação vê a lista de todos, para a gestão, com a
  etiqueta "Fora da sua equipe" nos que não são dela, e *"Todos os pacientes da
  clínica. A ficha de quem não é da sua equipe abre como supervisão, com o
  motivo."*;
- o rótulo acima da tabela mostra essa diferença: "Você acompanha N pacientes"
  ou "N pacientes na clínica".

**Equipe do paciente** (item 27). Para a coordenação, cada linha tem a ação
"Equipe", que abre o diálogo "Equipe de {nome}":

- só nomes e especialidades, nada clínico, e por isso não pede supervisão;
- "Incluir profissional": os profissionais da clínica ativos, de fora da equipe.
  A coordenação não inclui a si mesma — o caminho dela para um paciente de fora é
  a supervisão, com motivo;
- "Retirar da equipe": nunca o responsável pelo caso. Quem sai perde o acesso no
  pedido seguinte, e os agendamentos dele com o paciente são cancelados junto;
- a mudança entra na trilha como alteração, com a lista anterior;
- Esc fecha e devolve o foco ao botão da linha.

**Estados vazios:**

- com filtro: *"Nenhum paciente encontrado"*, com "Limpar os filtros";
- sem nenhum paciente: *"Nenhum paciente cadastrado ainda"*, com "Cadastrar
  paciente". É a primeira tela de uma clínica que acabou de nascer.

**Aceitação:** a tabela tem `caption` e `th scope`, e rola em recipiente
próprio, sem empurrar a página.

## 24 · Cadastrar paciente · no ar
`/app/clinica/pacientes/novo` · Profissional da clínica, Coordenador clínico · UC01

**Campos:**

- nome completo;
- data de nascimento;
- nível de suporte, "Conforme o DSM-5-TR, registrado no laudo";
- profissional responsável pelo caso. Se quem cadastra é profissional da
  clínica, o campo já vem com ele, e pode ser trocado.

Os erros vêm do servidor, em cada campo. Depois de salvar, a pessoa vai para a
ficha do novo paciente. A equipe nasce com o responsável pelo caso e com quem
cadastrou. O plano vem depois, na tela 6.

## 5 · Ficha do paciente · no ar
`/app/clinica/pacientes/:id` · Profissional da clínica, Coordenador clínico · UC01

**Blocos, nesta ordem:**

1. **Identificação:**
   - idade e data de nascimento;
   - nível de suporte sempre por extenso, por exemplo "Nível 2 — exige apoio
     substancial". Ninguém precisa decorar o que significa "2";
   - situação do plano.
2. **Rede de apoio**: os responsáveis, com parentesco, telefone e e-mail, e a
   etiqueta "Responsável legal" ou "Não responde legalmente". Detalhes abaixo.
3. **Equipe multiprofissional:** o nome, com a especialidade embaixo, e a
   etiqueta "Responsável pelo caso".
4. **Vínculo escolar:** a escola, com turma, turno e professor. Situação:
   "Acesso vigente", "Acesso encerrado pela família", "Prazo do acesso
   terminado" ou "Acesso ainda não começou".
5. **Eventos comportamentais dos últimos 30 dias, de todas as origens**
   (clínica, casa, escola):
   - cada um com intensidade;
   - "Aguardando leitura clínica", com o botão "Registrar a leitura clínica", ou
     "Leitura clínica em {data}";
   - 5 por página;
   - sem evento, o texto diz que eles entram pelo registro em sessão ou por
     relato da escola.
6. **Histórico resumido:** sessões encerradas e a data da última.
7. **Histórico de sessões:** a evolução de cada sessão encerrada, da mais
   recente para a mais antiga, com quem conduziu ("Nome · Especialidade") e o
   número de registros. 5 por página.
8. **"Próximas sessões"** (item 19b): *"De hoje em diante, com todos os
   profissionais da equipe."* Detalhes abaixo.
9. **Ações:** "Abrir o plano terapêutico", "Iniciar sessão", "Atividades
   para casa", "Ver evolução por objetivo" e "Emitir relatório".

**Rede de apoio:**

- **Cadastrar responsável:**
  - campos: nome, e-mail, telefone e parentesco;
  - pergunta: *"É o responsável legal por {nome}?"*. **Nada vem marcado: a
    autoridade legal nunca se presume.**
  - Conta nova: o link de primeiro acesso vai por e-mail à pessoa e aparece
    na tela (item 23).
  - Conta que já existia: *"nenhum link foi gerado"*.
- **Enquanto a pessoa não definiu a senha:**
  - aparece a etiqueta "Ainda não definiu a senha";
  - o botão "Gerar novo link" serve a qualquer pessoa da equipe;
  - o link anterior deixa de valer.
- **Depois que a pessoa definiu a senha:**
  - Coordenação: aparece **"Gerar link para nova senha"**, com motivo
    obrigatório, de até 500 caracteres, que vai para a trilha com o nome de quem
    gerou. É separação de funções: a senha de quem autoriza a escola (regra 1)
    não passa pela mão de quem atende.
  - Quem não é da coordenação vê a etiqueta "✓ Já definiu a senha" e a frase
    *"Se a pessoa esquecer a senha, quem gera o link para nova senha é a
    coordenação."*
- **O link** aparece uma vez, com "Copiar link":
  - enviado por e-mail: *"Enviamos o link para {e-mail}."*, e o "Copiar link"
    fica, com *"Se a pessoa não receber, copie e entregue."* (item 23);
  - se o envio falhar: *"Não conseguimos enviar o e-mail agora. Copie o link e
    entregue à pessoa."*;
  - vale 72 horas e uma única vez;
  - *"Ele não aparece de novo: se perder, gere outro."*
- **Editar dados:**
  - nome, telefone e parentesco mudam sempre. São da pessoa, e valem em todas
    as fichas;
  - o e-mail só muda enquanto a senha não foi definida. Depois, *"É o login da
    pessoa, que já definiu a senha: a clínica não o troca."*;
  - **ser ou não o responsável legal não se altera depois do cadastro.**

**Próximas sessões** (item 19b):

- cada item: *"{data} às {hora} · {nome}"*, com o local embaixo. "Cancelar" só
  no agendamento de quem está na sessão, com a mesma confirmação da tela 3;
- vazia: *"Nenhuma sessão agendada para {nome}."*;
- **"Agendar sessão":** *"Para você conduzir. Data e hora de Manaus, de hoje
  até {data}."*, com os campos Data, Hora e Local ("Clínica" já preenchido) e
  os botões "Agendar" e "Fechar";
- erros na tela: *"Informe a data."*, *"Informe a hora."*, *"Confira a data e a
  hora."*;
- erros do servidor, sob a data e a hora:
  - *"O agendamento não pode ficar no passado."*;
  - *"Agende com até 90 dias de antecedência: até {data}."*;
  - *"Informe o local da sessão."*;
  - *"Você já tem uma sessão agendada para {data} às {hora}."*;
  - *"Você já tem uma sessão agendada com este paciente em {data}. Para mudar
    o horário, cancele aquela e agende de novo."*;
- sucesso: *"Sessão agendada para {data} às {hora}, em {local}."*, e o foco
  volta para "Agendar sessão".

**Regras do agendamento:**

- quem agenda é quem vai conduzir, para si mesmo. A coordenação agenda para
  si, e não para outra pessoa;
- nada no passado, e no máximo 90 dias à frente. O horário é cortado no
  minuto;
- **o banco garante** (índices únicos parciais, `docs/09`): o mesmo
  profissional não fica com dois agendamentos no mesmo horário, nem com dois
  do mesmo paciente no mesmo dia de Manaus. Sessões que se sobrepõem, como
  14h00 e 14h30, convivem, porque a sessão não tem fim previsto;
- cancelar só a agendada, e só quem vai conduzir. Quem não vai conduzir
  recebe *"Só o profissional que vai conduzir a sessão pode cancelar o
  agendamento."*, e a negativa entra na trilha. Não há edição: remarcar é
  cancelar e agendar de novo;
- agendar e cancelar entram na trilha, com o paciente; o cancelamento, com a
  situação anterior;
- paciente sem plano com objetivos pode ser agendado, mas a sessão só se
  inicia depois que o plano tiver objetivos (tela 7).

**Sem alcance:** *"Esta ficha não é do seu alcance"*, sem botão de tentar de
novo. A negativa entra na trilha (regra 6).

**Coordenação de fora da equipe** (item 27). A ficha não abre direto: *"Este
paciente não é da sua equipe."*, com *"Para abrir a ficha como supervisão,
escreva o motivo. Ele fica na trilha de auditoria, e a equipe do paciente o vê.
O acesso vale 8 horas, só para ler."*, o campo "Motivo do acesso de supervisão"
(de 10 a 500 caracteres) e os botões "Abrir como supervisão" e "Voltar".

- A concessão é a própria linha da trilha (`CONCESSAO_ACESSO`, entidade
  `Supervisao`), que o gatilho torna imutável: não há como apagar o rastro.
- Por 8 horas, a coordenação lê tudo do paciente, e cada leitura entra na trilha
  com "(supervisão)". **Não escreve nada**: a rede de apoio fica sem os botões,
  inclusive o link para nova senha. Escrever exige estar na equipe.
- **A equipe vê:** a ficha mostra a quem é da equipe o bloco "Acessos de
  supervisão nos últimos 30 dias", com quem abriu, quando e o motivo. Sem
  nenhum: *"Ninguém da coordenação abriu esta ficha como supervisão nos últimos
  30 dias."*

## 6 · Plano Terapêutico Individual · no ar
`/app/clinica/pacientes/:id/plano` · Profissional da clínica, Coordenador clínico · UC02, UC03

**Sem plano:**

- *"O plano nasce em rascunho; os objetivos entram nele, e depois ele segue
  para a coordenação validar."*;
- campos "Início do plano" e "Revisão prevista", que sugere seis meses depois;
- o botão "Criar plano".

**Com plano, nesta ordem:**

1. **Cabeçalho:** início, próxima revisão, número de objetivos e a situação:
   "Rascunho", "Aguardando validação", "Devolvido pela coordenação" ou
   "Vigente".
   - "Editar as datas".
   - A alternância "Ver redação acessível" / "Ver redação técnica", que vale
     para a tela inteira.
2. **Plano devolvido:** *"A coordenação devolveu este plano"*, com a
   observação, antes dos objetivos.
3. **Objetivos agrupados por domínio:**
   - a situação: Não iniciado, Em aquisição ou Dominado;
   - o texto na redação escolhida;
   - o medidor de percentual;
   - "Critério: X% em N sessões consecutivas";
   - "Editar o objetivo", que muda as duas redações e o critério. O domínio não
     muda.
4. **Cartão de estratégias para a escola**, em cada objetivo:
   - campos: título "em linguagem simples", "O que ajuda" (uma ação por linha),
     "O que evitar" e "Sinal de alerta";
   - um objetivo pode ter vários cartões;
   - nada é preenchido a partir do objetivo;
   - sem cartão: *"Nenhum cartão ainda: a escola não lê nada sobre este
     objetivo."*
5. **"Adicionar objetivo"**, só com o plano em rascunho ou devolvido:
   - campos: domínio, descrição técnica, **descrição acessível** e critério
     (percentual mínimo, 80 por padrão, e sessões consecutivas, 3 por padrão).
6. **"Enviar para validação"**:
   - *"Se devolver, a observação aparece no topo desta tela."*;
   - se der erro, aparece um aviso vermelho, "Não foi possível enviar".

**Regras:**

- **Regra 4, inviolável:** a descrição acessível é obrigatória e escrita pelo
  profissional. **Não existe botão de gerar, copiar ou sugerir a partir da
  técnica.** O erro explica por que o campo existe: *"A descrição acessível é o
  que a família e a escola vão ler. Ela não é gerada a partir da técnica — quem
  escreve é você."*
- **Datas e objetivos, novos ou editados, só com o plano em rascunho ou
  devolvido** (item 10). Vigente ou em validação, o servidor recusa: *"ele fica
  como está"*. Assim, nenhuma redação acessível chega à família sem a
  conferência da tela 12. Cada edição guarda a versão anterior na trilha.
- Os cartões se escrevem e se editam em qualquer situação do plano.
- **O cartão é o único conteúdo do plano que chega à escola**, e sem nada
  clínico (regra 3).

## 7 · Registro de sessão · no ar
`/app/clinica/pacientes/:id/sessao` · Profissional da clínica, Coordenador clínico · UC04, UC05, UC06

**Conteúdo:**

- o número da sessão, a situação e o local;
- **o estado da conexão, sempre visível** (item 22):
  - *"Conectado · cada toque é gravado no servidor"*;
  - com toques na fila: *"Enviando N toques…"*;
  - sem conexão: *"Sem conexão · N toques guardados neste aparelho, sobem
    quando a conexão voltar"*, ou *"Sem conexão · os toques ficam guardados
    neste aparelho e sobem quando a conexão voltar"*;
- "Iniciar a sessão" ou "Retomar a sessão". A sessão em andamento ou pausada é
  retomada ao abrir a tela, e "Retomar" volta à mesma sessão, sem criar outra
  (*"Sessão N retomada."*);
- **vinda da agenda** (`?sessao=`, item 19b), a tela abre naquela sessão:
  - subtítulo *"Agendada para {data} às {hora} · {local}"*;
  - agendada para hoje: *"Agendada para hoje às {hora}, em {local}. Inicie
    quando o atendimento começar."*;
  - agendada para outro dia: *"Este agendamento é para {data}. Ele se inicia
    no dia."*, sem botão;
  - cancelada: o botão é "Iniciar uma sessão nova";
- **"Objetivo em trabalho"**, que pode ser trocado: *"Trocar de objetivo não
  perde os registros do anterior."*;
- **"Como foi esta tentativa?"**:
  - quatro botões: "Independente", "Com ajuda gestual", "Com ajuda física" e
    "Sem resposta";
  - um toque registra;
  - "Desfazer" desfaz o último registro da sessão. Se ele ainda está na fila,
    sai da fila sem ir ao servidor; se já subiu, precisa de conexão: *"Este
    toque já subiu: desfazer precisa de conexão."*;
- **contagem desta sessão**, por objetivo, e o medidor "Independência em
  {domínio} nesta sessão";
- **ocorrência comportamental, registro ABC:** antecedente, comportamento,
  consequência e intensidade de 1 a 5. Entra nos eventos da ficha;
- "Pausar a sessão" e "Encerrar a sessão".

**Encerrar exige a evolução** (Resolução CFP nº 001/2009, registro documental):

- o campo abre vazio, com até 10.000 caracteres. **O sistema nunca a gera nem a
  pré-preenche**, no mesmo espírito da regra 4;
- só a equipe do paciente e a coordenação a leem, no histórico da ficha. A
  família e a escola, nunca;
- erro: *"Escreva a evolução da sessão antes de encerrar."*

**Regras:**

- quem conduz a sessão é quem a iniciou (`Sessao 0..* — 1 Profissional`), e
  aparece no histórico da ficha;
- **o número da sessão nasce no início**, e não no agendamento: segue a ordem
  em que as sessões do paciente começaram, e o agendamento cancelado não gasta
  número. O servidor trava o paciente para numerar, e o banco garante que dois
  inícios ao mesmo tempo não repetem número (item 19b);
- "Iniciar sessão" sem vir da agenda usa o agendamento de hoje desse
  profissional com o paciente, se houver, em vez de criar outra sessão;
- iniciar um agendamento ou retomar a pausada entra na trilha como alteração,
  com a situação anterior;
- **sem conexão** (item 22), só os toques do "Como foi esta tentativa?"
  continuam. Cada toque ganha no aparelho um id (UUID v7) e o horário, vai
  primeiro para a fila no IndexedDB e só sai dela quando o servidor confirma.
  A fila guarda só seis campos (id, conta, sessão, objetivo, resultado e
  horário), nenhum texto clínico nem nome, e é separada por conta;
- a fila sobe em ordem, um toque por vez: ao abrir o app, quando a conexão
  volta, quando a pessoa volta à aba e a cada 30 segundos. O servidor é
  idempotente pelo id: o mesmo toque enviado duas vezes grava uma só, e o
  reenvio não deixa linha na trilha. O horário do aparelho tem tolerância de
  5 minutos, para o futuro e para antes do início da sessão;
- iniciar, pausar, encerrar e a ocorrência ABC precisam de conexão e da fila
  vazia, e o botão diz por quê. Por exemplo: *"Encerrar precisa de conexão e de
  todos os toques enviados. A evolução escrita continua aqui."*;
- toque recusado pelo servidor sai da fila e aparece em *"Toques não aceitos
  pelo servidor"*: *"N toques não foram aceitos: {motivo}"*, com "Entendi".
  Nunca some calado;
- reabrir a tela sem conexão abre o app, mas não registra: *"Sem conexão com o
  servidor"* — *"Para registrar, a tela da sessão precisa estar aberta: este
  aparelho não guarda cópia da sessão, para não guardar dado clínico. Os N
  toques guardados neste aparelho sobem quando a conexão voltar."*, com
  "Tentar de novo".

**Aceitação:** desfazer devolve o contador ao valor anterior · trocar de
objetivo não perde registros · encerrar sem evolução não é possível.

## 8 · Evolução por objetivo · no ar
`/app/clinica/pacientes/:id/evolucao` · Profissional da clínica da equipe,
Coordenador clínico · UC08 (item 16)

A tela faz duas leituras: o plano, para o seletor, e a evolução do objetivo
escolhido, `GET /api/objetivos/:id/evolucao`. A evolução chega montada pelo
`montarEvolucao`, a mesma função no servidor e no mock, e traz só datas e
medidas, nenhum texto livre de ninguém. As duas leituras entram na trilha, uma
linha cada, e trocar de objetivo acrescenta a linha da evolução do novo.

**Conteúdo, nesta ordem:**

1. **O título**, com *"{n} sessões registradas com este objetivo"*, e o seletor
   "Objetivo". O endereço aceita `?objetivo=`, para abrir num objetivo certo.
2. **"Na clínica, sessão a sessão"**: o gráfico "Tentativas independentes por
   sessão", com a linha "critério de domínio · {n}%" e o botão para ver como
   tabela. Um ponto por sessão encerrada em que o objetivo foi trabalhado; a
   sessão em andamento não entra. Sem nenhuma: *"Nenhuma sessão encerrada
   registrou tentativas deste objetivo ainda."*
3. **O bloco do domínio:**
   - o título: "Critério de domínio atingido" ou "Ainda não atingiu o critério
     de domínio";
   - *"O critério é {n}% em {n} sessões consecutivas."* e a etiqueta "Não
     iniciado", "Em aquisição" ou "Dominado";
   - critério atingido, no plano vigente: *"A promoção a dominado não é
     automática: depende da sua confirmação."* e o botão "Confirmar o domínio";
   - a confirmação é em duas etapas: *"Confirmar o domínio deste objetivo?"*,
     *"O objetivo passa a dominado e isso fica registrado com o seu nome. Não há
     como desfazer pela tela."*, com "Confirmar o domínio" e "Cancelar";
   - confirmado: *"Domínio confirmado. O objetivo passa a constar como dominado
     no plano."* Depois, o bloco diz "Objetivo dominado" e *"Domínio confirmado
     em {data}."*;
   - critério não atingido: *"O status atual do objetivo é definido por você,
     no plano."*, sem botão;
   - plano fora de vigência: a situação do critério, sem botão, e *"O domínio se
     confirma no plano vigente."*
4. **"Comparação entre os três contextos"**: três faixas paralelas, clínica,
   casa e escola, na mesma linha do tempo, cada uma com a sua escala.

**As três medidas têm naturezas diferentes:** percentual de tentativas na
clínica, escolha em três opções em casa e intensidade de 1 a 5 na escola.

- Nunca vão para a mesma escala, e não se calcula média entre elas.
- Em casa, contam os registros das atividades **deste** objetivo, inclusive as
  encerradas. Na escola, as ocorrências do **aluno**: a ocorrência escolar não
  tem objetivo.
- A comparação só aparece com ao menos cinco registros, em três semanas
  distintas, em cada contexto. As semanas são as do calendário de Manaus.
- Abaixo disso: "Dados insuficientes para comparar", *"A comparação só aparece
  com pelo menos 5 registros distribuídos em 3 semanas em cada contexto. Abaixo
  disso, a leitura seria enganosa."*, e o que falta em cada contexto, como
  *"Faltam 2 registros e 1 semana na escola."*

**Regras:**

- quem promove a dominado é o profissional, nunca o sistema. O servidor
  reconfere o plano e o critério antes de gravar, e grava uma vez só: de duas
  confirmações ao mesmo tempo, uma grava, e a outra ouve *"Este objetivo já está
  marcado como dominado."*;
- só a equipe do paciente e a coordenação abrem. Fora do alcance: *"Esta
  evolução não é do seu alcance"*, *"O paciente não está entre os que você
  acompanha. Se precisar consultar, fale com a coordenação da clínica."*, e a
  negativa entra na trilha (regra 6);
- sem plano: *"Este paciente ainda não tem plano terapêutico, então não há
  objetivo para acompanhar."* Plano sem objetivos: *"O plano deste paciente
  ainda não tem objetivos."*

## 9 · Prescrever atividade para casa · no ar
`/app/clinica/pacientes/:id/atividades` · Profissional da clínica da equipe,
Coordenador clínico · UC07 (item 15)

"O que a família faz entre uma sessão e outra, escrito na linguagem de quem vai
ler".

**Atividades ativas**, cada uma com:

- o título, o objetivo e a data da prescrição. Se o objetivo saiu do plano
  vigente: *"Objetivo fora do plano vigente."*;
- **a adesão em contagem, nunca em percentual**: *"{n} registros nos últimos 7
  dias · prescrita {n} vezes por semana"*, e embaixo "sozinho · com ajuda · não
  quis". "Não quis" conta como registro: a família tentou. Os 7 dias são os do
  calendário de Manaus, o mesmo do registro;
- "Ver o histórico": o que a família registrou, do mais recente para o mais
  antigo, com a data, como foi, quem registrou e a observação;
- "Encerrar atividade": *"“{título}” foi encerrada. A família não vê mais esta
  atividade."* O histórico continua.

**Prescrever nova:**

| Campo | Regra |
|---|---|
| Objetivo do plano | Só do plano **vigente**. *"Atividade sem objetivo não existe: a família precisa saber para que serve."* |
| Título | Obrigatório, até 120 caracteres. *"Como a família vai chamar esta atividade."* |
| Descrição | Até 1.000. *"Uma frase sobre o que fazer e quando."* |
| Passos | De 1 a 10, um por linha, cada um até 300 |
| Dicas | Até 1.000 |
| Frequência semanal | De uma a sete vezes, escrita em palavras: "três vezes por semana" |
| Vídeo | Opcional. Só endereço que comece com `https://`, até 500 caracteres |

- Ao lado, "Como a família vai ver": a prévia do cartão da tela 16, com o
  "Para que serve" do objetivo escolhido e o link "Ver o vídeo" quando houver.
- Prescrita: *"“{título}” foi prescrita. A família já pode ver a atividade."*
- Sem plano vigente: *"Para prescrever, o paciente precisa de um plano
  vigente."*

**Regras:**

- a escrita é em linguagem cotidiana, e é do profissional: o sistema não
  reescreve o texto nem gera versão simplificada;
- a validação é a mesma na tela e no servidor (`validarNovaAtividadeCasa`, no
  `compartilhado`). O banco confere de novo o título, a descrição, as dicas, a
  quantidade de passos, a frequência, o vídeo e a observação da família. Os 300
  caracteres de cada passo, só a validação confere;
- **o vídeo só vale com `https://`.** Um endereço `javascript:` no link
  executaria código na tela de quem tocasse nele: a da família, ou a do
  profissional, na prévia;
- prescrever e encerrar são da equipe do paciente e da coordenação. Fora do
  alcance: *"Estas atividades não são do seu alcance"*, e a negativa entra na
  trilha (regra 6).

## 10 · Emitir relatório de evolução · no ar
`/app/clinica/pacientes/:id/relatorio` · Profissional da clínica da equipe,
Coordenador clínico · UC09 (item 18)

"Documento clínico: o que sair aqui fica guardado como saiu, e a emissão entra
na auditoria".

**Conteúdo:**

- **"O que entra no relatório"**: o período, em dias; os objetivos do plano
  vigente; e o destinatário, "Equipe e outros profissionais" ou "Família";
- **"Considerações do profissional"**: *"A sua leitura do período. É esta parte
  que o relatório existe para carregar."* Obrigatórias ao emitir, até 4.000
  caracteres, e nunca geradas;
- **a prévia**, com o mesmo desenho do documento emitido: o que se confere
  antes de emitir é o que sai;
- "Emitir relatório";
- **"Relatórios emitidos"**, do mais recente para o mais antigo. Cada um abre a
  tela 10b.

**O documento** traz o paciente e o nascimento, o período, o destinatário e as
sessões no período. Por objetivo: o domínio, a redação, o critério, as sessões
com o objetivo, o que mudou no período e a situação. No fim, as considerações.

- **Para a família:** a redação acessível e os números em palavras, como
  *"conseguir 8 de cada 10 vezes, em 2 sessões seguidas"*. Nenhum percentual e
  nenhuma redação técnica.
- **Para a equipe:** a redação técnica e o percentual.
- Contam as sessões encerradas cujo início cai no período, em dias de Manaus.
  A sessão em andamento não entra.

**Recusas** (`validarPedidoRelatorio`, a mesma na tela e no servidor):

- *"Escolha o período do relatório."*, *"O fim do período não pode ser anterior
  ao início."* e *"O período não pode passar de hoje."*;
- *"Escolha ao menos um objetivo para o relatório."* e *"Um dos objetivos
  escolhidos não é do plano vigente deste paciente."*;
- sem considerações: *"O relatório é a sua leitura clínica, não só os números.
  Escreva as suas considerações — elas não são geradas pelo sistema."*;
- sem registro no conselho: *"Complete o seu registro no conselho em Perfil e
  preferências antes de emitir um relatório."*;
- sem plano vigente: *"Para emitir, o paciente precisa de um plano vigente."*,
  e a coluna da prévia não aparece.

**Regras:**

- é documento clínico: só a equipe do paciente e a coordenação. Escola,
  família e administração nunca alcançam (regra 3), e a negativa entra na
  trilha;
- leva o nome e o registro no conselho de quem emite, como estavam no dia;
- a prévia, a emissão, a lista e a abertura entram na trilha, uma linha cada,
  com o paciente;
- de um paciente para outro, a tela recomeça: nada do pedido anterior vai
  junto;
- a família não abre o relatório pelo sistema: recebe a cópia impressa ou o PDF
  das mãos do profissional.

## 10b · Relatório emitido · no ar
`/app/clinica/pacientes/:id/relatorio/:relatorioId` · Profissional da clínica
da equipe, Coordenador clínico · UC09 (item 18)

"Documento emitido. Não se regenera: é esta cópia que a família ou o outro
profissional recebeu".

- O documento como saiu e, embaixo, *"Emitido por {nome} · {registro} · {data}
  às {hora}"* e *"Resumo do conteúdo: sha256:…"*.
- **A conferência:** ao abrir, o navegador recalcula o resumo do conteúdo
  guardado e compara com o que foi gravado na emissão.
  - Igual: *"Conteúdo conferido: igual ao emitido em {data} às {hora}."*
  - Diferente: "O conteúdo não confere com a emissão", *"O resumo calculado
    agora é diferente do que foi gravado quando o relatório saiu. Não use esta
    cópia como documento: procure a coordenação da clínica."*
- "Imprimir ou salvar em PDF", pela impressão do navegador. A folha impressa
  leva o cabeçalho do relatório, a assinatura, o resumo e a conferência.

**O emitido não muda:** o banco guarda o texto exato do conteúdo e recusa
`UPDATE`, `DELETE` e `TRUNCATE` (`docs/09`). Uma sessão registrada depois, no
mesmo período, muda a prévia da tela 10, e não o emitido.

## 26 · Trilha de autonomia · no ar
`/app/clinica/pacientes/:id/trilha` e `/app/familia/filhos/:id/trilha` ·
Profissional da clínica, Coordenador clínico, Responsável · UC23 (item 24)

É a versão mínima da Trilha de Autonomia do pré-projeto (objetivo 5.6,
`docs/08`): nenhum dado novo, só o que a equipe já escreveu, **byte a byte**
(regra 4). Uma folha só, a mesma nas duas áreas.

**Entrada:** o botão "Trilha de autonomia", o último das ações da ficha (tela
5), e o link no painel da família (tela 15).

**A folha:**

- título "Trilha de autonomia", o nome do cadastro, *"Emitida em {data}"* e o
  subtítulo fixo *"Escrito pela equipe clínica. Vale para a escola, o trabalho
  e outros espaços do dia a dia."*;
- **"Habilidades que {primeiro nome} já domina"** (o Currículo de Habilidades
  Funcionais): os objetivos dominados do plano vigente, na redação acessível,
  cada um com *"✓ desde {mês} de {ano}"*, do mais recente para o mais antigo;
- **"Como apoiar {primeiro nome}"** (o Perfil de Suporte): os cartões de
  estratégia dos objetivos do plano vigente, com o título simples, "O que
  fazer", "O que evitar" e "Sinal de alerta", na ordem em que foram escritos;
- "Imprimir": a folha vai para o papel sem a barra, o menu e os botões, como o
  relatório (tela 10b).

**Vazios:** *"Ainda não há habilidades dominadas registradas. Elas aparecem
aqui quando a equipe confirma o domínio de um objetivo."* e *"A equipe ainda
não escreveu estratégias para {nome}."*

**Regras:**

- **sem domínio, sem redação técnica, sem percentual, sem nível de suporte**:
  a área da família nunca recebe o domínio (tela 15), e a folha é o que a
  família leva para fora. O servidor nem lê esses campos;
- o mês do domínio, e não o instante, no calendário de Manaus (minimização);
- quem lê: a equipe do paciente, a coordenação e qualquer responsável
  vinculado, legal ou não. A escola, a administração e quem não tem vínculo
  recebem *"Esta trilha não é do seu alcance"*, e a negativa entra na trilha;
- cada leitura deixa uma linha na trilha, com o paciente: *"Trilha de
  autonomia: N habilidades dominadas e M estratégias."* — conta, sem copiar o
  texto.

---

# Coordenação

## 11 · Indicadores da clínica · no ar
`/app/coordenacao` · Coordenador clínico · UC18 (item 19)

É a tela de entrada da coordenação. Subtítulo: *"A visão de gestão da clínica,
diferente do painel de quem atende"*.

**Conteúdo, nesta ordem:**

1. **"A clínica em números"**, cada número com o seu período embaixo:
   - "Pacientes em acompanhamento", em {hoje};
   - "Sessões realizadas", nos últimos 7 dias;
   - "Objetivos dominados", nos últimos 30 dias;
   - "Planos com revisão prevista", nos próximos 30 dias.
2. **"O que precisa de atenção"**, em quatro grupos. Cada um mostra os cinco
   mais urgentes, com "Ver todos os {n}" quando há mais, ou *"Nenhum no
   momento."*:
   - "Planos sem revisão há mais de 90 dias": *"{nome} — N dias sem revisão"*,
     e leva ao plano (tela 6);
   - "Pacientes sem sessão há mais de 15 dias": *"N dias sem sessão"* ou
     *"nenhuma sessão registrada"*, e leva à ficha (tela 5);
   - "Consentimentos escolares vencendo em 30 dias": *"vence em N dias · a
     renovação é da família"*, e leva à ficha;
   - "Objetivos sem novo melhor resultado há 8 sessões ou mais": *"N sessões
     sem novo melhor resultado"*, e leva à evolução daquele objetivo (tela 8).
3. **"Sessões por profissional"**, em barras, nos últimos 30 dias. Aparece
   quem tem o perfil de profissional da clínica, mais quem conduziu sessão no
   período.
4. **"Ponte clínica–escola"**:
   - "Escolas com vínculo ativo";
   - "Ocorrências relatadas pela escola", nos últimos 30 dias;
   - "Tempo até a leitura clínica": a mediana, em horas até 48 h e em dias
     depois disso. Com menos de três leituras: *"Poucas leituras no período
     para calcular."*;
   - sempre visível, quantas ocorrências aguardam a leitura clínica e há
     quantos dias está a mais antiga, ou *"Nenhuma ocorrência aguardando
     leitura."*

**Regras:**

- só a coordenação. Os outros perfis recebem acesso negado, que entra na
  trilha;
- **a janela é móvel**, contada em dias de Manaus com hoje incluído, e não mês
  civil. Os rótulos dizem as datas: *"nos últimos 7 dias (10 a 16/11)"*;
- **usa mediana, e não média**: um atraso isolado não move o número da
  clínica;
- **conta e aponta, sem descrever conteúdo clínico.** Do servidor sai só
  número, motivo, o identificador e o nome do paciente;
- só o plano **vigente** de paciente ativo entra nos planos sem revisão, nas
  revisões previstas e nos objetivos parados;
- a escola conta com professor de vínculo ativo e consentimento vigente;
- o tempo da ponte corre do registro da escola, e não de quando o fato
  aconteceu: a clínica só pode ler o que já foi registrado;
- os limiares são os de `compartilhado/src/dominio/regras.ts`, os mesmos das
  telas de quem atende; a janela, os rótulos e a ordem, os de
  `compartilhado/src/dominio/indicadores.ts`, os mesmos no servidor e no mock.

**Trilha:** cada abertura grava quatro linhas, uma por grupo de alertas, sem
paciente: o alerta aponta, não descreve. Quando a coordenação abre o destino,
a leitura entra na trilha lá, com o paciente. Os números, as sessões por profissional e a
ponte não nomeiam paciente e não gravam leitura (`docs/06`).

**Sem nenhuma sessão iniciada** (o agendamento não conta), a tela inteira dá lugar a *"Os indicadores
aparecem depois das primeiras sessões"*, *"Assim que a equipe registrar
atendimentos, este painel passa a contar sessões, acompanhar planos e apontar o
que precisa de atenção."*, com o botão "Cadastrar paciente". É o que a versão
publicada mostra enquanto o banco está vazio; com pacientes e nenhuma sessão
iniciada, os alertas também ficam escondidos.

## 12 · Validar planos terapêuticos · no ar
`/app/coordenacao/planos` · Coordenador clínico · UC17

**Conteúdo:**

- **fila "Aguardando validação"**:
  - cada item: paciente, autor ("Nome · Especialidade"), data de envio e número
    de objetivos;
  - 10 por página;
- **o plano aberto:**
  - autor, datas e, para cada objetivo, as duas redações **lado a lado**;
  - o critério;
  - a coordenação confere *"inclusive se a redação acessível é mesmo
    acessível"*;
- **decisão:**
  - "Aprovar plano": passa a vigente;
  - "Devolver para ajuste": exige o campo "O que precisa mudar".

**Regras:**

- validar é a função da coordenação: ela lê e decide **só o plano que está
  aguardando validação**, mesmo de paciente de fora da equipe, sem supervisão
  (item 27). O resto da ficha continua pedindo o motivo;
- devolver exige observação. Sem ela: *"Escreva o que precisa mudar. Devolução
  sem justificativa não ensina nada a quem recebeu."*;
- **quem escreveu o plano não o valida**: *"A validação precisa de outra pessoa
  da coordenação"*, e os botões de decisão somem;
- a decisão entra na trilha, com quem decidiu e quando.

**Fila vazia:** *"Nenhum plano aguardando validação"*, com o link para a lista
de pacientes. O histórico das decisões fica na trilha (tela 13), pelo link "Ver as
validações no registro de auditoria", que abre a tela 13 já filtrada.

## 13 · Registro de auditoria · no ar
`/app/coordenacao/auditoria` · Coordenador clínico · UC19 (item 17)

Esta tela é a resposta da LGPD, art. 37: quem tocou em que dado do paciente,
quando e de que origem, e também quem tentou e foi recusado.

"Quem acessou o quê, quando e de onde — inclusive o acesso que foi negado".

**Conteúdo, nesta ordem:**

1. **"Registro imutável"**: *"Nada aqui pode ser editado ou excluído, nem por
   esta tela nem por nenhuma outra. É o que sustenta o artigo 37 da LGPD: a
   trilha só serve como prova se ninguém puder retocá-la."*
2. **Os filtros:**
   - "Só tentativas negadas", um atalho, e "Limpar os filtros";
   - "De" e "Até", em dias do calendário de Manaus;
   - "Ação", "Usuário" e "Entidade";
   - "Paciente": busca pelo nome, com sugestões a partir de duas letras (item
     17b). A lista não para nos 100 primeiros.
   O filtro vive no endereço: o botão voltar funciona, e o recorte pode ser
   enviado a outra pessoa.
3. **"{n} registros encontrados."** e "Exportar em CSV".
4. **A tabela**, 20 por página, do mais recente para o mais antigo: data e hora
   em Manaus, usuário, perfil, ação, entidade, origem e detalhe.
   - A ação aparece com símbolo e texto: "Concessão de acesso", "Revogação de
     acesso", "Leitura autorizada", "Tentativa negada", "Criação" e
     "Alteração".
   - A entidade aparece por extenso, no filtro e na tabela: "Plano
     terapêutico", "Registro de auditoria" (item 17b). O endereço guarda o nome
     técnico.
   - O usuário e o perfil são os do momento do registro, e não os de hoje. Sem
     ninguém logado, como no aceite de convite que falhou: "Sem sessão".
   - Quando o registro guardou a versão anterior, "Ver o que havia antes" mostra
     os campos que mudaram, por nome, e não em JSON.
   - Em telas estreitas, a tabela rola dentro do próprio quadro, e a página não
     rola para o lado.

**Filtro errado** (`validarFiltroAuditoria`, a mesma validação na tela e no
servidor): a tela diz o que corrigir, em "Confira o filtro", e não pede a trilha
ao servidor.

- *"Escreva a data de início do período."* e *"Escreva a data de fim do
  período."*;
- *"O fim do período não pode vir antes do início."*;
- *"Escolha uma pessoa da lista."*, *"Escolha um paciente da lista."*, *"Escolha
  uma ação da lista."* e *"Escolha uma entidade da lista."*

**Exportação:**

- leva todos os registros do filtro, e não só a página, num arquivo
  `auditoria-AAAA-MM-DD.csv`, com o dia de Manaus;
- abre no Excel com os acentos certos, e uma célula que começa com "=" não vira
  fórmula;
- a primeira coluna é "Data e hora (Manaus)", como na tela, e a última,
  "Instante (UTC)", o instante exato (item 17b);
- acima de 10.000 registros, nada sai: *"O recorte tem mais de 10.000
  registros. Reduza o período ou use outro filtro."*;
- exportado: *"Arquivo gerado com todos os registros do filtro. A exportação
  ficou registrada na própria trilha."*

**Regras:**

- a trilha registra toda leitura e escrita de dado do paciente, a concessão e a
  revogação de acesso, e a **tentativa negada** (regra 6);
- **ler a trilha também entra nela**: cada consulta e cada exportação deixam
  uma linha, com o filtro descrito e, quando há, o paciente. A lista de pessoas
  do filtro vem da trilha inteira, e buscá-la não deixa linha. Já a busca de
  paciente e a leitura do nome do escolhido deixam linha, como em qualquer
  tela: são leituras de dado do paciente;
- só a coordenação abre. A negativa de qualquer outro perfil entra na trilha;
- a consulta da coordenação sem filtro de paciente aparece também na trilha
  administrativa da tela 25. É proposital: quem vigia a trilha também é
  vigiado, e nela não há dado clínico;
- o IP de origem fica no banco, por minimização: não aparece na tela nem no
  CSV;
- nenhuma tela edita ou exclui um registro, e não existe rota para isso. O
  banco recusa por gatilho (`docs/09`).

---

# Administração

## 14 · Usuários e perfis · no ar
`/app/admin/usuarios` · Administrador · UC20

**Criar conta para a equipe:**

- campos: nome, e-mail e perfis;
- só perfis de equipe: Profissional da clínica, Coordenador clínico e
  Administrador;
- a especialidade é obrigatória para o profissional da clínica;
- ao marcar "Coordenador clínico" (item 27): *"A coordenação valida planos, vê
  os indicadores e a trilha. Para abrir a ficha de paciente fora da própria
  equipe, precisa escrever o motivo, que fica registrado e a equipe do paciente
  vê."*;
- o registro no conselho é opcional aqui, sem dica (item 21). Quem o completa
  é o próprio dono, na tela 21;
- a partir de 1024px, nome, e-mail, especialidade e registro ficam numa linha
  (item 21);
- *"Esta tela cadastra apenas a equipe da clínica. O responsável nasce do
  vínculo com o paciente, e o professor, do convite da família."*;
- a conta nasce sem senha conhecida. O link de primeiro acesso vai por e-mail
  à pessoa e aparece para o administrador, com "Copiar link", como na tela 5
  (item 23). O link para nova senha, com motivo, também vai por e-mail.

**Lista:**

- busca por nome ou e-mail, e filtros por perfil e situação;
- colunas: nome, e-mail, perfis, situação e último acesso, ou "Aguardando
  primeiro acesso";
- 10 por página.

**Gerenciar uma conta:**

- **Equipe:**
  - editar perfis;
  - enquanto a pessoa não definiu a senha: "Gerar novo link de acesso", sem
    motivo. O anterior deixa de valer;
  - depois que ela definiu a senha: **"Gerar link para nova senha"**, com motivo
    obrigatório, de até 500 caracteres, que vai para a trilha com o nome de
    quem gerou (item 13). O servidor recusa o link sem motivo para quem já tem
    senha.
- **Professor:** o perfil é só leitura, e há "Gerar link para nova senha", com
  motivo, como na equipe. Era a lacuna da escola: antes do item 13, o professor
  não tinha como recuperar a senha.
- **Responsável:** o perfil é só leitura, com a nota de que o link dele é da
  coordenação (tela 5). O servidor recusa o administrador, e a recusa fica na
  trilha.
- **Desativar, em duas etapas, e reativar.**

O link de nova senha funciona como o do item 8: ao ser usado, a senha anterior
deixa de valer e as sessões se encerram. No acesso seguinte, a pessoa vê o
aviso da moldura com o nome de quem gerou. O formulário do motivo recebe o foco
ao abrir e no erro, e o devolve ao botão ao cancelar.

**Regras:**

- desativar, nunca excluir: o histórico clínico precisa manter a autoria;
- o administrador não desativa a si mesmo;
- o administrador não alcança dado clínico (regra 3).

**Para testar a tela 5 com a coordenação:** cadastre aqui uma conta com o perfil
Coordenador clínico, ou marque esse perfil numa conta da equipe.

## 25 · Trilha administrativa · no ar
`/app/admin/trilha` · Administrador · UC19 (o administrador como segundo ator,
só com o recorte administrativo)

O administrador também é auditado (LGPD, art. 37), mas a trilha que ele lê não
tem dado clínico (regra 3). A coordenação lê a trilha clínica na tela 13.

**O que aparece:** só registros que, ao mesmo tempo, **não têm paciente** e são
de uma entidade da lista: `Usuario`, `Profissional`, `Escola` e
`RegistroAuditoria`. As duas condições são necessárias:

- há registro clínico sem paciente, como a leitura da lista de pacientes, que a
  lista de entidades barra;
- há registro de conta com paciente, como o link do responsável, que a falta de
  paciente barra.

**Colunas:**

- data e hora, no fuso de Manaus;
- quem agiu, com o nome e o perfil como eram;
- a ação;
- a entidade e o detalhe;
- o que mudou (o valor anterior). Na conta, ele aparece para os perfis e a
  situação; no profissional, para a especialidade e o registro no conselho.

O IP não aparece na tela.

**Filtros:** período, pessoa e ação. São 20 por página, do mais recente para o
mais antigo.

**Regras:**

- não se edita, não se apaga e não se exporta;
- ler a trilha também entra na trilha;
- senha e tokens nunca aparecem: nem resumo, nem valor anterior;
- salvar sem mudar nada não gera registro;
- o detalhe usa os nomes de tela dos perfis ("Profissional da clínica"). Os
  registros gravados antes de 26/10 podem trazer o nome interno, como
  "TERAPEUTA": a trilha é imutável, e eles ficam como foram gravados;
- **a escola cadastrada por uma família aparece sem o nome de quem
  cadastrou**: "Um responsável". O administrador precisa da escola para cuidar
  do cadastro, e não de saber qual família está ligada a ela. O nome continua
  guardado no banco, e o filtro por pessoa não traz esses registros.

---

# Área da família

## 15 · Painel da família · no ar
`/app/familia` · Responsável · UC13

**Conteúdo:**

- "Como {nome} está indo";
- seletor "Ver o painel de", quando há mais de um filho;
- **"Como está indo"**:
  - cada objetivo só na redação acessível, em texto corrido e sem negrito
    (item 20);
  - um medidor de frequência em palavras;
  - "Já consegue sozinho" quando o objetivo foi dominado;
- o link **"Trilha de autonomia"**, no fim de "Como está indo", para o filho
  escolhido (tela 26, item 24);
- **"Atividades desta semana"** (item 15): as atividades ativas, cada uma com
  o título, a frequência em palavras e o botão "Abrir e registrar". Sem
  atividade: *"Nenhuma atividade para fazer em casa agora. Quando a equipe
  sugerir uma, ela aparece aqui."*;
- **"Acesso da escola"**: uma linha por autorização, com a situação em palavras
  e quem acessa.

**Regras:**

- **nenhum termo clínico nesta área**;
- sem percentual cru: "6 ou 7 de cada 10 vezes" comunica, e "65%" não;
- a família lê só os objetivos do plano **vigente**, já conferido pela
  coordenação;
- no cabeçalho, o papel é o parentesco com o filho escolhido;
- a atividade encerrada pela equipe sai da lista. Quem decide é o servidor, e
  não a tela.

**Vazios:**

- sem criança vinculada: *"Fale com a clínica para que o vínculo seja
  registrado."*;
- sem objetivos: *"A equipe ainda não registrou objetivos para {nome}."*;
- sem acesso de escola, quem não é responsável legal lê *"Somente o
  responsável legal pode autorizar."*

## 16 · Atividade em casa · no ar
`/app/familia/atividades/:id` · Responsável · UC14 (itens 15 e 15b)

**Conteúdo, nesta ordem:**

1. **A atividade:**
   - o título e *"Sugerida pela equipe em {data}"*;
   - **"Para que serve"**: o objetivo, só na redação acessível (item 15b);
   - a frequência em palavras e a descrição;
   - "Ver o vídeo", quando houver: abre em outra aba;
   - "Como fazer", com os passos numerados, e as dicas.
2. **"Como foi hoje?"**:
   - "Fez sozinho", "Fez com a minha ajuda" ou "Não quis fazer hoje";
   - "Quer contar alguma coisa? (opcional)", até 500 caracteres;
   - sem escolha: *"Falta escolher como foi hoje. Toque em uma das três
     opções acima."*;
   - salvo: "Registro salvo", *"O profissional vai ver isso antes da próxima
     sessão. Obrigado por registrar."*
3. **"O que você já registrou"**: a data, como foi e a observação. Quando quem
   registrou foi outro responsável, o nome dele aparece (item 15b).

**Disposição** (item 20): a tela ocupa a largura. A partir de 1024px, a
atividade fica à esquerda, e o "Como foi hoje?" e o histórico, à direita; abaixo
disso, um embaixo do outro, nesta ordem.

**Um registro por dia** (item 15):

- vale por atividade, no dia do calendário de Manaus, e é o banco que garante,
  com um índice único;
- **já registrado hoje** (item 15b), o "Como foi hoje?" dá lugar a *"Você já
  registrou hoje. Amanhã dá para registrar de novo."*, ou a *"Hoje já foi
  registrado por {nome}. Amanhã dá para registrar de novo."*;
- se dois responsáveis tocarem ao mesmo tempo, o servidor grava um e recusa o
  outro. A tela de quem foi recusado se refaz: o formulário dá lugar a *"Hoje
  já foi registrado por {nome}. Amanhã dá para registrar de novo."*, e o foco
  vai para esse aviso.

**Atividade encerrada pela equipe:**

- sai do painel da família (tela 15);
- aberta pelo endereço, mostra *"Esta atividade foi encerrada pela equipe."* e
  *"O que você registrou continua guardado, logo abaixo."*, sem o "Como foi
  hoje?";
- quem tocar "Salvar" no instante em que ela é encerrada vê a tela se refazer
  com o aviso de encerrada: o servidor confere e grava na mesma transação.

**Regras:**

- qualquer responsável vinculado vê e registra, legal ou não;
- **nenhum termo clínico**: do objetivo, só a redação acessível;
- o que a família escreve fica no registro, e não na trilha. A trilha diz só
  que ela registrou (regra 6);
- não encontrada: *"Não encontramos esta atividade"*, *"O endereço pode estar
  incompleto. Volte ao início e abra a atividade por lá."*

## 17 · Autorizar o acesso da escola · no ar
`/app/familia/consentimento` · Responsável · UC11, UC12, UC21

**Regra 1:** só o **responsável legal** concede. **Qualquer responsável
vinculado** encerra. Quem não é responsável legal lê: *"Somente o responsável
legal pode autorizar uma escola. Você pode encerrar um acesso já autorizado."*

**Conceder, em duas etapas:**

1. **"Autorizar uma escola":**
   - **Escola:** escolhida da lista, ou cadastrada pela família.
     - Ao cadastrar (nome, rede de ensino, município), o sistema procura nomes
       parecidos no mesmo município: *"É uma destas?"*.
     - Escolher uma das parecidas mantém as autorizações todas na mesma escola.
     - *"O acesso vale para esta escola. Outra escola precisa de uma
       autorização própria."*
   - **"O que a escola poderá acessar":** "Cartão de estratégias" e "Registrar o
     que acontece na escola", os dois marcados.
   - **"O que a escola nunca verá":** a mesma lista da tela 2, junto da
     autorização.
   - **"Autorizar até":** *"Depois dessa data o acesso se encerra sozinho, sem
     você precisar fazer nada."*
2. **"Leia antes de autorizar":**
   - o termo inteiro, com os dados preenchidos;
   - os botões "Autorizar" e "Voltar e corrigir".

**Depois de conceder:**

- aparece o convite, para entregar ao professor: *"vale para um único cadastro e
  expira em {data}, às {hora}"* (72 horas);
- **o link aparece uma vez**;
- "Gerar novo convite" fica com o responsável legal, enquanto o acesso está
  vigente e o professor não entrou. O anterior deixa de valer.

**Autorizações deste filho:**

- cada uma mostra escola, professor ("Ainda sem professor cadastrado"), turma,
  data da autorização, validade e escopos;
- a etiqueta é "Acesso ativo", "Acesso encerrado", "Prazo terminado" ou "Acesso
  ainda não começou";
- **"Encerrar este acesso"**, em duas etapas: *"A partir de agora a escola
  deixa de ver o cartão de estratégias e não consegue mais registrar
  ocorrências."* **Vale na hora** (regra 5);
- **"Ver o termo que aceitei"** reconstrói o texto e confere com o resumo
  guardado:
  - *"Conferido: nada mudou nesta autorização desde {data}."*;
  - ou *"O texto não confere com o resumo registrado. Avise a clínica."*

**Regras:**

- a situação (vigente, encerrado, vencido, aguardando início) deriva das datas
  a cada leitura (regra 5);
- o termo não é guardado: guarda-se a versão e o resumo (`hashTermo`).

---

# Área da escola

## 22 · Meus alunos · no ar
`/app/escola` · Professor / AEE · UC15, UC21

É a entrada do professor.

**Linhas:**

- **acesso vigente:** o nome leva ao cartão, com turma, turno, escopos e "Acesso
  autorizado até {data}";
- **acesso encerrado ou vencido:** a linha fica, sem link, com "Acesso
  encerrado pela família" e o que fazer: *"peça a ela um novo convite"*;
- **aluno cuja família nunca autorizou não aparece, em hipótese alguma.**

Manter a linha encerrada não vaza informação: o professor já sabia que aquele
aluno está na sua turma. Sumir sem explicação o faria supor defeito, e o passo
27 do diagrama de sequência manda informá-lo do encerramento.

**Vazio:** *"Nenhum aluno autorizado neste momento"*, com a explicação de que
quem autoriza é a família.

## 18 · Cartão de estratégias · no ar
`/app/escola/:pacienteId` · Professor / AEE · UC15, UC21

**Conteúdo:**

- "{aluno} · {turma}", com *"Orientações práticas para o dia a dia em sala. Não
  é diagnóstico nem laudo."*;
- cada estratégia: o título, "Para que serve" e os blocos "O que fazer", "O que
  evitar" e "Sinal de alerta". Uma linha separa uma estratégia da outra;
- no rodapé: *"Autorizado pela família até {data}. Sua consulta fica
  registrada."*;
- "Registrar uma ocorrência", só quando a família autorizou o registro. A
  resposta do cartão traz os escopos (item 10).

**Regras:**

- **o consentimento é conferido antes de qualquer leitura** (regra 2), com o
  escopo;
- encerrado ou vencido, a tela diz isso, sem tela vazia:
  - *"A família encerrou este acesso."*;
  - ou *"A autorização venceu."*;
- só aparecem os cartões dos objetivos do plano vigente;
- a consulta entra na trilha.

**Disposição** (item 20):

- a partir de 1024px, os três blocos em três colunas da mesma altura;
- de 768 a 1024px, "O que fazer" e "O que evitar" lado a lado, com o sinal de
  alerta embaixo;
- abaixo de 768px, um embaixo do outro; no celular, o "Registrar uma
  ocorrência" ocupa a largura.

**Sem cartão:** *"Ainda não há estratégias para este aluno"*, e *"O profissional
da clínica escreve o cartão a partir dos objetivos do plano."*

## 19 · Registrar ocorrência · no ar
`/app/escola/:pacienteId/ocorrencia` · Professor / AEE · UC16

**Conteúdo:**

- "O que você observou?";
- *"Descreva o que aconteceu, não o que significa. A leitura clínica é do
  profissional habilitado."*;
- **só opções fechadas, sem texto livre:**
  - "O que aconteceu": saiu da sala, tapou os ouvidos, recusou a tarefa, chorou,
    agrediu-se, outro;
  - "Intensidade": de 1 a 5, com *"1 = quase não atrapalhou · 5 = precisou
    interromper a aula"*;
  - "Em que momento": entrada, atividade em grupo, recreio, troca de atividade,
    saída;
- *"Leva cerca de 20 segundos: três toques e enviar."*

**Validação:** diz o que falta: *"Falta escolher {…}. Toque em uma opção de cada
bloco acima."*

**Depois de registrar:**

- *"O registro foi guardado para a leitura da equipe terapêutica. Você não
  precisa fazer mais nada."*;
- **a correção vale por 30 minutos**: *"Você pode corrigir este registro até às
  {HH:MM}"*;
- a versão anterior fica na trilha. Depois de uma correção, a tela diz: *"A
  versão anterior continua no registro de acessos."*;
- passado o prazo: *"Fale com a equipe terapêutica se precisar de ajuste."*

**Regras:**

- a ocorrência entra na clínica como evento comportamental **preliminar** até a
  leitura clínica (telas 3 e 5);
- o servidor confere o consentimento e o escopo de registro.

---

# Apoio

## 20 · Acessibilidade e ajuda · no ar
`/app/ajuda` · todos

**Conteúdo:**

- os ajustes da interface;
- a navegação por teclado;
- os princípios da WCAG 2.2;
- as heurísticas aplicadas;
- a conformidade declarada.

As perguntas frequentes por perfil ainda não existem.

## 21 · Perfil e preferências · no ar
`/app/conta` · todos

**Cartões:**

1. **Dados da conta:** nome, e-mail e perfis, só para leitura.
2. **Dados profissionais**, para a equipe: especialidade e registro no
   conselho. Quem preenche é o próprio dono, nunca a administração. Sem o
   registro, o relatório não é emitido.
3. **Perfil ativo:** com mais de um perfil, a troca. Ela vale só para a aba,
   que é a vaga dessa conta. **Ao entrar, a conta abre no perfil de menor
   alcance** (item 27): o profissional da clínica antes da coordenação. Antes,
   abria no primeiro perfil gravado, na ordem em que as caixas da tela 14 foram
   marcadas. A tela diz isso: *"Você tem mais de um perfil. Ao entrar, a conta
   abre no de menor alcance…"*
4. **Preferências de leitura:** texto maior, alto contraste e reduzir animação.
   Ficam neste aparelho e valem inclusive na entrada.
5. **"Sair da conta":** encerra a sessão desta aba. As outras abas continuam
   com as suas contas.

---

## Lacunas conhecidas

As seis divergências achadas na revisão de 25/10 foram corrigidas no item 10
(`150b9b5`). Ficam para depois:

- o convite escolar por e-mail: a família continua entregando o link
  (item 23);
- sem conexão, só os toques: a ocorrência ABC precisa de conexão, e reabrir a
  sessão sem conexão não registra (item 22);
- o aviso dos toques recusados fica só na aba: fechá-la antes do "Entendi"
  perde o aviso (item 22);
- o ícone do app é provisório: o projeto não tem logotipo (item 22);
- a corrida entre retirar um profissional da equipe e ele iniciar a sessão no
  mesmo instante não tem teste: o início reconfere a equipe dentro da trava, mas
  nenhum teste a força (item 27, `docs/06`, 9.2);
- motivo do cancelamento e a coordenação agendar para outro profissional
  (item 19b);
- revisar um plano vigente. A família e a escola leem só o plano vigente,
  então devolver o vigente a rascunho as deixaria sem nada durante a revisão.
  O caminho certo é uma versão nova em rascunho, enquanto a vigente continua
  valendo até a coordenação aprovar a nova;
- a conferência da situação do plano e a gravação do objetivo novo não estão
  na mesma trava. Se a coordenação aprovar no mesmo instante em que o objetivo
  é gravado, ele entra (`docs/06`).
