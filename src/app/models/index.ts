import { Timestamp } from 'firebase/firestore';

/* =====================================================
 * ENUMS
 * ===================================================== */

export type StatusRota =
  | 'planejada'
  | 'em_execucao'
  | 'concluida';

export type Julgamento =
  | 'normal'
  | 'atencao'
  | 'critico';

export type Prioridade =
  | 'baixa'
  | 'media'
  | 'alta'
  | 'critica';

/* =====================================================
 * NAVEGAÇÃO
 * ===================================================== */


export interface NavItem {
  path: string;
  label: string;
  icon: string;
  exact?: boolean;
  ativo?: boolean;
}

/* =====================================================
 * TÉCNICAS PREDITIVAS
 * coleção: tecnicapreditiva
 * ===================================================== */

export interface TecnicaPreditiva {
  id: string;

  nome: string;

  icon: string;

  descricao?: string[];

  unidade?: string;

  campoPrincipal: string[];

  ativo?: boolean;

  ordem?: number;

  criadoEm?: Timestamp;
}

/* =====================================================
 * PEÇAS
 * ===================================================== */

export interface Peca {
  id: string;

  nome: string;

  codigo: string;

  qtdMinima: number;

  qtdAtual: number;

  unidade: string;

  pontos?: PontoColeta[];

  tipoLubrificante: string;

  lubrificacao?: boolean;

  tipo: string;

  arvore: string;

  codigoFabricante: string;

  dimensoes: string;

  inspecao?: string[];
}

export interface PontoColeta {
  id: string;
  nome: string;                 // "Mancal lado acionamento", "Carcaça superior"...
  tecnicaIds: string[];         // quais técnicas usam este ponto
  descricao?: string;           // dica técnica curta
  ordem?: number;
}

/* =====================================================
 * MÁQUINAS
 * coleção: maquina
 * ===================================================== */

export interface Maquina {
  id: string;

  tag: string;

  nome: string;

  descricao?: string;

  setor: string;

  local?: string;

  fabricante?: string;

  modelo?: string;

  patrimonio?: string;

  ativa?: boolean;

  /**
   * Técnicas permitidas
   * ids da coleção tecnicapreditiva
   */
  tecnicas?: string[];

  pecas?: Peca[];

  vibracaoGlobal?: number;

  temperatura?: number;

  lubrificacao?: string;

  anomalia?: string;

  pendencias?: string[];

  indiceSaude?: number;

  horasOperacao?: number;

  ultimaMedicao?: Date | null;

  proximaManutencao?: Date | null;

  status?: Julgamento;

  criadoEm?: Timestamp;

  atualizadoEm?: Timestamp;
}

/* =====================================================
 * EQUIPE
 * coleção: equipe
 * ===================================================== */

export interface Equipe {
  id: string;

  nome: string;

  lider?: string;

  membros: string[];

  ativa?: boolean;

  criadoEm?: Timestamp;
}

/* =====================================================
 * ROTAS
 * coleção: rota
 * ===================================================== */


export interface RotaStop {
  maquinaId: string;

  setor: string,

  tag: string;

  nome: string;

  ordem: number;

  concluido: boolean;

  julgamento?: Julgamento;

  tecnicas: string[];

  tecnicasDetalhadas?: RotaStopTecnica[]; // novo (opcional)

}

export interface RotaStopTecnica {
  tecnicaId: string;
  pecaId?: string;      // só se o usuário quiser
  pontoId?: string;     // só se o usuário quiser
}

export interface Rota {
  id: string;

  nome: string;

  equipeId: string;

  equipeNome?: string;

  tecnicas: string[];

  status: StatusRota;

  stops: RotaStop[];

  criadoPor?: string;

  abertaEm: Timestamp;
}
/* =====================================================
 * EXECUÇÕES
 * coleção: execucoes
 * ===================================================== */

export interface Execucao {
  id?: string;

  rotaId: string;

  rotaNome: string;

  equipeId: string;

  equipeNome?: string;

  status:
  | 'em_execucao'
  | 'concluida'
  | 'cancelada';

  iniciadoEm: Timestamp;

  finalizadoEm?: Timestamp;

  percentualConcluido?: number;
}

/* =====================================================
 * LEITURAS / COLETAS
 * coleção: leituras
 * ===================================================== */

export interface Leitura {
  id?: string;

  execucaoId: string;

  rotaId: string;

  maquinaId: string;

  tecnicaId: string;

  valor: string | number;

  unidade?: string;

  julgamento?: Julgamento;

  observacao?: string;

  anexoUrl?: string;

  usuarioId?: string;

  usuarioNome?: string;

  dataHora: Timestamp;
}

/* =====================================================
 * ORDENS DE SERVIÇO
 * coleção: ordens_servico
 * ===================================================== */

export interface OrdemServico {

  id?: string;

  protocolo?: string;

  uid: string;

  nomeUsuario: string;

  setor?: string;

  maquinaId: string;

  maquinaTag: string;

  maquinaNome: string;

  descricao: string;

  natureza: string;

  prioridade: Prioridade;

  status:
  | 'aberta'
  | 'em_andamento'
  | 'fechada';

  origemRotaId?: string;

