import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { Tela } from '../LayoutApp'
import { ContextoSupervisao, type Supervisao } from '../contextoSupervisao'
import { Botao } from '../../ui/Botao'
import { Campo } from '../../ui/Campo'
import { Cartao } from '../../ui/Cartao'
import { EstadoCarregando } from '../../ui/EstadoCarregando'
import { EstadoErro } from '../../ui/EstadoErro'
import { Titulo } from '../../ui/Titulo'
import { PACIENTES } from './caminho'
import {
  FORA_DA_EQUIPE, HORAS_DA_SUPERVISAO, MOTIVO_SUPERVISAO_MAXIMO, erroDoMotivoDaSupervisao,
} from '@sinctea/compartilhado/dominio/supervisao'
import { ErroServico, servicos } from '../../servicos'

/**
 * As telas clinicas de um paciente (5 a 10b e 26), item 27: antes de abrir,
 * pergunta como quem pede o alcanca. A equipe entra como sempre. A
 * coordenacao com supervisao vigente entra so para ler, com a faixa "Acesso
 * de supervisão até…" em cada tela (Tela, em LayoutApp). A coordenacao de
 * fora, sem supervisao, ve "Este paciente não é da sua equipe." e escreve o
 * motivo, que vai para a trilha e que a equipe do paciente ve na ficha.
 *
 * A pergunta nao le dado do paciente; a resposta da coordenacao de fora e a
 * negativa SUPERVISAO_NECESSARIA, que fica na trilha.
 */

type Estado =
  | { tipo: 'carregando' }
  | { tipo: 'pronto'; supervisao: Supervisao | null }
  | { tipo: 'pedir' }
  | { tipo: 'erro'; erro: unknown }

export function AlcanceDoPaciente({ children }: { children: ReactNode }) {
  const { id = '' } = useParams()
  const [estado, setEstado] = useState<Estado>({ tipo: 'carregando' })
  const [tentativa, setTentativa] = useState(0)

  useEffect(() => {
    let ativo = true
    // Trocar de tela do mesmo paciente nao volta ao "carregando": a resposta e a mesma.
    setEstado((atual) => (atual.tipo === 'pronto' ? atual : { tipo: 'carregando' }))
    servicos.pacientes.obterAlcance(id)
      .then((alcance) => {
        if (!ativo) return
        setEstado({ tipo: 'pronto', supervisao: alcance.via === 'SUPERVISAO' ? { ate: alcance.ate, motivo: alcance.motivo } : null })
      })
      .catch((erro) => {
        if (!ativo) return
        const pedir = erro instanceof ErroServico && erro.motivo === 'SUPERVISAO_NECESSARIA'
        setEstado(pedir ? { tipo: 'pedir' } : { tipo: 'erro', erro })
      })
    return () => { ativo = false }
  }, [id, tentativa])

  if (estado.tipo === 'pronto') {
    return <ContextoSupervisao.Provider value={estado.supervisao}>{children}</ContextoSupervisao.Provider>
  }
  return (
    <Tela area="cli" caminho={[PACIENTES, estado.tipo === 'pedir' ? 'Acesso de supervisão' : 'Paciente']}>
      {estado.tipo === 'carregando' && <EstadoCarregando forma="texto" linhas={3} rotulo="Carregando o acesso ao paciente" />}
      {estado.tipo === 'erro' && (() => {
        // O profissional da clinica de fora da equipe: tentar de novo nao muda o alcance.
        const negado = estado.erro instanceof ErroServico && estado.erro.codigo === 'ACESSO_NEGADO'
        return (
          <EstadoErro
            erro={estado.erro}
            oQue="o paciente"
            titulo={negado ? 'Este paciente não é do seu alcance' : undefined}
            texto={negado
              ? 'Este paciente é acompanhado por uma equipe da qual você não faz parte. Se precisar consultar a ficha, fale com a coordenação da clínica.'
              : undefined}
            aoTentarDeNovo={negado ? undefined : () => setTentativa((t) => t + 1)}
          />
        )
      })()}
      {estado.tipo === 'pedir' && (
        <PedidoDeSupervisao
          pacienteId={id}
          aoConceder={(supervisao) => setEstado({ tipo: 'pronto', supervisao })}
        />
      )}
    </Tela>
  )
}

/** "Este paciente não é da sua equipe.": o motivo, de 10 a 500 caracteres, e os dois botoes. */
function PedidoDeSupervisao({ pacienteId, aoConceder }: { pacienteId: string; aoConceder: (s: Supervisao) => void }) {
  const navegar = useNavigate()
  const local = useLocation()
  // Voltar e voltar de onde veio (a lista, um alerta da tela 11); aberta direto, a lista.
  const voltar = () => (local.key !== 'default' ? navegar(-1) : navegar('/app/clinica/pacientes'))
  const [motivo, setMotivo] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  const abrir = async (evento: FormEvent) => {
    evento.preventDefault()
    const encontrado = erroDoMotivoDaSupervisao(motivo)
    if (encontrado) { setErro(encontrado); return }
    setErro(null)
    setEnviando(true)
    try {
      const alcance = await servicos.pacientes.pedirSupervisao(pacienteId, motivo)
      if (alcance.via === 'SUPERVISAO') aoConceder({ ate: alcance.ate, motivo: alcance.motivo })
    } catch (e) {
      setErro(e instanceof ErroServico ? (e.campos.motivo ?? e.message) : 'Não foi possível abrir agora. Tente de novo em alguns segundos.')
    } finally {
      setEnviando(false)
    }
  }

  const campo = 'min-h-28 w-full min-w-0 max-w-2xl rounded-lg border-2 border-linha bg-sup px-3 py-2.5 text-tinta'
  return (
    <>
      <Titulo sub={`Para abrir a ficha como supervisão, escreva o motivo. Ele fica na trilha de auditoria, e a equipe do paciente o vê. O acesso vale ${HORAS_DA_SUPERVISAO} horas, só para ler.`}>
        {FORA_DA_EQUIPE}
      </Titulo>
      <Cartao>
        <form onSubmit={(e) => void abrir(e)} noValidate className="flex flex-col gap-4">
          <Campo id="motivo-supervisao" rotulo="Motivo do acesso de supervisão" dica={`De 10 a ${MOTIVO_SUPERVISAO_MAXIMO} caracteres.`}>
            <textarea
              id="motivo-supervisao" className={campo} value={motivo} maxLength={MOTIVO_SUPERVISAO_MAXIMO}
              onChange={(e) => setMotivo(e.target.value)}
              aria-describedby={`motivo-supervisao-dica${erro ? ' motivo-supervisao-erro' : ''}`}
              aria-invalid={erro ? true : undefined}
            />
            {erro && <p id="motivo-supervisao-erro" className="text-sm font-bold text-cr">{erro}</p>}
          </Campo>
          <div className="flex flex-wrap gap-3">
            <Botao area="cli" type="submit" disabled={enviando}>{enviando ? 'Abrindo…' : 'Abrir como supervisão'}</Botao>
            <Botao area="cli" variante="secundaria" onClick={voltar}>Voltar</Botao>
          </div>
        </form>
      </Cartao>
    </>
  )
}
