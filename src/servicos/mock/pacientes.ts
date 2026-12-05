import type { ServicoEscola, ServicoPaciente, ServicoProfissional } from '@sinctea/compartilhado'
import { ErroServico, REDES_DE_ENSINO, type AcessoDeSupervisao, type AlcanceDoPaciente, type MembroDaEquipe, type Paciente, type PacienteDetalhe, type PacienteResumo, type Responsavel, type SituacaoPlano } from '@sinctea/compartilhado'
import { anterioresQueMudaram } from '@sinctea/compartilhado/dominio/auditoria'
import { partesDaDataCivil } from '@sinctea/compartilhado/dominio/datas'
import { jsonCanonico } from '@sinctea/compartilhado/dominio/hash'
import {
  ENTIDADE_SUPERVISAO, ESCOLHA_PROFISSIONAL, JA_DA_EQUIPE, NAO_SE_INCLUI, RESPONSAVEL_NAO_SAI, SO_A_COORDENACAO_GERE_A_EQUIPE,
  detalheDaConcessao, detalheDaEquipe, erroDoMotivoDaSupervisao, fimDaSupervisao, inicioDaTransparencia, motivoDaConcessao,
} from '@sinctea/compartilhado/dominio/supervisao'
import {
  emailValido, erroDoMotivoDaNovaSenha, escolaParecida, idadeEmAnos, normalizarEmail, paraBusca, situacaoConsentimento,
} from '@sinctea/compartilhado/dominio/regras'
import { daEquipe, exigirPacienteClinico, lerPacienteClinico } from './acesso'
import { detalheDaTrilha, trilhaDoMock } from './trilha'
import {
  auditar, banco, exigirPerfil, exigirSessao, exigirValido, gerarId, negar, paginar, relogio, responder, todosUsuarios, usuarioPorId,
} from './infra'

const normalizar = (texto: string) =>
  texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

export function situacaoPlanoDe(pacienteId: string): SituacaoPlano {
  return banco.planos.find((p) => p.pacienteId === pacienteId)?.status ?? 'SEM_PLANO'
}

export function ultimaSessaoDe(pacienteId: string): string | null {
  const datas = banco.sessoes
    .filter((s) => s.pacienteId === pacienteId && s.situacao === 'ENCERRADA' && s.inicio)
    .map((s) => s.inicio!)
    .sort()
  return datas[datas.length - 1] ?? null
}

function resumo(p: Paciente, daMinhaEquipe: boolean): PacienteResumo {
  const responsavel = usuarioPorId(p.profissionalResponsavelId)
  return {
    id: p.id,
    nome: p.nome,
    idade: idadeEmAnos(p.dataNascimento, relogio.agora()),
    nivelSuporte: p.nivelSuporte,
    profissionalResponsavel: {
      id: p.profissionalResponsavelId, nome: responsavel?.nome ?? '—',
      especialidade: responsavel && responsavel.tipo === 'PROFISSIONAL' ? responsavel.especialidade : '',
    },
    situacaoPlano: situacaoPlanoDe(p.id),
    ultimaSessaoEm: ultimaSessaoDe(p.id),
    daMinhaEquipe,
  }
}

function detalhe(p: Paciente, acessosDeSupervisao: PacienteDetalhe['acessosDeSupervisao']): PacienteDetalhe {
  const agora = relogio.agora()
  return {
    ...p,
    idade: idadeEmAnos(p.dataNascimento, agora),
    redeApoio: banco.vinculosFamiliares
      .filter((v) => v.pacienteId === p.id)
      .map((v) => {
        const resp = banco.responsaveis.find((u) => u.id === v.responsavelId)
        return {
          ...v, nome: resp?.nome ?? '—', email: resp?.email ?? '', telefone: resp?.telefone ?? '',
          primeiroAcessoPendente: (resp?.ultimoAcessoEm ?? null) === null,
        }
      }),
    equipe: p.equipeIds.map((id) => {
      const prof = banco.profissionais.find((u) => u.id === id)
      return { id, nome: prof?.nome ?? '—', especialidade: prof?.especialidade ?? '' }
    }),
    vinculosEscolares: banco.vinculos
      .filter((v) => v.pacienteId === p.id)
      .map((v) => {
        const c = banco.consentimentos.find((x) => x.id === v.consentimentoId)!
        return {
          vinculoId: v.id,
          escola: banco.escolas.find((e) => e.id === c.escolaId)?.nome ?? '—',
          turma: v.turma,
          turno: v.turno,
          atuacao: v.atuacao,
          professor: banco.professores.find((u) => u.id === v.professorId)?.nome ?? '—',
          situacaoConsentimento: situacaoConsentimento(c, agora),
        }
      }),
    situacaoPlano: situacaoPlanoDe(p.id),
    totalSessoes: banco.sessoes.filter((s) => s.pacienteId === p.id && s.situacao === 'ENCERRADA').length,
    ultimaSessaoEm: ultimaSessaoDe(p.id),
    acessosDeSupervisao,
  }
}

