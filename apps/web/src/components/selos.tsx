import { ROTULO_STATUS } from '@lagoa/shared';
import type { Sla, StatusPauta } from '../api/tipos';
import { situacaoPrazo } from '../lib/prazo';
import { Selo } from './ui';

const COR_STATUS: Record<StatusPauta, string> = {
  ENVIADA: 'bg-sky-50 text-sky-800 ring-sky-600/20',
  EM_ANALISE: 'bg-violet-50 text-violet-800 ring-violet-600/20',
  DEVOLVIDA: 'bg-orange-50 text-orange-800 ring-orange-600/25',
  ACEITA: 'bg-teal-50 text-teal-800 ring-teal-600/20',
  PUBLICADA: 'bg-emerald-50 text-emerald-800 ring-emerald-600/25',
  ARQUIVADA: 'bg-slate-100 text-slate-700 ring-slate-500/20',
};

export function SeloStatus({ status }: { status: StatusPauta }) {
  return <Selo className={COR_STATUS[status]}>{ROTULO_STATUS[status]}</Selo>;
}

const COR_PRAZO = {
  ok: 'bg-emerald-50 text-emerald-800 ring-emerald-600/20',
  atencao: 'bg-amber-50 text-amber-900 ring-amber-600/30',
  estourado: 'bg-red-50 text-red-800 ring-red-600/25',
  pausado: 'bg-slate-100 text-slate-700 ring-slate-500/20',
  neutro: 'bg-white text-slate-700 ring-slate-300',
};

export function SeloPrazo({ sla }: { sla: Sla }) {
  const { texto, tom } = situacaoPrazo(sla);
  return <Selo className={COR_PRAZO[tom]}>{texto}</Selo>;
}

export function SeloForaAntecedencia() {
  return (
    <Selo className="bg-amber-50 text-amber-900 ring-amber-600/30">
      Menos de 5 dias úteis de antecedência
    </Selo>
  );
}
