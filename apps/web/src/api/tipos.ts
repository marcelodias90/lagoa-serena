import type { AcaoPauta, Perfil, StatusPauta, TipoPauta } from '@lagoa/shared';

export type { AcaoPauta, Perfil, StatusPauta, TipoPauta };

export type TipoPautaEvento =
  | 'CRIADA'
  | 'ANALISE_INICIADA'
  | 'DEVOLVIDA'
  | 'RESPONDIDA'
  | 'ACEITA'
  | 'REATRIBUIDA'
  | 'PUBLICADA'
  | 'ARQUIVADA';

export interface Pessoa {
  id: string;
  nome: string;
}

// Prazo de resposta da Secom, recalculado pela API a cada leitura.
export interface Sla {
  diasUteis: number;
  encerrada: boolean;
  pausada: boolean;
  estourou: boolean;
}

export interface PautaResumo {
  id: string;
  tipo: TipoPauta;
  titulo: string;
  status: StatusPauta;
  dataEvento: string | null; // AAAA-MM-DD
  horaEvento: string | null;
  foraAntecedencia: boolean;
  enviadaEm: string;
  secretaria: Pessoa;
  jornalista: Pessoa | null;
  sla: Sla;
}

export interface EventoHistorico {
  id: string;
  tipo: TipoPautaEvento;
  deStatus: StatusPauta | null;
  paraStatus: StatusPauta;
  observacao: string | null;
  createdAt: string;
  autor: Pessoa & { perfil: Perfil };
}

export interface PautaDetalhe extends PautaResumo {
  descricao: string;
  local: string;
  portaVozNome: string;
  portaVozTelefone: string;
  justificativaUrgencia: string | null;
  linkPublicado: string | null;
  motivoArquivamento: string | null;
  criadoPor: Pessoa;
  historico: EventoHistorico[];
  acoes: AcaoPauta[];
}