/** A coordenacao gere a equipe de qualquer paciente, sem supervisao (item 27). */
function coordenacaoDaEquipe(pacienteId: string): { sessao: ReturnType<typeof exigirSessao>; paciente: Paciente } {
  const sessao = exigirSessao()
  if (sessao.perfilAtivo !== 'COORDENADOR') {
    negar(sessao, { entidade: 'EquipePaciente', pacienteId, detalhe: 'Equipe do paciente: só a coordenação gere.' }, SO_A_COORDENACAO_GERE_A_EQUIPE)
  }
  const paciente = banco.pacientes.find((p) => p.id === pacienteId)
  if (!paciente) throw new ErroServico('NAO_ENCONTRADO', 'Paciente não encontrado.')
  return { sessao, paciente }
}

function membrosDaEquipe(paciente: Paciente): MembroDaEquipe[] {
  return paciente.equipeIds
    .map((id) => {
      const prof = banco.profissionais.find((u) => u.id === id)
      return { id, nome: prof?.nome ?? '—', especialidade: prof?.especialidade ?? '', responsavelPeloCaso: id === paciente.profissionalResponsavelId }
    })
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
}

const listaAnterior = (paciente: Paciente) => jsonCanonico({ equipe: membrosDaEquipe(paciente).map(({ id, nome }) => ({ id, nome })) })

/** Os acessos de supervisao dos ultimos 30 dias, como no servidor (item 27). */
function acessosRecentes(pacienteId: string): AcessoDeSupervisao[] {
  const agora = relogio.agora()
  const desde = inicioDaTransparencia(agora).toISOString()
  return banco.auditoria
    .filter((r) => r.acao === 'CONCESSAO_ACESSO' && r.entidade === ENTIDADE_SUPERVISAO && r.pacienteId === pacienteId &&
      r.ocorridoEm >= desde && r.ocorridoEm <= agora.toISOString())
    .sort((a, b) => b.ocorridoEm.localeCompare(a.ocorridoEm))
    .map((r) => ({
      coordenador: { id: r.usuarioId, nome: r.usuarioNome ?? 'Coordenação' },
      concedidoEm: r.ocorridoEm, ate: fimDaSupervisao(r.ocorridoEm).toISOString(), motivo: motivoDaConcessao(r.detalhe),
    }))
}

