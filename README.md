# SINCTEA — Sistema Integrado de Continuidade Terapêutica no TEA

Trabalho de Conclusão de Curso · Sistemas de Informação · Centro Universitário FAMETRO

> A informação acompanha a pessoa, não a instituição.

**Autores:** Eduardo da Cruz Monteiro (2382960) · Lucas Magalhães Pinto (2394090)
**Orientadora:** Profa. Luana Leal · **Semestre:** 2026/2 · **Banca:** 14/12/2026

**Endereço:** <https://sinctea.onrender.com>. O servidor gratuito dorme depois de 15
minutos sem acesso, e o primeiro acesso depois disso leva cerca de um minuto.

---

## O problema

Segundo o Mapa Autismo Brasil (Instituto Autismos, 2026), 56,5% das pessoas com
Transtorno do Espectro Autista recebem no máximo duas horas de terapia por semana, e
16,4% não recebem nenhuma. A maior parte do tempo de vigília transcorre fora da
clínica, e o que se trabalha lá não se generaliza sozinho para casa e para a escola.

O SINCTEA não é um sistema de gestão de clínica. Ele faz a informação terapêutica
acompanhar a pessoa pelos três ambientes em que ela vive — clínica, casa e escola —,
com a família controlando cada passagem de informação para a escola.

## O que funciona hoje

O sistema é real: front-end e servidor publicados, banco PostgreSQL, contas com senha.
**Ele começa vazio.** Nenhum registro vem pré-carregado; tudo é cadastrado pelas telas.
Cada linha abaixo é coberta por teste — contra a API, no navegador ou na camada de
dados —, e o que cada um prova está em
[`docs/06-VERIFICACAO-DAS-REGRAS.md`](docs/06-VERIFICACAO-DAS-REGRAS.md).

| Área | O que funciona |
|---|---|
| Conta | Entrar, sair e trocar de perfil; até cinco contas no mesmo navegador, uma por aba; primeiro acesso por link de uso único; "Esqueci minha senha", com o link por e-mail; texto maior, alto contraste e menos animação |
| Administração | Cadastro da equipe, perfis, desativação, link de primeiro acesso e link para nova senha com motivo; a trilha administrativa (contas, links, escolas), sem dado clínico |
| Clínica | Pacientes e responsáveis; plano terapêutico com objetivos nas duas redações, validado pela coordenação; cartão de estratégias; agenda, com agendamento e cancelamento; registro de sessão, com a evolução escrita pelo profissional e o registro ABC; evolução por objetivo nos três ambientes e confirmação do domínio; atividades de casa; relatório de evolução emitido, com o resumo SHA-256 conferido na tela, e impressão; trilha de autonomia; avisos da escola e eventos comportamentais, com a leitura clínica |
| Coordenação | Indicadores da clínica e alertas; validação dos planos; registro de auditoria com filtros e exportação em CSV; link para nova senha do responsável |
| Família | Filhos e objetivos em linguagem acessível; atividades de casa e o registro do dia; trilha de autonomia, com impressão; autorizar, acompanhar e encerrar o acesso da escola; cadastrar a escola |
| Escola | Aceite do convite, lista de alunos, cartão de estratégias e registro de ocorrência, corrigível por 30 minutos — sem nenhum conteúdo clínico |
| Sem conexão | Instalável como aplicativo (PWA). Os toques do "Como foi esta tentativa?" da sessão ficam no aparelho e sobem quando a conexão volta, uma vez cada, na ordem |

Os links de acesso e de nova senha saem por e-mail pelo Resend quando o envio está
configurado no servidor; sem ele, a tela mostra o link para copiar e entregar.

### Do zero, pelas telas

1. O primeiro administrador é criado uma vez, por um comando no computador de quem
   mantém o sistema, porque nenhuma tela pode criar administrador num endereço público.
2. O administrador cadastra a equipe e a coordenação; cada pessoa define a própria
   senha por um link de uso único.
3. O profissional cadastra o paciente e o responsável, cria o plano, escreve o objetivo
   nas duas redações e o cartão de estratégias, e envia para validação.
