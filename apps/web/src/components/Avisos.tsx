import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import type { Aviso } from '@lagoa/shared';
import { useAvisos, useMarcarAvisosVistos } from '../api/hooks';
import { formatarRelativo } from '../lib/formato';

const TITULO_PAGINA = 'Pautas · Secom Lagoa Serena';

// Sino com contador no topo. Os avisos vêm do histórico de eventos, já
// filtrados pela visibilidade do usuário na API.
export function SinoAvisos() {
  const { data } = useAvisos();
  const marcar = useMarcarAvisosVistos();
  const [aberto, setAberto] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  const naoLidos = data?.naoLidos ?? 0;

  // O contador também aparece na aba do navegador.
  useEffect(() => {
    document.title = naoLidos
      ? `(${naoLidos}) ${TITULO_PAGINA}`
      : TITULO_PAGINA;
    return () => {
      document.title = TITULO_PAGINA;
    };
  }, [naoLidos]);

  // Fecha ao clicar fora ou apertar Esc.
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => {
      if (!caixa.current?.contains(e.target as Node)) setAberto(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setAberto(false);
    document.addEventListener('pointerdown', fora);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', fora);
      document.removeEventListener('keydown', esc);
    };
  }, [aberto]);

  function alternar() {
    const abrindo = !aberto;
    setAberto(abrindo);
    // Marca como visto até o aviso mais recente mostrado (não "até agora"):
    // um aviso que chegue neste meio-tempo continua contando.
    const maisRecente = data?.itens[0];
    if (abrindo && naoLidos > 0 && maisRecente) {
      marcar.mutate(maisRecente.criadoEm);
    }
  }

  return (
    <div ref={caixa} className="relative">
      <button
        onClick={alternar}
        aria-expanded={aberto}
        aria-label={
          naoLidos
            ? `Avisos: ${naoLidos} ${naoLidos === 1 ? 'novo' : 'novos'}`
            : 'Avisos'
        }
        className="relative grid size-11 place-items-center rounded-lg text-slate-600 hover:bg-slate-100"
      >
        <IconeSino />
        {naoLidos > 0 && (
          <span
            aria-hidden
            className="absolute top-1 right-1 grid min-w-5 place-items-center rounded-full bg-red-600 px-1 text-xs leading-5 font-semibold text-white"
          >
            {naoLidos > 9 ? '9+' : naoLidos}
          </span>
        )}
      </button>

      {aberto && (
        // No celular ocupa a largura da tela (o sino não fica na ponta direita);
        // no desktop, abre embaixo do sino.
        <section
          aria-label="Avisos"
          className="fixed inset-x-3 top-16 z-20 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-96"
        >
          <h2 className="border-b border-slate-100 px-4 py-3 text-sm font-semibold text-slate-900">
            Avisos
          </h2>
          {data?.itens.length ? (
            <ul className="max-h-[70dvh] divide-y divide-slate-100 overflow-y-auto">
              {data.itens.map((a) => (
                <ItemAviso
                  key={a.id}
                  aviso={a}
                  aoAbrir={() => setAberto(false)}
                />
              ))}
            </ul>
          ) : (
            <p className="px-4 py-6 text-sm text-slate-500">
              Nenhum aviso nos últimos 30 dias.
            </p>
          )}
        </section>
      )}
    </div>
  );
}

function ItemAviso({ aviso, aoAbrir }: { aviso: Aviso; aoAbrir: () => void }) {
  return (
    <li>
      <Link
        to={`/pautas/${aviso.pauta.id}`}
        onClick={aoAbrir}
        className={`flex gap-3 px-4 py-3 hover:bg-slate-50 ${aviso.lido ? '' : 'bg-teal-50/60'}`}
      >
        <span
          aria-hidden
          className={`mt-1.5 size-2 shrink-0 rounded-full ${aviso.lido ? 'bg-transparent' : 'bg-teal-600'}`}
        />
        <span className="min-w-0 space-y-0.5">
          <span className="block text-sm font-medium text-slate-900">
            {aviso.texto}
            {!aviso.lido && <span className="sr-only"> (novo)</span>}
          </span>
          <span className="block truncate text-sm text-slate-600">
            {aviso.pauta.titulo}
          </span>
          {aviso.observacao && (
            <span className="line-clamp-2 block text-sm text-slate-500 italic">
              “{aviso.observacao}”
            </span>
          )}
          <span className="block text-xs text-slate-500">
            {formatarRelativo(aviso.criadoEm)}
          </span>
        </span>
      </Link>
    </li>
  );
}

function IconeSino() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-6"
      aria-hidden
    >
      <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </svg>
  );
}