export const pacientesMock: ServicoPaciente = {
  listar: (filtro = {}) => responder(() => {
    const sessao = exigirPerfil(['TERAPEUTA', 'COORDENADOR'], 'Paciente')
    const busca = filtro.busca ? normalizar(filtro.busca.trim()) : ''
    const itens = banco.pacientes
      // A coordenacao ve todos, marcados; o profissional da clinica, so a propria equipe (item 27).
      .filter((p) => p.ativo && (sessao.perfilAtivo === 'COORDENADOR' || daEquipe(sessao, p)))
      .filter((p) => !filtro.id || p.id === filtro.id)
      .filter((p) => !busca || normalizar(p.nome).includes(busca))
      .filter((p) => !filtro.profissionalId || p.profissionalResponsavelId === filtro.profissionalId)
      .filter((p) => !filtro.nivelSuporte || p.nivelSuporte === filtro.nivelSuporte)
      .filter((p) => !filtro.situacaoPlano || situacaoPlanoDe(p.id) === filtro.situacaoPlano)
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
      .map((p) => resumo(p, daEquipe(sessao, p)))
    return paginar(itens, filtro)
  }),

  obter: (id) => responder(() => {
    const { sessao, paciente } = lerPacienteClinico(id, 'Paciente')
    auditar(sessao, { acao: 'LEITURA_AUTORIZADA', entidade: 'Paciente', idEntidade: id, pacienteId: id, detalhe: 'Ficha do paciente.' })
    // Item 27: a equipe ve os acessos de supervisao; quem le com a supervisao, nao.
    return detalhe(paciente, sessao.supervisao ? null : acessosRecentes(paciente.id))
  }),

  // A equipe do paciente e a coordenacao: a mesma resposta da familia (item 24).
  obterTrilhaAutonomia: (id) => responder(() => {
    const { sessao, paciente } = lerPacienteClinico(id, 'TrilhaAutonomia')
    const trilha = trilhaDoMock(paciente)
    auditar(sessao, { acao: 'LEITURA_AUTORIZADA', entidade: 'TrilhaAutonomia', pacienteId: id, detalhe: detalheDaTrilha(trilha) })
    return trilha
  }),

  // Item 27, como no servidor: a equipe, a supervisao vigente ou a negativa.
  obterAlcance: (id) => responder((): AlcanceDoPaciente => {
    const { sessao } = lerPacienteClinico(id, 'Paciente')
    const s = sessao.supervisao
    return s ? { via: 'SUPERVISAO', concedidaEm: s.concedidaEm, ate: s.ate, motivo: s.motivo } : { via: 'EQUIPE' }
  }),

  // Item 27: a equipe, gerida so pela coordenacao, sem supervisao; nomes e especialidades.
  listarEquipe: (id) => responder(() => membrosDaEquipe(coordenacaoDaEquipe(id).paciente)),

  incluirNaEquipe: (id, profissionalId) => responder(() => {
    const { sessao, paciente } = coordenacaoDaEquipe(id)
    const alvo = banco.profissionais.find((p) => p.id === profissionalId)
    if (!alvo || !alvo.ativo || !alvo.perfis.includes('TERAPEUTA')) exigirValido({ profissionalId: ESCOLHA_PROFISSIONAL })
    if (alvo!.id === sessao.usuario.id) throw new ErroServico('CONFLITO', NAO_SE_INCLUI, { profissionalId: NAO_SE_INCLUI })
    if (paciente.equipeIds.includes(alvo!.id)) throw new ErroServico('CONFLITO', `${alvo!.nome} já é da equipe deste paciente.`)
    const anterior = listaAnterior(paciente)
    paciente.equipeIds = [...paciente.equipeIds, alvo!.id]
    auditar(sessao, {
      acao: 'ALTERACAO', entidade: 'EquipePaciente', idEntidade: id, pacienteId: id,
      detalhe: detalheDaEquipe('INCLUSAO', alvo!.nome, alvo!.especialidade), valorAnterior: anterior,
    })
    return membrosDaEquipe(paciente)
  }),

  retirarDaEquipe: (id, profissionalId) => responder(() => {
    const { sessao, paciente } = coordenacaoDaEquipe(id)
    if (!paciente.equipeIds.includes(profissionalId)) throw new ErroServico('NAO_ENCONTRADO', 'Este profissional não é da equipe deste paciente.')
    if (paciente.profissionalResponsavelId === profissionalId) throw new ErroServico('CONFLITO', RESPONSAVEL_NAO_SAI)
    const anterior = listaAnterior(paciente)
    const quem = banco.profissionais.find((p) => p.id === profissionalId)
    paciente.equipeIds = paciente.equipeIds.filter((x) => x !== profissionalId)
    // Os agendamentos de quem sai sao cancelados junto, como no servidor.
    const agendadas = banco.sessoes.filter((s) => s.pacienteId === id && s.profissionalId === profissionalId && s.situacao === 'AGENDADA')
    for (const s of agendadas) s.situacao = 'CANCELADA'
    auditar(sessao, {
      acao: 'ALTERACAO', entidade: 'EquipePaciente', idEntidade: id, pacienteId: id,
      detalhe: detalheDaEquipe('RETIRADA', quem?.nome ?? '—', quem?.especialidade ?? '', agendadas.length), valorAnterior: anterior,
    })
    return membrosDaEquipe(paciente)
  }),

  // A concessao e a propria linha da trilha, como no servidor.
  pedirSupervisao: (id, motivo) => responder((): AlcanceDoPaciente => {
    const sessao = exigirSessao()
    if (sessao.perfilAtivo !== 'COORDENADOR') negar(sessao, { entidade: ENTIDADE_SUPERVISAO, pacienteId: id, detalhe: 'Acesso de supervisão: só a coordenação pede.' })
    const paciente = banco.pacientes.find((p) => p.id === id)
    if (!paciente) throw new ErroServico('NAO_ENCONTRADO', 'Paciente não encontrado.')
    if (daEquipe(sessao, paciente)) throw new ErroServico('CONFLITO', JA_DA_EQUIPE)
    const texto = motivo.trim()
    const erro = erroDoMotivoDaSupervisao(texto)
    if (erro) throw new ErroServico('VALIDACAO', erro, { motivo: erro })
    auditar(sessao, { acao: 'CONCESSAO_ACESSO', entidade: ENTIDADE_SUPERVISAO, idEntidade: id, pacienteId: id, detalhe: detalheDaConcessao(texto) })
    const agora = relogio.agora()
    return { via: 'SUPERVISAO', concedidaEm: agora.toISOString(), ate: fimDaSupervisao(agora).toISOString(), motivo: texto }
  }),

  criar: (dados) => responder(() => {
    const sessao = exigirPerfil(['TERAPEUTA', 'COORDENADOR'], 'Paciente')
    const erros: Record<string, string> = {}
    if (!dados.nome.trim()) erros.nome = 'Informe o nome do paciente.'
    if (!partesDaDataCivil(dados.dataNascimento)) erros.dataNascimento = 'Informe a data de nascimento.'
    if (![1, 2, 3].includes(dados.nivelSuporte)) erros.nivelSuporte = 'Escolha o nível de suporte.'
    if (!banco.profissionais.some((p) => p.id === dados.profissionalResponsavelId)) {
      erros.profissionalResponsavelId = 'Escolha o profissional responsável.'
    }
    exigirValido(erros)
    const paciente: Paciente = {
      id: gerarId('p'),
      nome: dados.nome.trim(),
      dataNascimento: dados.dataNascimento,
      nivelSuporte: dados.nivelSuporte,
      profissionalResponsavelId: dados.profissionalResponsavelId,
      equipeIds: [...new Set([dados.profissionalResponsavelId, sessao.usuario.id])]
        .filter((id) => banco.profissionais.some((p) => p.id === id)),
      ativo: true,
    }
    banco.pacientes.push(paciente)
    auditar(sessao, { acao: 'CRIACAO', entidade: 'Paciente', idEntidade: paciente.id, pacienteId: paciente.id, detalhe: 'Cadastro de paciente.' })
    return detalhe(paciente, [])
  }),

  // Lacuna 2, com as mesmas regras do servidor. O link do mock nao abre nada:
  // o caminho de verdade e o servidor.
  cadastrarResponsavel: (pacienteId, dados) => responder(() => {
    const { sessao, paciente } = exigirPacienteClinico(pacienteId, 'VinculoFamiliar')
    const email = normalizarEmail(dados.email)
    const erros: Record<string, string> = {}
    if (!dados.nome.trim()) erros.nome = 'Escreva o nome do responsável.'
    if (!emailValido(email)) erros.email = 'Escreva um e-mail válido.'
    if (!dados.telefone.trim()) erros.telefone = 'Escreva um telefone para contato.'
    if (!dados.parentesco.trim()) erros.parentesco = 'Escreva o parentesco com o paciente.'
    if (typeof dados.responsavelLegal !== 'boolean') erros.responsavelLegal = 'Diga se é o responsável legal.'
    exigirValido(erros)
    const existente = todosUsuarios().find((u) => u.email === email)
    if (existente && existente.tipo !== 'RESPONSAVEL') {
      throw new ErroServico('CONFLITO', 'Este e-mail já é de uma conta da equipe ou da escola.', { email: 'Este e-mail já é de uma conta da equipe ou da escola.' })
    }
    if (existente && banco.vinculosFamiliares.some((v) => v.responsavelId === existente.id && v.pacienteId === paciente.id)) {
      throw new ErroServico('CONFLITO', 'Esta pessoa já está na rede de apoio deste paciente.')
    }
    const responsavel: Responsavel = existente as Responsavel ?? {
      tipo: 'RESPONSAVEL', id: gerarId('u'), nome: dados.nome.trim(), email, perfis: ['RESPONSAVEL'],
      ativo: true, ultimoAcessoEm: null, telefone: dados.telefone.trim(),
    }
    if (!existente) banco.responsaveis.push(responsavel)
    const vinculo = { id: gerarId('vf'), responsavelId: responsavel.id, pacienteId: paciente.id, parentesco: dados.parentesco.trim(), responsavelLegal: dados.responsavelLegal }
    banco.vinculosFamiliares.push(vinculo)
    const pendente = responsavel.ultimoAcessoEm === null
    auditar(sessao, {
      acao: 'CRIACAO', entidade: 'VinculoFamiliar', idEntidade: vinculo.id, pacienteId: paciente.id,
      detalhe: `Responsável na rede de apoio: ${responsavel.nome} (${vinculo.parentesco}${vinculo.responsavelLegal ? ', responsável legal' : ''}).${pendente ? ' Link de primeiro acesso gerado.' : ''}`,
    })
    return {
      responsavel: { ...vinculo, nome: responsavel.nome, email, telefone: responsavel.telefone, primeiroAcessoPendente: pendente },
      primeiroAcesso: pendente ? linkDoMock(email) : null,
    }
  }),

  novoLinkDoResponsavel: (pacienteId, responsavelId) => responder(() => {
    const { sessao, paciente } = exigirPacienteClinico(pacienteId, 'Usuario')
    const vinculo = banco.vinculosFamiliares.find((v) => v.pacienteId === paciente.id && v.responsavelId === responsavelId)
    const responsavel = banco.responsaveis.find((r) => r.id === responsavelId)
    if (!vinculo || !responsavel) throw new ErroServico('NAO_ENCONTRADO', 'Responsável não encontrado na rede de apoio deste paciente.')
    if (responsavel.ultimoAcessoEm !== null) {
      throw new ErroServico('CONFLITO', 'Esta pessoa já definiu a senha. O link para nova senha é com a coordenação, com o motivo.')
    }
    auditar(sessao, { acao: 'ALTERACAO', entidade: 'Usuario', idEntidade: responsavel.id, pacienteId: paciente.id, detalhe: 'Novo link de primeiro acesso do responsável; o anterior deixou de valer.' })
    return linkDoMock(responsavel.email)
  }),

  // Item 8: as mesmas regras do servidor (servidor/src/clinica/servico-pacientes.ts).
  linkNovaSenhaDoResponsavel: (pacienteId, responsavelId, motivo) => responder(() => {
    const quem = exigirSessao()
    if (quem.perfilAtivo !== 'COORDENADOR') {
      negar(quem, { entidade: 'Usuario', pacienteId, detalhe: 'Link para nova senha: só a coordenação gera.' })
    }
    const { sessao, paciente } = exigirPacienteClinico(pacienteId, 'Usuario')
    const vinculo = banco.vinculosFamiliares.find((v) => v.pacienteId === paciente.id && v.responsavelId === responsavelId)
    const responsavel = banco.responsaveis.find((r) => r.id === responsavelId)
    if (!vinculo || !responsavel) throw new ErroServico('NAO_ENCONTRADO', 'Responsável não encontrado na rede de apoio deste paciente.')
    if (responsavel.ultimoAcessoEm === null) {
      throw new ErroServico('CONFLITO', 'Esta pessoa ainda não definiu a senha: use "Gerar novo link", que a equipe também gera.')
    }
    const erroMotivo = erroDoMotivoDaNovaSenha(motivo)
    if (erroMotivo) throw new ErroServico('VALIDACAO', erroMotivo, { motivo: erroMotivo })
    auditar(sessao, {
      acao: 'ALTERACAO', entidade: 'Usuario', idEntidade: responsavel.id, pacienteId: paciente.id,
      detalhe: `Link para nova senha do responsável, gerado pela coordenação; o anterior deixou de valer. Motivo: ${motivo.trim()}`,
    })
    return linkDoMock(responsavel.email)
  }),

  editarResponsavel: (pacienteId, responsavelId, dados) => responder(() => {
    const { sessao, paciente } = exigirPacienteClinico(pacienteId, 'Responsavel')
    const vinculo = banco.vinculosFamiliares.find((v) => v.pacienteId === paciente.id && v.responsavelId === responsavelId)
    const responsavel = banco.responsaveis.find((r) => r.id === responsavelId)
    if (!vinculo || !responsavel) throw new ErroServico('NAO_ENCONTRADO', 'Responsável não encontrado na rede de apoio deste paciente.')
    const antes = { nome: responsavel.nome, email: responsavel.email, telefone: responsavel.telefone, parentesco: vinculo.parentesco }
    const depois = {
      nome: dados.nome.trim(), email: dados.email === undefined ? responsavel.email : normalizarEmail(dados.email),
      telefone: dados.telefone.trim(), parentesco: dados.parentesco.trim(),
    }
    const erros: Record<string, string> = {}
    if (!depois.nome) erros.nome = 'Escreva o nome do responsável.'
    if (!emailValido(depois.email)) erros.email = 'Escreva um e-mail válido.'
    if (!depois.telefone) erros.telefone = 'Escreva um telefone para contato.'
    if (!depois.parentesco) erros.parentesco = 'Escreva o parentesco com o paciente.'
    exigirValido(erros)
    if (depois.email !== antes.email) {
      const conflito = (mensagem: string) => { throw new ErroServico('CONFLITO', mensagem, { email: mensagem }) }
      if (responsavel.ultimoAcessoEm !== null) conflito('Esta pessoa já definiu a senha: o e-mail é o login dela, e a clínica não o troca.')
      const dono = todosUsuarios().find((u) => u.email === depois.email)
      if (dono && dono.tipo !== 'RESPONSAVEL') conflito('Este e-mail já é de uma conta da equipe ou da escola.')
      if (dono) conflito('Este e-mail já é de outra pessoa cadastrada.')
    }
    const anteriores = anterioresQueMudaram(antes, depois)
    if (anteriores) {
      responsavel.nome = depois.nome
      responsavel.email = depois.email
      responsavel.telefone = depois.telefone
      vinculo.parentesco = depois.parentesco
      auditar(sessao, {
        acao: 'ALTERACAO', entidade: 'Responsavel', idEntidade: responsavel.id, pacienteId: paciente.id,
        detalhe: 'Dados do responsável na rede de apoio.', valorAnterior: jsonCanonico(anteriores),
      })
    }
    return {
      ...vinculo, nome: responsavel.nome, email: responsavel.email, telefone: responsavel.telefone,
      primeiroAcessoPendente: responsavel.ultimoAcessoEm === null,
    }
  }),
}

