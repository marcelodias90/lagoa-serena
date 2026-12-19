import { Link, useSearchParams } from 'react-router';
import type { Perfil } from '@lagoa/shared';
import { usePautas, useUsuario } from '../api/hooks';
import type { PautaResumo, StatusPauta } from '../api/tipos';
import {
  SeloForaAntecedencia,
  SeloPrazo,
  SeloStatus,
} from '../components/selos';
import { situacaoPrazo } from '../lib/prazo';
import { Aviso, Carregando } from '../components/ui';
import { formatarData, formatarInstante, plural } from '../lib/formato';

// Uma tela de lista para os três perfis: a API já devolve só o que cada um
// pode ver; aqui mudam o título, as abas e a ordem.

interface Aba {
  id: string;
  rotulo: string;
  status: StatusPauta[] | null; // null = todas
  ordenar?: (a: PautaResumo, b: PautaResumo) => number;
}

// Fila do editor: prazo estourado primeiro, depois quem está há mais tempo
// esperando; as pausadas (com a secretaria) por último.
function urgencia(p: PautaResumo) {
  const t = situacaoPrazo(p.sla).tom;
  return t === 'estourado' ? 0 : t === 'atencao' ? 1 : t === 'pausado' ? 3 : 2;
}
const porUrgencia = (a: PautaResumo, b: PautaResumo) =>
  urgencia(a) - urgencia(b) ||
  b.sla.diasUteis - a.sla.diasUteis ||
  a.enviadaEm.localeCompare(b.enviadaEm);

const porDataEvento = (a: PautaResumo, b: PautaResumo) =>
  (a.dataEvento ?? '9999').localeCompare(b.dataEvento ?? '9999');

const ABAS: Record<Perfil, Aba[]> = {
  EDITOR: [
    {
      id: 'decidir',
      rotulo: 'A decidir',
      status: ['ENVIADA', 'EM_ANALISE', 'DEVOLVIDA'],
      ordenar: porUrgencia,
    },
    {
      id: 'producao',
      rotulo: 'Em produção',
      status: ['ACEITA'],
      ordenar: porDataEvento,
    },
    { id: 'publicadas', rotulo: 'Publicadas', status: ['PUBLICADA'] },
    { id: 'arquivadas', rotulo: 'Arquivadas', status: ['ARQUIVADA'] },
    { id: 'todas', rotulo: 'Todas', status: null },
  ],
  SECRETARIA: [
    {
      id: 'andamento',
      rotulo: 'Em andamento',
      status: ['ENVIADA', 'EM_ANALISE', 'DEVOLVIDA', 'ACEITA'],
    },
    { id: 'publicadas', rotulo: 'Publicadas', status: ['PUBLICADA'] },
    { id: 'arquivadas', rotulo: 'Arquivadas', status: ['ARQUIVADA'] },
    { id: 'todas', rotulo: 'Todas', status: null },
  ],
  JORNALISTA: [
    {
      id: 'produzir',
      rotulo: 'A produzir',
      status: ['ACEITA'],
      ordenar: porDataEvento,
    },
    { id: 'publicadas', rotulo: 'Publicadas', status: ['PUBLICADA'] },
  ],
};

const TITULO: Record<Perfil, { titulo: string; sub: string }> = {
  EDITOR: {
    titulo: 'Fila de pautas',
    sub: 'Sugestões de todas as secretarias, das mais urgentes às mais recentes.',
  },
  SECRETARIA: {
    titulo: 'Minhas pautas',
    sub: 'Acompanhe o andamento das sugestões enviadas à Secom.',
  },
  JORNALISTA: {
    titulo: 'Minhas pautas',
    sub: 'Pautas atribuídas a você, com tudo o que precisa para produzir.',
  },
};