4. A coordenação aprova o plano.
5. O profissional agenda e conduz as sessões; a família registra as atividades de casa.
6. O responsável legal autoriza uma escola, com escopo e validade, e entrega o convite.
7. O professor aceita o convite e lê o cartão de estratégias — e só ele.
8. Se a família encerra o acesso, a leitura seguinte da escola já é negada.

## Aviso

**Ambiente acadêmico. Não cadastre dados de pacientes reais.** Dado de saúde de criança
exige consentimento do responsável (LGPD, arts. 11 e 14), e o servidor fica nos
Estados Unidos (art. 33). O sistema não faz diagnóstico e não substitui o julgamento
profissional.

## As seis regras, e onde são garantidas

| Regra | Garantia |
|---|---|
| 1. Quem autoriza a escola é o responsável legal, nunca a escola. Qualquer responsável vinculado pode encerrar | Serviço do servidor, provado por teste de integração |
| 2. Nenhum dado sai da clínica sem consentimento vigente e escopo, verificados a cada leitura | Serviço do servidor, a cada leitura, por teste |
| 3. A escola nunca acessa evolução, plano, diagnóstico ou histórico | Projeção explícita do cartão, por teste |
| 4. Todo objetivo tem duas redações, e a acessível é escrita pelo profissional | Modelo de dados e validação; nenhum texto é gerado |
| 5. Encerrar o acesso vale na hora | Verificação a cada leitura, por teste |
| 6. Toda leitura e escrita de dado do paciente, e toda tentativa negada, é registrada | Interceptador do servidor; *trigger* no PostgreSQL recusa alterar ou apagar a auditoria |

Cada regra foi quebrada de propósito para confirmar que o teste falha. O registro está
em [`docs/06-VERIFICACAO-DAS-REGRAS.md`](docs/06-VERIFICACAO-DAS-REGRAS.md), inclusive
as quebras que não derrubaram teste.

Além delas: senha guardada só em argon2id; sessão no servidor com cookie `httpOnly`;
links e convites de uso único guardados só como resumo SHA-256; limite de tentativas
de entrada e de pedidos de nova senha; a aplicação conecta ao banco com um papel que
não é dono das tabelas.

## Verificação automática

A cada envio para a `main`, o GitHub Actions roda tudo abaixo; a migração do banco e a
publicação só acontecem com tudo verde. Os números são do run de 28/11/2026 — os da cobertura, de 29/11/2026 —, e o
detalhe — inclusive o que cada verificação **não** prova — está na seção 8 do
[`docs/06`](docs/06-VERIFICACAO-DAS-REGRAS.md).

| Verificação | Resultado | Limite |
|---|---|---|
| Testes (vitest) | 809 testes em 71 arquivos, nos três pacotes e na verificação que os atravessa; os 403 do servidor rodam contra um PostgreSQL 17 de verdade | O que garante cada regra é o teste citado no `docs/06`, quebrado de propósito |
| Acessibilidade (axe, WCAG 2.2 AA) | 180 varreduras — todas as rotas de cada perfil, com o menu aberto, em 1280 e 375 px, com e sem alto contraste e texto maior —, **nenhuma violação**; o CI reprova com violação crítica ou séria | Só o que se confere por máquina, só no Chromium, sem leitor de tela; a avaliação com usuários vem antes da banca |
| Teclado | Entrar, registrar um toque e autorizar a escola, até o fim, só com teclado; o "Pular para o conteúdo" é o primeiro foco; o menu prende e devolve o foco | Três fluxos, e não todos |
| Cobertura (v8) | Cada pacote pelos próprios testes. Nas regras críticas, de 92,5% a 100% das linhas e de 71,2% a 95,8% dos ramos; o CI reprova abaixo de 60%. Servidor 87,9% das linhas; compartilhado 92,5%; front 29,6%, porque as telas são conferidas no navegador | Linha executada não é linha conferida |
| Contrato da API | [`docs/api/openapi.json`](docs/api/openapi.json), gerado do código, com os perfis e o registro na trilha de cada operação; o CI reprova o arquivo desatualizado | Os corpos de pedido e resposta não têm esquema |
| Desempenho (Lighthouse) | Tela de entrada, celular em 3G simulado: primeiro conteúdo em 1,8 s e maior conteúdo em 1,8 s (meta: menos de 2 s) | Medida de laboratório, de uma tela; não reprova o CI |
| Sem conexão | 20 sessões, 202 toques, com a rede caindo e voltando ao acaso: cada toque no servidor uma vez, na ordem, e a fila vazia | IndexedDB e trava simulados, e não os do navegador |

