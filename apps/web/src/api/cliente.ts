// Cliente HTTP mínimo. Tudo passa por /api, que o Vite (dev) ou o proxy
// reverso (produção) repassa para a API na mesma origem: o cookie de sessão
// vai junto sozinho e a proteção contra CSRF aceita a requisição.

export class ApiError extends Error {
  readonly status: number;
  readonly mensagens: string[];
  readonly corpo: Record<string, unknown>;

  constructor(
    status: number,
    mensagens: string[],
    corpo: Record<string, unknown> = {},
  ) {
    super(mensagens[0] ?? 'Erro inesperado.');
    this.status = status;
    this.mensagens = mensagens;
    this.corpo = corpo;
  }
}

export async function api<T>(
  caminho: string,
  opcoes: { method?: 'GET' | 'POST'; body?: unknown } = {},
): Promise<T> {
  const temCorpo = opcoes.body !== undefined;
  let res: Response;
  try {
    res = await fetch(`/api${caminho}`, {
      method: opcoes.method ?? 'GET',
      credentials: 'same-origin',
      headers: temCorpo ? { 'Content-Type': 'application/json' } : undefined,
      body: temCorpo ? JSON.stringify(opcoes.body) : undefined,
    });
  } catch {
    throw new ApiError(0, [
      'Sem conexão com o servidor. Verifique a internet e tente de novo.',
    ]);
  }

  if (res.status === 204) return undefined as T;
  const corpo = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const m = corpo.message;
    const mensagens = Array.isArray(m)
      ? m.map(String)
      : [typeof m === 'string' ? m : 'Erro inesperado no servidor.'];
    throw new ApiError(res.status, mensagens, corpo);
  }
  return corpo as T;
}

// A API devolve erros de validação como "campo: mensagem". Separa os que têm
// campo (para mostrar embaixo do input) dos gerais (para um aviso no topo).
export function separarErros(erro: unknown): {
  porCampo: Record<string, string>;
  gerais: string[];
} {
  if (!(erro instanceof ApiError)) {
    return { porCampo: {}, gerais: ['Erro inesperado. Tente de novo.'] };
  }
  const porCampo: Record<string, string> = {};
  const gerais: string[] = [];
  for (const m of erro.mensagens) {
    const achou = /^(\w+): (.+)$/.exec(m);
    if (achou && erro.status === 400) porCampo[achou[1]] ??= achou[2];
    else gerais.push(m);
  }
  return { porCampo, gerais };
}
