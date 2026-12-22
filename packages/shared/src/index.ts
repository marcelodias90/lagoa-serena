import { z } from 'zod';

export const PERFIS = ['SECRETARIA', 'EDITOR', 'JORNALISTA'] as const;
export const TIPOS_PAUTA = ['EVENTO', 'INFORMATIVO'] as const;
export const STATUS_PAUTA = [
  'ENVIADA',
  'EM_ANALISE',
  'DEVOLVIDA',
  'ACEITA',
  'PUBLICADA',
  'ARQUIVADA',
] as const;

export type Perfil = (typeof PERFIS)[number];
export type TipoPauta = (typeof TIPOS_PAUTA)[number];
export type StatusPauta = (typeof STATUS_PAUTA)[number];

// Texto de modelo não preenchido: [telefone], {local}, <nome>, xxx, "a definir"...
const PLACEHOLDER =
  /(\[[^\]]*\]|\{[^}]*\}|<[^>]*>|\bx{3,}\b|\ba definir\b|\bpreencher\b|\bnome aqui\b|\btbd\b|_{3,})/i;

export const temPlaceholder = (v: string) => PLACEHOLDER.test(v);

const textoLimpo = (campo: string, min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min, `${campo} é obrigatório (mínimo ${min} caracteres)`)
    .max(max, `${campo} muito longo (máximo ${max})`)
    .refine(
      (v) => !temPlaceholder(v),
      `${campo} parece ter texto de modelo sem preencher`,
    );

// Retorna só os dígitos (DDD + número) ou null se o telefone for inválido.
export function normalizarTelefone(valor: string): string | null {
  let d = valor.replace(/\D/g, '');
  if (d.startsWith('55') && (d.length === 12 || d.length === 13))
    d = d.slice(2);
  if (d.length !== 10 && d.length !== 11) return null;
  if (Number(d.slice(0, 2)) < 11) return null;
  const numero = d.slice(2);
  if (numero.length === 9 && numero[0] !== '9') return null;
  if (numero.length === 8 && !/[2-5]/.test(numero[0])) return null;
  if (/^(\d)\1+$/.test(numero)) return null; // 99999999, 000000000...
  return d;
}

export const hojeSaoPaulo = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(
    new Date(),
  );

function dataExiste(v: string) {
  const [y, m, d] = v.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

const dataFutura = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida')
  .refine(dataExiste, 'Data inválida')
  .refine((v) => v >= hojeSaoPaulo(), 'A data não pode estar no passado');

export const criarPautaSchema = z
  .object({
    tipo: z.enum(TIPOS_PAUTA),
    titulo: textoLimpo('Título', 5, 120),
    descricao: textoLimpo('Descrição', 20, 2000),
    dataEvento: dataFutura.optional(),
    horaEvento: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Hora inválida (use HH:MM)')
      .optional(),
    local: textoLimpo('Local', 3, 200),
    portaVozNome: textoLimpo('Porta-voz', 3, 120),
    portaVozTelefone: z
      .string()
      .trim()
      .refine(
        (v) => normalizarTelefone(v) !== null,
        'Telefone inválido. Use DDD + número, ex.: (31) 98888-7777',
      ),
    justificativaUrgencia: z.string().trim().max(500).optional(),
    // Só o EDITOR informa (registro em nome da secretaria). Para o perfil
    // SECRETARIA a API ignora e usa a secretaria do usuário logado.
    secretariaId: z.string().trim().min(1).optional(),
  })
  .superRefine((d, ctx) => {
    if (d.tipo === 'EVENTO' && !d.dataEvento) {
      ctx.addIssue({
        code: 'custom',
        path: ['dataEvento'],
        message: 'Informe a data do evento',
      });
    }
  });

export type CriarPautaInput = z.infer<typeof criarPautaSchema>;

export const devolverPautaSchema = z.object({
  pergunta: textoLimpo('Pergunta', 10, 1000),
});

export const responderPautaSchema = z.object({
  resposta: textoLimpo('Resposta', 3, 2000),
});

export const arquivarPautaSchema = z.object({
  motivo: textoLimpo('Motivo', 10, 1000),
});

export const publicarPautaSchema = z.object({
  linkPublicado: z
    .string()
    .trim()
    .url('Link inválido')
    .startsWith('http', 'Use um link http(s)'),
});

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email('Informe um e-mail válido')),
  senha: z
    .string({ error: 'Informe a senha' })
    .min(1, 'Informe a senha')
    .max(200),
});

export type LoginInput = z.infer<typeof loginSchema>;

// Dados do usuário logado devolvidos pela API (nunca inclui o hash da senha).
export interface UsuarioLogado {
  id: string;
  nome: string;
  email: string;
  perfil: Perfil;
  secretaria: { id: string; nome: string } | null;
}

