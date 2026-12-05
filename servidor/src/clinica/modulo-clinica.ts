import { Module } from '@nestjs/common'
import { ModuloAutenticacao } from '../autenticacao/modulo-autenticacao.js'
import { ControladorAgenda, ControladorOcorrencias, ControladorPacientes, ControladorPlanos, ControladorSessoes } from './controladores.js'
import { ServicoOcorrencias } from './servico-ocorrencias.js'
import { ServicoPacientes } from './servico-pacientes.js'
import { ServicoPlanos } from './servico-planos.js'
import { ServicoSessoesClinicas } from './servico-sessoes-clinicas.js'
import { ServicoSupervisao } from './servico-supervisao.js'
import { ServicoEquipe } from './servico-equipe.js'

@Module({
  imports: [ModuloAutenticacao],
  controllers: [ControladorPacientes, ControladorPlanos, ControladorSessoes, ControladorAgenda, ControladorOcorrencias],
  providers: [ServicoPacientes, ServicoPlanos, ServicoSessoesClinicas, ServicoOcorrencias, ServicoSupervisao, ServicoEquipe],
})
export class ModuloClinica {}