  leituraId?: string;

  abertaEm: Timestamp;

  atualizadoEm?: Timestamp;

  dataFechamento?: Timestamp;
}

/* =====================================================
 * ESTOQUE / ALMOXARIFADO
 * ===================================================== */

export interface ItemAlmoxarifado {
  id: string;

  codigo: string;

  nome: string;

  categoria: string;

  qtd: number;

  qtdMinima: number;

  unidade: string;

  localizacao: string;
}

/* =====================================================
 * DASHBOARD
 * ===================================================== */

export interface StatCard {
  label: string;

  value: number | string;

  link: string;

  hint?: string;
}

export interface DashboardStat {
  label: string;

  value: number;

  link: string;
}

export interface DashboardAlerta {
  id: string;

  tag: string;

  machineName: string;

  techniqueLabel: string;

  reading: string;

  judgment: Julgamento;

  recordedLabel?: string;

  sourceLabel?: string;

  link?: string;
}

export interface DashboardData {
  todayLabel: string;

  machineCount: number;

  openRoutes: number;

  openOrders: number;

  lowStock: number;

  routes: Rota[];

  alerts: DashboardAlerta[];
}

export type TipoPeca =
  | 'Elétrica'
  | 'Mecânica'
  | 'Eletroeletrônica'
  | 'Pneumática'
  | 'Hidráulica';

export interface PecaCatalogo {
  nome: string;
  tipo: TipoPeca;

  /**
   * Nomes das técnicas preditivas sugeridas.
   * Deve bater exatamente com TecnicaPreditiva.nome do Firebase
   * Ex: ['Vibração', 'Temperatura']
   */
  tecnicasSugeridas: string[];

  /**
   * Anomalias mais prováveis para essa peça
   * (devem existir dentro de TecnicaPreditiva.descricao das técnicas acima)
   */
  anomaliasSugeridas?: string[];
}

export const CATALOGO_PECAS: PecaCatalogo[] = [
  // ==================== MECÂNICA ====================
  {
    nome: 'Mancal',
    tipo: 'Mecânica',
    tecnicasSugeridas: ['Vibração', 'Temperatura'],
    anomaliasSugeridas: [
      'Falhas em rolamentos',
      'Folgas mecânicas',
      'Temperatura Anormal'
    ]
  },
  {
    nome: 'Rolamento',
    tipo: 'Mecânica',
    tecnicasSugeridas: ['Vibração', 'Temperatura'],
    anomaliasSugeridas: [
      'Falhas em rolamentos',
      'Temperatura Anormal'
    ]
  },
  {
    nome: 'Eixo',
    tipo: 'Mecânica',
    tecnicasSugeridas: ['Vibração'],
    anomaliasSugeridas: [
      'Desalinhamento de eixos',
      'Desbalanceamento',
      'Folgas mecânicas'
    ]
  },
  {
    nome: 'Acoplamento',
    tipo: 'Mecânica',
    tecnicasSugeridas: ['Vibração', 'Temperatura'],
    anomaliasSugeridas: [
      'Desalinhamento de eixos',
      'Desbalanceamento',
      'Temperatura Anormal'
    ]
  },
  {
    nome: 'Engrenagem',
    tipo: 'Mecânica',
    tecnicasSugeridas: ['Vibração'],
    anomaliasSugeridas: [
      'Desgaste de engrenagens',
      'Folgas mecânicas'
    ]
  },
  {
    nome: 'Redutor',
    tipo: 'Mecânica',
    tecnicasSugeridas: ['Vibração', 'Temperatura'],
    anomaliasSugeridas: [
      'Desgaste de engrenagens',
      'Falhas em rolamentos',
      'Temperatura Anormal'
    ]
  },
  {
    nome: 'Bomba',
    tipo: 'Mecânica',
    tecnicasSugeridas: ['Vibração', 'Temperatura'],
    anomaliasSugeridas: [
      'Desbalanceamento',
      'Cavitação',           // se existir na descrição
      'Falhas em rolamentos',
      'Temperatura Anormal'
    ]
  },
  {
    nome: 'Motor',
    tipo: 'Elétrica',
    tecnicasSugeridas: ['Vibração', 'Temperatura', 'Corrente'], // ajuste conforme suas técnicas reais
    anomaliasSugeridas: [
      'Desbalanceamento',
      'Desalinhamento de eixos',
      'Falhas em rolamentos',
      'Temperatura Anormal'
    ]
  },

  // ==================== ELÉTRICA / ELETROELETRÔNICA ====================
  {
    nome: 'Contator',
    tipo: 'Elétrica',
    tecnicasSugeridas: ['Temperatura'],
    anomaliasSugeridas: ['Temperatura Anormal']
  },
  {
    nome: 'Inversor de Frequência',
    tipo: 'Elétrica',
    tecnicasSugeridas: ['Temperatura'],
    anomaliasSugeridas: ['Temperatura Anormal']
  },
  {
    nome: 'Sensor Indutivo',
    tipo: 'Eletroeletrônica',
    tecnicasSugeridas: ['Sensitiva'],
    anomaliasSugeridas: []
  },

  // ... continue o restante das peças no mesmo padrão
];