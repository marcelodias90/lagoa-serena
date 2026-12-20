import type { ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import {
  hojeSaoPaulo,
  type LinhaRelatorio,
  type RelatorioMensal,
} from '@lagoa/shared';
import { useRelatorio } from '../api/hooks';
import { Aviso, Botao, Carregando, classeInput } from '../components/ui';
import { formatarInstante, formatarMes, plural } from '../lib/formato';

// Relatório do mês: os dois acordos (resposta em 2 dias úteis e antecedência
// de 5 dias úteis) medidos a partir dos eventos, por secretaria.

function somarMes(mes: string, n: number) {
  const [a, m] = mes.split('-').map(Number);
  const d = new Date(Date.UTC(a, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

export function Relatorio() {
  const [params, setParams] = useSearchParams();
  const mesAtual = hojeSaoPaulo().slice(0, 7);
  const mes = /^\d{4}-\d{2}$/.test(params.get('mes') ?? '')
    ? params.get('mes')!
    : mesAtual;
  const { data, isPending, error } = useRelatorio(mes);
  const irPara = (m: string) => setParams({ mes: m }, { replace: true });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            Relatório mensal
          </h1>
          <p className="text-sm text-slate-500 first-letter:uppercase">
            Pautas enviadas em {formatarMes(mes)}
          </p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto print:hidden">
          <Botao
            variante="secundario"
            aria-label="Mês anterior"
            onClick={() => irPara(somarMes(mes, -1))}
          >
            ‹
          </Botao>
          <input
            type="month"
            aria-label="Mês"
            value={mes}
            max={mesAtual}
            onChange={(e) => e.target.value && irPara(e.target.value)}
            className={`${classeInput} w-auto min-w-0 flex-1 sm:flex-none`}
          />
          <Botao
            variante="secundario"
            aria-label="Próximo mês"
            disabled={mes >= mesAtual}
            onClick={() => irPara(somarMes(mes, 1))}
          >
            ›
          </Botao>
          <Botao variante="secundario" onClick={() => window.print()}>
            Imprimir
          </Botao>
        </div>
      </div>

      {isPending && <Carregando />}
      {error && <Aviso tom="erro">Não foi possível gerar o relatório.</Aviso>}
      {data?.avisos.map((a) => (
        <Aviso key={a} tom="alerta" titulo="Calendário de feriados incompleto">
          {a}
        </Aviso>
      ))}
      {data && <Conteudo r={data} />}
    </div>
  );
}

function Conteudo({ r }: { r: RelatorioMensal }) {
  const t = r.total;
  const comPautas = r.secretarias
    .filter((s) => s.total > 0)
    .sort((a, b) => b.total - a.total);
  const semPautas = r.secretarias.filter((s) => s.total === 0);

  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Indicador rotulo="Pautas recebidas" valor={String(t.total)}>
          {plural(t.porStatus.PUBLICADA, 'publicada', 'publicadas')} ·{' '}
          {plural(t.porStatus.ARQUIVADA, 'arquivada', 'arquivadas')}
        </Indicador>
        <Indicador
          rotulo="Respostas no prazo"
          valor={percentual(t.respostaSecom.percentualCumprido)}
        >
          {t.respostaSecom.cumpridas} de{' '}
          {t.respostaSecom.cumpridas + t.respostaSecom.estouradas} em até 2 dias
          úteis
        </Indicador>
        <Indicador
          rotulo="Eventos com antecedência"
          valor={percentual(t.antecedencia.percentualNoPrazo)}
        >
          {t.antecedencia.noPrazo} de {t.antecedencia.eventos} com 5+ dias úteis
        </Indicador>
        <Indicador
          rotulo="Aguardando resposta"
          valor={String(t.respostaSecom.emAndamento)}
        >
          ainda dentro do prazo
        </Indicador>
      </div>

      {t.total === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 py-12 text-center text-slate-500">
          Nenhuma pauta enviada neste mês.
        </p>
      ) : (
        <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
          <h2 className="border-b border-slate-100 px-4 py-3 text-sm font-semibold tracking-wide text-slate-500 uppercase">
            Por secretaria
          </h2>
          {/* Celular: um cartão por secretaria. Tela larga: tabela. */}
          <ul className="divide-y divide-slate-100 sm:hidden">
            {comPautas.map((s) => (
              <li key={s.secretaria.id} className="space-y-2 px-4 py-3">
                <p className="flex justify-between font-medium text-slate-900">
                  {s.secretaria.nome}
                  <span className="text-slate-600">
                    {plural(s.total, 'pauta', 'pautas')}
                  </span>
                </p>
                <Medidor
                  rotulo="Resposta no prazo"
                  pct={s.respostaSecom.percentualCumprido}
                  detalhe={detalheResposta(s)}
                />
                <Medidor
                  rotulo="Antecedência"
                  pct={s.antecedencia.percentualNoPrazo}
                  detalhe={detalheAntecedencia(s)}
                />
              </li>
            ))}
          </ul>
          <table className="hidden w-full text-sm sm:table">
            <thead className="text-left text-xs text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-2 font-medium">Secretaria</th>
                <th className="px-4 py-2 text-right font-medium">Pautas</th>
                <th className="px-4 py-2 font-medium">Resposta no prazo</th>
                <th className="px-4 py-2 font-medium">Antecedência</th>
                <th className="px-4 py-2 text-right font-medium">Publicadas</th>
                <th className="px-4 py-2 text-right font-medium">Arquivadas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {comPautas.map((s) => (
                <tr key={s.secretaria.id}>
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {s.secretaria.nome}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {s.total}
                  </td>
                  <td className="w-56 px-4 py-3">
                    <Medidor
                      pct={s.respostaSecom.percentualCumprido}
                      detalhe={detalheResposta(s)}
                    />
                  </td>
                  <td className="w-56 px-4 py-3">
                    <Medidor
                      pct={s.antecedencia.percentualNoPrazo}
                      detalhe={detalheAntecedencia(s)}
                    />
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {s.porStatus.PUBLICADA}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {s.porStatus.ARQUIVADA}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {semPautas.length > 0 && (
            <p className="border-t border-slate-100 px-4 py-3 text-sm text-slate-500">
              Sem pautas no mês:{' '}
              {semPautas.map((s) => s.secretaria.nome).join(', ')}.
            </p>
          )}
        </section>
      )}

      <p className="text-xs text-slate-500">
        Prazo de resposta: até 2 dias úteis com a Secom, sem contar o tempo em
        que a pauta ficou com a secretaria. Pautas ainda sem decisão e dentro do
        prazo não entram no percentual; as que já passaram do prazo contam como
        fora. Antecedência: eventos enviados com pelo menos 5 dias úteis. Gerado
        em {formatarInstante(r.geradoEm)}.
      </p>
    </>
  );
}

const percentual = (p: number | null) => (p === null ? '—' : `${p}%`);

function detalheResposta(s: LinhaRelatorio) {
  const r = s.respostaSecom;
  const base = r.cumpridas + r.estouradas;
  return base === 0
    ? 'nenhuma decidida'
    : `${r.cumpridas} de ${base}${r.emAndamento ? ` · ${r.emAndamento} aguardando` : ''}`;
}

function detalheAntecedencia(s: LinhaRelatorio) {
  const a = s.antecedencia;
  return a.eventos === 0 ? 'sem eventos' : `${a.noPrazo} de ${a.eventos}`;
}

function Indicador({
  rotulo,
  valor,
  children,
}: {
  rotulo: string;
  valor: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <p className="text-sm text-slate-600">{rotulo}</p>
      <p className="mt-1 text-3xl font-semibold text-slate-900 tabular-nums">
        {valor}
      </p>
      <p className="mt-1 text-xs text-slate-500">{children}</p>
    </div>
  );
}

// Medidor: o preenchimento indica a situação (bom / atenção / ruim) e o
// número vem sempre escrito ao lado, para não depender só da cor.
function Medidor({
  rotulo,
  pct,
  detalhe,
}: {
  rotulo?: string;
  pct: number | null;
  detalhe: string;
}) {
  const cor =
    pct === null
      ? ''
      : pct >= 80
        ? 'bg-teal-600'
        : pct >= 50
          ? 'bg-amber-500'
          : 'bg-red-600';
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="text-slate-600">{rotulo}</span>
        <span>
          <span className="font-semibold text-slate-900 tabular-nums">
            {percentual(pct)}
          </span>{' '}
          <span className="text-xs text-slate-500">{detalhe}</span>
        </span>
      </div>
      <div
        role="meter"
        aria-label={rotulo ?? 'Percentual'}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct ?? undefined}
        className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100"
      >
        {pct !== null && (
          <div
            className={`h-full rounded-full ${cor}`}
            style={{ width: `${Math.max(pct, 2)}%` }}
          />
        )}
      </div>
    </div>
  );
}