## Limites declarados

O que o código ainda não sustenta, e não se afirma:

- **Quem responde legalmente não se corrige.** O `responsavelLegal` do vínculo,
  respondido no cadastro, não se edita depois.
- **Sem conexão, só os toques.** Só o "Como foi esta tentativa?" funciona sem rede, e
  só com a tela da sessão já aberta; iniciar, pausar, encerrar e o registro ABC
  precisam de conexão. O app abre sem rede, mas a sessão não tem cópia no aparelho.
- **A trilha de autonomia é uma projeção mínima.** Mostra as habilidades dominadas do
  plano vigente e os cartões de estratégia, como a equipe os escreveu, sem entidade de
  registro funcional: o sistema não registra experiência de trabalho.
- **Uma instituição.** Não há isolamento entre clínicas.
- **Fora de escopo:** módulo financeiro, faturamento e TISS; homologação RNDS;
  aplicativos nativos; telessupervisão com vídeo; correlação de contexto com
  aprendizado de máquina; integração com wearables; fila de processamento
  assíncrono.

## Arquitetura

| | |
|---|---|
| Front-end | React 18, TypeScript, Vite, Tailwind CSS; PWA |
| Servidor | NestJS sobre Node.js 22 |
| Banco | PostgreSQL 17 com Prisma, hospedado no Neon |
| Hospedagem | Render: o mesmo endereço serve o front e a API em `/api` |
| E-mail | Resend, por HTTP, sem SDK |

Um repositório, três pacotes (*npm workspaces*):

```
/                 front-end
compartilhado/    tipos, contratos e regras de domínio — o mesmo código nos dois lados
servidor/         API NestJS, esquema Prisma e migrações
verificacao/      o que atravessa os pacotes: o navegador (Playwright), o Lighthouse
                  e a fila sem conexão contra o servidor
docs/             documentação do projeto
```

A implementação simulada (`src/servicos/mock`) fica fora do pacote publicado: ela
sustenta os testes das regras na camada de dados e o desenvolvimento das telas.

## Como rodar localmente

Requer Node.js 22.

```bash
npm install
npm test                  # os três pacotes e a verificação; o servidor sobe o próprio PostgreSQL descartável
npm run test:cobertura    # o mesmo, com a cobertura e o resumo por pacote
```

**O sistema real na máquina**, com a API e um banco local. No primeiro terminal, que
fica aberto:

```bash
cp servidor/.env.exemplo servidor/.env   # o banco embutido já vem configurado
npm run banco -w @sinctea/servidor       # PostgreSQL 17 embutido, sem instalação
```

No segundo:

```bash
npm exec -w @sinctea/servidor -- prisma migrate deploy   # as migrações no banco local
npm run criar-administrador -w @sinctea/servidor -- --nome "Seu Nome" --email voce@exemplo.com
npm run build -w @sinctea/servidor
npm start -w @sinctea/servidor                           # a API em http://localhost:3000/api
```

Fora de produção, a documentação interativa da API fica em
<http://localhost:3000/api/docs>.

No terceiro, depois de criar na raiz um arquivo `.env.api` com a linha
`VITE_API_URL=/api`:

```bash
npm run dev -- --mode api   # o front em http://localhost:5173, falando com a API
```

Sem `--mode api`, `npm run dev` abre a versão simulada, com dados fictícios e entrada
de demonstração, para desenvolver as telas. Ela não vai para a versão publicada.

**A verificação no navegador**, sobre o pacote de produção, num banco descartável com
dados fictícios:

