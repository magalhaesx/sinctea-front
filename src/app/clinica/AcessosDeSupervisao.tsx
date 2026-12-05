import { Cartao } from '../../ui/Cartao'
import { horaEmManaus, quandoEmManaus } from '@sinctea/compartilhado/dominio/agenda'
import { DIAS_DA_TRANSPARENCIA } from '@sinctea/compartilhado/dominio/supervisao'
import type { AcessoDeSupervisao } from '../../servicos'

/**
 * Na ficha, so para a equipe do paciente (item 27): quem da coordenacao abriu
 * a ficha como supervisao nos ultimos 30 dias, quando e por que. O motivo sai
 * como foi escrito, e e o mesmo da trilha de auditoria.
 */
export function AcessosDeSupervisao({ acessos }: { acessos: AcessoDeSupervisao[] }) {
  return (
    <Cartao>
      <h2 className="text-lg font-bold">Acessos de supervisão nos últimos {DIAS_DA_TRANSPARENCIA} dias</h2>
      {acessos.length === 0 ? (
        <p className="mt-1 text-tinta2">Ninguém da coordenação abriu esta ficha como supervisão nos últimos {DIAS_DA_TRANSPARENCIA} dias.</p>
      ) : (
        <ul className="mt-3 grid items-start gap-2 [&>*]:min-w-0 lg:grid-cols-2">
          {acessos.map((a) => (
            <li key={`${a.concedidoEm}-${a.coordenador.id}`} className="rounded-lg border border-linha bg-sup px-3 py-2.5">
              <b>{a.coordenador.nome}</b>
              <span className="block text-sm text-tinta2 tabular-nums">
                {quandoEmManaus(a.concedidoEm)}, até {horaEmManaus(a.ate)}
              </span>
              <p className="texto-corrido mt-1 text-[15px]">{a.motivo}</p>
            </li>
          ))}
        </ul>
      )}
    </Cartao>
  )
}
