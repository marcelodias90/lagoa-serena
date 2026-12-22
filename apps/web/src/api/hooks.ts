import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import type {
  AcaoPauta,
  Antecedencia,
  Avisos,
  CriarPautaInput,
  LoginInput,
  RelatorioMensal,
  UsuarioLogado,
} from '@lagoa/shared';
import { ApiError, api } from './cliente';
import type { PautaDetalhe, PautaResumo, Pessoa } from './tipos';

// Chaves de cache num lugar só: invalidar a lista certa depois de cada ação.
export const chaves = {
  eu: ['eu'] as const,
  pautas: ['pautas'] as const,
  pauta: (id: string) => ['pautas', id] as const,
  jornalistas: ['jornalistas'] as const,
  secretarias: ['secretarias'] as const,
  relatorio: (mes: string) => ['relatorio', mes] as const,
  antecedencia: (data: string) => ['antecedencia', data] as const,
  avisos: ['avisos'] as const,
};

// ---------- Sessão ----------

// null = não logado. O cookie é httpOnly: o front não lê o token, só pergunta
// à API quem é o usuário.
export function useUsuario() {
  return useQuery({
    queryKey: chaves.eu,
    queryFn: async () => {
      try {
        return await api<UsuarioLogado>('/auth/me');
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return null;
        throw e;
      }
    },
    staleTime: Infinity,
    retry: false,
  });
}

export function useEntrar() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dados: LoginInput) =>
      api<UsuarioLogado>('/auth/login', { method: 'POST', body: dados }),
    onSuccess: (usuario) => trocarUsuario(qc, usuario),
  });
}

export function useSair() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<void>('/auth/logout', { method: 'POST' }),
    onSettled: () => trocarUsuario(qc, null),
  });
}

// Troca o usuário da sessão sem deixar nada do anterior em cache.
// Não usar qc.clear(): ele remove também a consulta ['eu'], e os componentes
// já inscritos nela ficariam presos à cópia antiga, sem ver a mudança (o
// "Sair" não voltava ao login; o teste e2e pegou).
function trocarUsuario(qc: QueryClient, usuario: UsuarioLogado | null) {
  qc.setQueryData(chaves.eu, usuario);
  qc.removeQueries({ predicate: (q) => q.queryKey[0] !== chaves.eu[0] });
}

// Sessão expirou no meio do uso (401 em qualquer chamada): volta ao login.
export function tratarSessaoExpirada(qc: QueryClient, erro: unknown) {
  if (erro instanceof ApiError && erro.status === 401) {
    qc.setQueryData(chaves.eu, null);
  }
}

// ---------- Pautas ----------

// Cerca de 60 pautas por mês: a lista vem inteira e as abas filtram no
// navegador. Sem paginação, que seria complexidade sem ganho nesse volume.
export function usePautas() {
  return useQuery({
    queryKey: chaves.pautas,
    queryFn: () => api<PautaResumo[]>('/pautas'),
  });
}

export function usePauta(id: string) {
  return useQuery({
    queryKey: chaves.pauta(id),
    queryFn: () => api<PautaDetalhe>(`/pautas/${id}`),
    retry: (n, e) => !(e instanceof ApiError && e.status === 404) && n < 2,
  });
}

export function useCriarPauta() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dados: CriarPautaInput) =>
      api<PautaDetalhe>('/pautas', { method: 'POST', body: dados }),
    onSuccess: (pauta) => {
      qc.setQueryData(chaves.pauta(pauta.id), pauta);
      qc.invalidateQueries({ queryKey: chaves.pautas, exact: true });
    },
  });
}

const ROTA_ACAO: Record<AcaoPauta, string> = {
  INICIAR_ANALISE: 'iniciar-analise',
  DEVOLVER: 'devolver',
  RESPONDER: 'responder',
  ACEITAR: 'aceitar',
  REATRIBUIR: 'reatribuir',
  PUBLICAR: 'publicar',
  ARQUIVAR: 'arquivar',
};

export function useAcaoPauta(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ acao, corpo }: { acao: AcaoPauta; corpo?: object }) =>
      api<PautaDetalhe>(`/pautas/${id}/${ROTA_ACAO[acao]}`, {
        method: 'POST',
        body: corpo ?? {},
      }),
    // A API devolve o detalhe atualizado: entra direto no cache.
    onSuccess: (pauta) => {
      qc.setQueryData(chaves.pauta(id), pauta);
      qc.invalidateQueries({ queryKey: chaves.pautas, exact: true });
      qc.invalidateQueries({ queryKey: ['relatorio'] });
    },
    // 409: alguém mexeu na pauta antes; recarrega para mostrar o estado atual.
    onError: (e) => {
      if (e instanceof ApiError && e.status === 409) {
        qc.invalidateQueries({ queryKey: chaves.pauta(id) });
      }
    },
  });
}

// ---------- Apoio ----------

export function useJornalistas(habilitado = true) {
  return useQuery({
    queryKey: chaves.jornalistas,
    queryFn: () => api<Pessoa[]>('/jornalistas'),
    enabled: habilitado,
    staleTime: 10 * 60_000,
  });
}

export function useSecretarias(habilitado = true) {
  return useQuery({
    queryKey: chaves.secretarias,
    queryFn: () => api<Pessoa[]>('/secretarias'),
    enabled: habilitado,
    staleTime: 10 * 60_000,
  });
}

// A regra de dias úteis fica só no servidor (depende dos feriados).
export function useAntecedencia(dataEvento: string | undefined) {
  return useQuery({
    queryKey: chaves.antecedencia(dataEvento ?? ''),
    queryFn: () =>
      api<Antecedencia>(`/prazos/antecedencia?dataEvento=${dataEvento}`),
    enabled: Boolean(dataEvento),
    staleTime: 5 * 60_000,
  });
}

export function useRelatorio(mes: string) {
  return useQuery({
    queryKey: chaves.relatorio(mes),
    queryFn: () => api<RelatorioMensal>(`/relatorios/mensal?mes=${mes}`),
  });
}

// ---------- Avisos ----------

// Pergunta a cada minuto e sempre que a pessoa volta à aba. Com cerca de 20
// usuários, isso basta; conexão em tempo real seria exagero.
export function useAvisos() {
  return useQuery({
    queryKey: chaves.avisos,
    queryFn: () => api<Avisos>('/avisos'),
    refetchInterval: 60_000,
    staleTime: 0,
  });
}

export function useMarcarAvisosVistos() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ate: string) =>
      api<void>('/avisos/vistos', { method: 'POST', body: { ate } }),
    // Zera só o contador: os itens continuam destacados enquanto o painel
    // está aberto, para a pessoa ver quais eram novos.
    onSuccess: () =>
      qc.setQueryData<Avisos>(chaves.avisos, (atual) =>
        atual ? { ...atual, naoLidos: 0 } : atual,
      ),
  });
}