// Rótulos para mensagens e telas.
export const ROTULO_STATUS: Record<StatusPauta, string> = {
  ENVIADA: 'Enviada',
  EM_ANALISE: 'Em análise',
  DEVOLVIDA: 'Devolvida à secretaria',
  ACEITA: 'Aceita',
  PUBLICADA: 'Publicada',
  ARQUIVADA: 'Arquivada',
};

// Ações do fluxo de status (rotas POST /pautas/:id/<acao>).
export const ACOES_PAUTA = [
  'INICIAR_ANALISE',
  'DEVOLVER',
  'RESPONDER',
  'ACEITAR',
  'REATRIBUIR',
  'PUBLICAR',
  'ARQUIVAR',
] as const;
export type AcaoPauta = (typeof ACOES_PAUTA)[number];

const jornalistaId = z
  .string({ error: 'Escolha o jornalista' })
  .min(1, 'Escolha o jornalista');

export const aceitarPautaSchema = z.object({ jornalistaId });
export const reatribuirPautaSchema = z.object({ jornalistaId });

export const listarPautasQuerySchema = z.object({
  status: z.enum(STATUS_PAUTA, { error: 'Status inválido' }).optional(),
});

export type DevolverPautaInput = z.infer<typeof devolverPautaSchema>;
export type ResponderPautaInput = z.infer<typeof responderPautaSchema>;
export type ArquivarPautaInput = z.infer<typeof arquivarPautaSchema>;
export type PublicarPautaInput = z.infer<typeof publicarPautaSchema>;
export type AceitarPautaInput = z.infer<typeof aceitarPautaSchema>;
export type ReatribuirPautaInput = z.infer<typeof reatribuirPautaSchema>;
export type ListarPautasQuery = z.infer<typeof listarPautasQuerySchema>;

// ---------- Relatório mensal ----------

export const relatorioMensalQuerySchema = z.object({
  // Sem o parâmetro, a API usa o mês corrente em São Paulo.
  mes: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Mês inválido (use AAAA-MM)')
    .optional(),
});
export type RelatorioMensalQuery = z.infer<typeof relatorioMensalQuerySchema>;

export interface IndicadorRespostaSecom {
  cumpridas: number; // decididas em até 2 dias úteis
  estouradas: number; // passaram de 2 dias úteis (decididas ou não)
  emAndamento: number; // ainda sem decisão e dentro do prazo
  percentualCumprido: number | null; // cumpridas / (cumpridas + estouradas)
}

export interface IndicadorAntecedencia {
  eventos: number;
  noPrazo: number;
  foraDoPrazo: number;
  percentualNoPrazo: number | null;
}

export interface LinhaRelatorio {
  total: number;
  porStatus: Record<StatusPauta, number>;
  respostaSecom: IndicadorRespostaSecom;
  antecedencia: IndicadorAntecedencia;
}

export interface RelatorioMensal {
  mes: string; // AAAA-MM
  geradoEm: string;
  avisos: string[]; // ex.: ano sem feriados cadastrados
  secretarias: (LinhaRelatorio & {
    secretaria: { id: string; nome: string };
  })[];
  total: LinhaRelatorio;
}

// ---------- Prazos ----------

// Consulta usada pelo formulário para avisar, em tempo real, que o evento
// está a menos de 5 dias úteis. A regra continua só no servidor.
export const antecedenciaQuerySchema = z.object({
  dataEvento: z
    .string({ error: 'Informe a data do evento' })
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida')
    .refine(dataExiste, 'Data inválida'),
});
export type AntecedenciaQuery = z.infer<typeof antecedenciaQuerySchema>;

export interface Antecedencia {
  diasUteis: number;
  minimo: number;
  foraAntecedencia: boolean;
}

// ---------- Avisos ----------

// Avisos saem do histórico de eventos (não há tabela de avisos). O texto já
// vem pronto da API, porque a mesma regra vai alimentar e-mail e WhatsApp.
export interface Aviso {
  id: string; // id do evento que gerou o aviso
  tipo: string; // tipo do evento (DEVOLVIDA, ACEITA...)
  texto: string;
  observacao: string | null; // pergunta, resposta ou motivo, quando houver
  criadoEm: string;
  lido: boolean;
  pauta: { id: string; titulo: string; secretaria: string };
}

export interface Avisos {
  naoLidos: number;
  itens: Aviso[];
}

// "Li até aqui": o front manda a data do aviso mais recente que mostrou.
// Assim um aviso que chegou entre abrir e fechar o painel não some sem ser visto.
export const marcarAvisosVistosSchema = z.object({
  ate: z.iso.datetime({ error: 'Data inválida' }),
});
export type MarcarAvisosVistosInput = z.infer<typeof marcarAvisosVistosSchema>;