/** O mock nao manda e-mail (item 23): o envio sai desligado, e a tela mostra so o link, como antes. */
function linkDoMock(para: string) {
  return {
    token: `mock-${gerarId('acesso')}`, expiraEm: new Date(relogio.agora().getTime() + 72 * 3_600_000).toISOString(),
    envio: { situacao: 'DESLIGADO' as const, para },
  }
}

export const profissionaisMock: ServicoProfissional = {
  listar: (filtro = {}) => responder(() => {
    exigirPerfil(['TERAPEUTA', 'COORDENADOR', 'ADMINISTRADOR'], 'Profissional')
    const busca = filtro.busca ? normalizar(filtro.busca) : ''
    const itens = banco.profissionais
      .filter((p) => p.ativo && (!busca || normalizar(p.nome).includes(busca)))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
    return paginar(itens, filtro)
  }),
}

export const escolasMock: ServicoEscola = {
  listar: (filtro = {}) => responder(() => {
    exigirPerfil(['TERAPEUTA', 'COORDENADOR', 'ADMINISTRADOR', 'RESPONSAVEL'], 'Escola')
    return paginar([...banco.escolas].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')), filtro)
  }),

  parecidas: (nome, municipio) => responder(() => {
    exigirPerfil(['RESPONSAVEL'], 'Escola')
    if (!nome.trim() || !municipio.trim()) return []
    return banco.escolas.filter((e) => escolaParecida(nome, municipio, e)).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  }),

  /** Lacuna 4: a familia cadastra a escola que nao esta na lista. As mesmas regras do servidor. */
  cadastrar: (dados) => responder(() => {
    const sessao = exigirPerfil(['RESPONSAVEL'], 'Escola')
    const nome = dados.nome.trim().replace(/\s+/g, ' ')
    const municipio = dados.municipio.trim().replace(/\s+/g, ' ')
    const rede = REDES_DE_ENSINO.find((r) => paraBusca(r) === paraBusca(dados.rede.trim()))
    const erros: Record<string, string> = {}
    if (!nome) erros.nome = 'Escreva o nome da escola.'
    if (!rede) erros.rede = 'Escolha a rede de ensino.'
    if (!municipio) erros.municipio = 'Escreva o município.'
    exigirValido(erros)
    if (banco.escolas.some((e) => paraBusca(e.nome) === paraBusca(nome) && paraBusca(e.municipio) === paraBusca(municipio))) {
      throw new ErroServico('CONFLITO', 'Esta escola já está cadastrada. Escolha-a na lista.', { nome: 'Esta escola já está cadastrada. Escolha-a na lista.' })
    }
    const escola = { id: gerarId('esc'), nome, rede: rede!, municipio }
    banco.escolas.push(escola)
    auditar(sessao, { acao: 'CRIACAO', entidade: 'Escola', idEntidade: escola.id, detalhe: `Escola cadastrada pela família: ${nome} (${rede}, ${municipio}).` })
    return escola
  }),
}
