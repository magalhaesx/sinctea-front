import { lazy, Suspense, useEffect, type ReactNode } from 'react'
import { matchPath, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { ExigePerfil } from './contexto/ExigePerfil'
import { usarSessao } from './contexto/Sessao'
import { usandoApi, type Perfil } from './servicos'
import { usarSincronizacao } from './fila'
import { AvisoDeVersao } from './pwa/AvisoDeVersao'
import { SO_CAMINHO_PRINCIPAL } from './app/caminhoPrincipal'
import { Ajuda } from './app/Ajuda'
import { Conta } from './app/Conta'
import { Convite } from './app/Convite'
import { PrimeiroAcesso } from './app/PrimeiroAcesso'
import { Entrar } from './app/Entrar'
import { LayoutApp } from './app/LayoutApp'
import { PAINEL_DO_PERFIL } from './app/perfis'
import { PainelClinica } from './app/clinica/Painel'
import { Pacientes } from './app/clinica/Pacientes'
import { NovoPaciente } from './app/clinica/NovoPaciente'
import { Ficha } from './app/clinica/Ficha'
import { AlcanceDoPaciente } from './app/clinica/AlcanceDoPaciente'
import { Plano } from './app/clinica/Plano'
import { RegistroSessao } from './app/clinica/Sessao'
import { Evolucao } from './app/clinica/Evolucao'
import { Atividades } from './app/clinica/Atividades'
import { Relatorio } from './app/clinica/Relatorio'
import { RelatorioEmitido } from './app/clinica/RelatorioEmitido'
import { PainelCoordenacao } from './app/coordenacao/Painel'
import { Auditoria } from './app/coordenacao/Auditoria'
import { Planos } from './app/coordenacao/Planos'
import { Usuarios } from './app/admin/Usuarios'
import { TrilhaAdministrativa } from './app/admin/Trilha'
import { PainelFamilia } from './app/familia/Painel'
import { Atividade } from './app/familia/Atividade'
import { Consentimento } from './app/familia/Consentimento'
import { Alunos } from './app/escola/Alunos'
import { CartaoEstrategias } from './app/escola/Cartao'
import { Ocorrencia } from './app/escola/Ocorrencia'
import { TrilhaDeAutonomia } from './app/TrilhaDeAutonomia'
import { Sobre } from './paginas/Sobre'
import { AvisoDeJanela } from './app/AvisoDeJanela'

/* Vitrine de componentes: so existe em desenvolvimento com o mock. No build
   de producao a condicao vira `false` e o modulo nem entra no pacote. */
const VitrineEstados = import.meta.env.DEV && !usandoApi
  ? lazy(() => import('./paginas/VitrineEstados').then((m) => ({ default: m.VitrineEstados })))
  : null

const CLINICA: Perfil[] = ['TERAPEUTA', 'COORDENADOR']
const TODOS: Perfil[] = ['TERAPEUTA', 'COORDENADOR', 'ADMINISTRADOR', 'RESPONSAVEL', 'PROFESSOR']

/** Titulo de documento por rota — WCAG 2.4.2 / e-MAG 3.3. */
const titulos: [padrao: string, titulo: string][] = [
  ['/sobre', 'A solução'],
  ['/app/entrar', 'Entrar'],
  ['/app/convite/:token', 'Aceitar convite'],
  ['/app/primeiro-acesso/:token', 'Definir minha senha'],
  ['/app/clinica', 'Painel do profissional'],
  ['/app/clinica/pacientes', 'Lista de pacientes'],
  ['/app/clinica/pacientes/novo', 'Cadastrar paciente'],
  ['/app/clinica/pacientes/:id', 'Ficha do paciente'],
  ['/app/clinica/pacientes/:id/plano', 'Plano Terapêutico Individual'],
  ['/app/clinica/pacientes/:id/sessao', 'Registro de sessão'],
  ['/app/coordenacao', 'Indicadores da clínica'],
  ['/app/coordenacao/planos', 'Validar planos terapêuticos'],
  ['/app/coordenacao/auditoria', 'Registro de auditoria'],
  ['/app/admin/usuarios', 'Usuários e perfis'],
  ['/app/admin/trilha', 'Trilha administrativa'],
  ['/app/familia', 'Painel da família'],
  ['/app/familia/consentimento', 'Autorizar o acesso da escola'],
  ['/app/clinica/pacientes/:id/atividades', 'Atividades para casa'],
  ['/app/clinica/pacientes/:id/evolucao', 'Evolução por objetivo'],
  ['/app/clinica/pacientes/:id/relatorio', 'Relatório de evolução'],
  ['/app/clinica/pacientes/:id/relatorio/:relatorioId', 'Relatório emitido'],
  ['/app/clinica/pacientes/:id/trilha', 'Trilha de autonomia'],
  ['/app/familia/atividades/:id', 'Atividade em casa'],
  ['/app/familia/filhos/:id/trilha', 'Trilha de autonomia'],
  ['/app/escola', 'Meus alunos'],
  ['/app/escola/:pacienteId', 'Cartão de estratégias'],
  ['/app/escola/:pacienteId/ocorrencia', 'Registrar ocorrência'],
  ['/app/conta', 'Perfil e preferências'],
  ['/app/ajuda', 'Acessibilidade e ajuda'],
  // Fora do caminho principal: so com o mock (app/caminhoPrincipal.ts).
  ...(SO_CAMINHO_PRINCIPAL ? [] : [
    ['/dev/estados', 'Vitrine de estados'],
  ] as [string, string][]),
]

/** /app manda cada perfil para o seu painel (docs/01, secao 2). */
function RaizDoApp() {
  const { perfilAtivo } = usarSessao()
  return <Navigate to={perfilAtivo ? PAINEL_DO_PERFIL[perfilAtivo] : '/app/entrar'} replace />
}

const protegida = (perfis: Perfil[], tela: ReactNode) => <ExigePerfil perfis={perfis}>{tela}</ExigePerfil>

/** Moldura minima das telas que vivem fora do /app: o site ate a etapa 9. */
function Solta({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-cromo2 p-3 sm:p-5">
      <div className="mx-auto min-w-0 max-w-5xl">{children}</div>
    </div>
  )
}

export function App() {
  const { pathname } = useLocation()
  const { usuario } = usarSessao()
  // A fila de toques da conta sobe ao abrir o app, ao voltar a conexao e de
  // tempos em tempos, em qualquer tela (item 22).
  usarSincronizacao(usuario?.id)

  useEffect(() => {
    const achado = titulos.find(([padrao]) => matchPath(padrao, pathname))
    document.title = `${achado ? achado[1] : 'SINCTEA'} · SINCTEA`
  }, [pathname])

  return (
    <>
    {/* Outra janela trocou a conta ou o perfil, ou saiu: o aviso vale para qualquer tela. */}
    <AvisoDeJanela />
    {/* Versao nova do app guardado: a pessoa decide quando atualizar (item 22). */}
    <AvisoDeVersao />
    <Routes>
      {/* A raiz leva ao login. Uma pagina institucional pode ocupa-la, se houver
          tempo (docs/07, Etapa 13). */}
      <Route path="/" element={<Navigate to="/app/entrar" replace />} />
      <Route path="/sobre" element={<Solta><Sobre /></Solta>} />

      <Route path="/app/entrar" element={<Entrar />} />
      {/* Publica: o professor ainda nao tem conta quando abre o convite. */}
      <Route path="/app/convite/:token" element={<Convite />} />
      {/* Publica: a pessoa ainda nao tem senha quando abre o link. */}
      <Route path="/app/primeiro-acesso/:token" element={<PrimeiroAcesso />} />

      <Route path="/app" element={protegida(TODOS, <LayoutApp />)}>
        <Route index element={<RaizDoApp />} />

        <Route path="clinica" element={protegida(CLINICA, <PainelClinica />)} />
        <Route path="clinica/pacientes" element={protegida(CLINICA, <Pacientes />)} />
        <Route path="clinica/pacientes/novo" element={protegida(CLINICA, <NovoPaciente />)} />
        {/* Item 27: as telas clinicas do paciente perguntam o alcance antes de abrir. */}
        <Route path="clinica/pacientes/:id" element={protegida(CLINICA, <AlcanceDoPaciente><Ficha /></AlcanceDoPaciente>)} />
        <Route path="clinica/pacientes/:id/plano" element={protegida(CLINICA, <AlcanceDoPaciente><Plano /></AlcanceDoPaciente>)} />
        <Route path="clinica/pacientes/:id/sessao" element={protegida(CLINICA, <AlcanceDoPaciente><RegistroSessao /></AlcanceDoPaciente>)} />
        <Route path="clinica/pacientes/:id/atividades" element={protegida(CLINICA, <AlcanceDoPaciente><Atividades /></AlcanceDoPaciente>)} />
        <Route path="clinica/pacientes/:id/evolucao" element={protegida(CLINICA, <AlcanceDoPaciente><Evolucao /></AlcanceDoPaciente>)} />
        <Route path="clinica/pacientes/:id/relatorio" element={protegida(CLINICA, <AlcanceDoPaciente><Relatorio /></AlcanceDoPaciente>)} />
        <Route path="clinica/pacientes/:id/relatorio/:relatorioId" element={protegida(CLINICA, <AlcanceDoPaciente><RelatorioEmitido /></AlcanceDoPaciente>)} />
        <Route path="clinica/pacientes/:id/trilha" element={protegida(CLINICA, <AlcanceDoPaciente><TrilhaDeAutonomia area="cli" /></AlcanceDoPaciente>)} />

        <Route path="coordenacao" element={protegida(['COORDENADOR'], <PainelCoordenacao />)} />
        <Route path="coordenacao/planos" element={protegida(['COORDENADOR'], <Planos />)} />
        <Route path="coordenacao/auditoria" element={protegida(['COORDENADOR'], <Auditoria />)} />

        <Route path="admin/usuarios" element={protegida(['ADMINISTRADOR'], <Usuarios />)} />
        <Route path="admin/trilha" element={protegida(['ADMINISTRADOR'], <TrilhaAdministrativa />)} />

        <Route path="familia" element={protegida(['RESPONSAVEL'], <PainelFamilia />)} />
        <Route path="familia/consentimento" element={protegida(['RESPONSAVEL'], <Consentimento />)} />
        <Route path="familia/atividades/:id" element={protegida(['RESPONSAVEL'], <Atividade />)} />
        <Route path="familia/filhos/:id/trilha" element={protegida(['RESPONSAVEL'], <TrilhaDeAutonomia area="fam" />)} />

        <Route path="escola" element={protegida(['PROFESSOR'], <Alunos />)} />
        <Route path="escola/:pacienteId" element={protegida(['PROFESSOR'], <CartaoEstrategias />)} />
        <Route path="escola/:pacienteId/ocorrencia" element={protegida(['PROFESSOR'], <Ocorrencia />)} />

        <Route path="conta" element={protegida(TODOS, <Conta />)} />
        <Route path="ajuda" element={protegida(TODOS, <Ajuda />)} />
      </Route>

      {VitrineEstados && (
        <Route path="/dev/estados" element={<Solta><Suspense><VitrineEstados /></Suspense></Solta>} />
      )}

      <Route path="*" element={<Navigate to="/app" replace />} />
    </Routes>
    </>
  )
}