export function Pautas() {
  const { data: usuario } = useUsuario();
  const { data: pautas, isPending, error } = usePautas();
  const [params, setParams] = useSearchParams();
  if (!usuario) return null;

  const abas = ABAS[usuario.perfil];
  const aba = abas.find((a) => a.id === params.get('aba')) ?? abas[0];
  const naAba = (a: Aba) =>
    (pautas ?? []).filter((p) => !a.status || a.status.includes(p.status));
  const lista = [...naAba(aba)].sort(aba.ordenar ?? (() => 0));
  const devolvidas = (pautas ?? []).filter((p) => p.status === 'DEVOLVIDA');
  const { titulo, sub } = TITULO[usuario.perfil];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">{titulo}</h1>
          <p className="text-sm text-slate-500">{sub}</p>
        </div>
        {usuario.perfil !== 'JORNALISTA' && (
          <Link
            to="/pautas/nova"
            className="inline-flex min-h-11 items-center rounded-lg bg-teal-700 px-4 font-medium text-white shadow-sm hover:bg-teal-800"
          >
            {usuario.perfil === 'EDITOR' ? 'Registrar pauta' : 'Nova pauta'}
          </Link>
        )}
      </div>

      {usuario.perfil === 'SECRETARIA' && devolvidas.length > 0 && (
        <Aviso
          tom="alerta"
          titulo={`${plural(devolvidas.length, 'pauta aguarda', 'pautas aguardam')} sua resposta`}
        >
          A Secom fez uma pergunta. O prazo de resposta dela fica pausado até
          você responder.
        </Aviso>
      )}

      <div
        role="tablist"
        className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1"
      >
        {abas.map((a) => {
          const ativa = a.id === aba.id;
          return (
            <button
              key={a.id}
              role="tab"
              aria-selected={ativa}
              onClick={() => setParams({ aba: a.id }, { replace: true })}
              className={`min-h-10 rounded-full px-4 text-sm font-medium whitespace-nowrap ring-1 ring-inset ${
                ativa
                  ? 'bg-slate-900 text-white ring-slate-900'
                  : 'bg-white text-slate-700 ring-slate-300 hover:bg-slate-50'
              }`}
            >
              {a.rotulo}
              {pautas && (
                <span className={ativa ? 'text-slate-300' : 'text-slate-400'}>
                  {' '}
                  {naAba(a).length}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {isPending && <Carregando />}
      {error && <Aviso tom="erro">Não foi possível carregar as pautas.</Aviso>}
      {pautas && lista.length === 0 && (
        <p className="rounded-xl border border-dashed border-slate-300 py-12 text-center text-slate-500">
          Nenhuma pauta aqui.
        </p>
      )}
      <ul className="space-y-3">
        {lista.map((p) => (
          <li key={p.id}>
            <CartaoPauta pauta={p} perfil={usuario.perfil} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function CartaoPauta({
  pauta: p,
  perfil,
}: {
  pauta: PautaResumo;
  perfil: Perfil;
}) {
  const aberta = ['ENVIADA', 'EM_ANALISE', 'DEVOLVIDA'].includes(p.status);
  return (
    <Link
      to={`/pautas/${p.id}`}
      className="block rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-teal-600/40 hover:shadow-sm"
    >
      <div className="flex flex-wrap items-center gap-2">
        <SeloStatus status={p.status} />
        {/* A secretaria também vê o prazo da Secom: transparência do acordo. */}
        {aberta && <SeloPrazo sla={p.sla} />}
        {p.foraAntecedencia && <SeloForaAntecedencia />}
      </div>
      <h2 className="mt-2 font-semibold text-slate-900">{p.titulo}</h2>
      <p className="mt-1 text-sm text-slate-600">
        {perfil !== 'SECRETARIA' && (
          <span className="font-medium text-slate-700">
            {p.secretaria.nome} ·{' '}
          </span>
        )}
        {p.tipo === 'EVENTO'
          ? `Evento em ${formatarData(p.dataEvento)}${p.horaEvento ? `, ${p.horaEvento}` : ''}`
          : 'Informativo'}
      </p>
      <p className="mt-1 text-xs text-slate-500">
        Enviada em {formatarInstante(p.enviadaEm)}
        {p.jornalista && perfil !== 'JORNALISTA' && (
          <> · Jornalista: {p.jornalista.nome}</>
        )}
      </p>
    </Link>
  );
}