```bash
npx playwright install chromium          # uma vez
npm run build && npm run build:servidor
npm run verificar:navegador              # axe e teclado
npm run verificar:desempenho             # Lighthouse, tela de entrada, 3G simulado
npm run openapi -w @sinctea/servidor     # gera de novo docs/api/openapi.json
```

### Variáveis de ambiente

Só os nomes; nenhum valor real fica no repositório. O modelo é
[`servidor/.env.exemplo`](servidor/.env.exemplo).

| Variável | Onde | Para quê |
|---|---|---|
| `DATABASE_URL` | servidor | O banco. No ar, com o papel `sinctea_app`, que não é dono das tabelas |
| `NODE_ENV` | servidor | `production` na imagem Docker: proxy confiável, sem a documentação interativa |
| `PORT` | servidor | A porta; sem ela, 3000 |
| `PASTA_DO_FRONT` | servidor | Onde está o build do front, para servi-lo em `/` |
| `RESEND_API_KEY`, `EMAIL_REMETENTE`, `URL_PUBLICA` | servidor | O envio de e-mail. Sem a chave, o envio fica desligado e a tela mostra o link |
| `SENHA_SEMENTE` | servidor | Só para a semente de dados fictícios, que não roda em produção |
| `SHADOW_DATABASE_URL` | servidor | Só para gerar migração nova |
| `VITE_API_URL` | front | `/api`, para o front de desenvolvimento falar com a API |
| `DATABASE_URL_TESTE` | testes | O PostgreSQL do CI; sem ela, os testes sobem um embutido |
| `URL_ADMIN_VERIFICACAO`, `PORTA_VERIFICACAO` | verificação | O PostgreSQL e a porta da verificação no navegador; sem a URL, um embutido |
| `SENHA_VERIFICACAO` | verificação | Sorteada a cada execução, nunca escrita |
| `DATABASE_URL_MIGRACAO` | GitHub Actions | Segredo do job `migrar`: a URL do dono do banco, que nunca vai ao Render |

## Documentação

| Documento | Conteúdo |
|---|---|
| [`docs/01-ARQUITETURA.md`](docs/01-ARQUITETURA.md) | Pacotes, camadas, rotas e mapeamento para o banco |
| [`docs/02-DESIGN-SYSTEM.md`](docs/02-DESIGN-SYSTEM.md) | Tipografia, cores validadas, componentes e acessibilidade |
| [`docs/03-TELAS-SISTEMA.md`](docs/03-TELAS-SISTEMA.md) | Especificação de cada tela |
| [`docs/06-VERIFICACAO-DAS-REGRAS.md`](docs/06-VERIFICACAO-DAS-REGRAS.md) | O que cada teste prova, as quebras deliberadas e a verificação automática |
| [`docs/07-BACKEND.md`](docs/07-BACKEND.md) | Decisões do servidor e o plano de etapas |
| [`docs/08-ADERENCIA-AO-PRE-PROJETO.md`](docs/08-ADERENCIA-AO-PRE-PROJETO.md) | O que o pré-projeto prometeu, e o estado de cada item |
| [`docs/09-DICIONARIO-DE-DADOS.md`](docs/09-DICIONARIO-DE-DADOS.md) | Dicionário de dados, gerado do banco |
| [`docs/api/openapi.json`](docs/api/openapi.json) | O contrato da API, gerado do código |
| [`docs/uml/`](docs/uml/) | Diagrama de classes e DER |
| [`docs/USO-DA-IA.md`](docs/USO-DA-IA.md) | Como a IA foi empregada, e onde errou |

## Acessibilidade

Tipografia Atkinson Hyperlegible; cor de cada área validada por cálculo para
daltonismo; nenhuma informação depende só de cor; alvos de toque de 44 px; texto
maior, alto contraste e redução de movimento escolhidos pelo próprio usuário; o
"Pular para o conteúdo" como primeiro foco de toda tela. Referências: WCAG 2.2 AA,
e-MAG 3.1, W3C COGA e o guia GAIA. O detalhe está em
[`docs/02-DESIGN-SYSTEM.md`](docs/02-DESIGN-SYSTEM.md), e a conferência automática,
acima.
