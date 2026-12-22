import type { ReactNode } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import type { Perfil } from '@lagoa/shared';
import { usePauta, useUsuario } from '../api/hooks';
import { ApiError } from '../api/cliente';
import type {
  EventoHistorico,
  PautaDetalhe,
  TipoPautaEvento,
} from '../api/tipos';
import { AcoesPauta } from '../components/AcoesPauta';
import { SeloForaAntecedencia, SeloStatus } from '../components/selos';
import { situacaoPrazo } from '../lib/prazo';
import { linkWhatsApp, mensagemWhatsApp } from '../lib/whatsapp';
import { Aviso, Carregando, Secao } from '../components/ui';
import {
  formatarData,
  formatarInstante,
  formatarTelefone,
} from '../lib/formato';

export function DetalhePauta() {
  const { id = '' } = useParams();
  const { data: usuario } = useUsuario();
  const { data: pauta, isPending, error } = usePauta(id);
  const criada = (useLocation().state as { criada?: boolean } | null)?.criada;

  if (isPending) return <Carregando />;
  if (error || !pauta || !usuario) {
    // 404 também para pauta de outra secretaria: a API não revela que existe.
    const naoAchou = error instanceof ApiError && error.status === 404;
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <Voltar />
        <Aviso tom="erro" titulo={naoAchou ? 'Pauta não encontrada' : 'Erro'}>
          {naoAchou
            ? 'Ela não existe ou você não tem acesso a ela.'
            : 'Não foi possível carregar a pauta. Tente de novo.'}
        </Aviso>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Voltar />
      {criada && (
        <Aviso tom="sucesso" titulo="Pauta enviada à Secom">
          Você acompanha o andamento por aqui. A resposta vem em até 2 dias
          úteis.
        </Aviso>
      )}

      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <SeloStatus status={pauta.status} />
          {pauta.foraAntecedencia && <SeloForaAntecedencia />}
        </div>
        <h1 className="text-2xl font-semibold text-slate-900">
          {pauta.titulo}
        </h1>
        <p className="text-sm text-slate-600">
          Secretaria de {pauta.secretaria.nome} ·{' '}
          {pauta.tipo === 'EVENTO' ? 'Evento' : 'Informativo'} · enviada em{' '}
          {formatarInstante(pauta.enviadaEm)}
        </p>
      </header>

      <Destaques pauta={pauta} perfil={usuario.perfil} />
      <AcoesPauta pauta={pauta} />
      {usuario.perfil === 'EDITOR' && <AvisarWhatsApp pauta={pauta} />}
      <Briefing pauta={pauta} />
      <Historico eventos={pauta.historico} />
    </div>
  );
}

// Para o editor avisar a secretaria (ou o grupo de hoje) sem copiar e colar.
// A mensagem leva o status atual e o link da pauta no sistema.
function AvisarWhatsApp({ pauta }: { pauta: PautaDetalhe }) {
  const url = `${window.location.origin}/pautas/${pauta.id}`;
  return (
    <a
      href={linkWhatsApp(mensagemWhatsApp(pauta, url))}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-base font-medium text-slate-800 shadow-xs hover:bg-slate-50 sm:w-auto"
    >
      <IconeWhatsApp />
      Avisar pelo WhatsApp
    </a>
  );
}

function IconeWhatsApp() {
  return (
    <svg viewBox="0 0 24 24" className="size-5 text-green-600" aria-hidden>
      <path
        fill="currentColor"
        d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.6-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2c0 1.3.9 2.5 1 2.7.1.2 1.8 2.8 4.4 3.9 1.6.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.2-.2-.4-.3Z"
      />
    </svg>
  );
}

function Voltar() {
  return (
    <p>
      <Link to="/pautas" className="text-sm font-medium text-teal-800">
        ← Pautas
      </Link>
    </p>
  );
}

// O que a pessoa mais precisa saber agora, conforme o status.
function Destaques({ pauta, perfil }: { pauta: PautaDetalhe; perfil: Perfil }) {
  const ultimaPergunta = [...pauta.historico]
    .reverse()
    .find((e) => e.tipo === 'DEVOLVIDA');
  const prazo = situacaoPrazo(pauta.sla);
  const tomPrazo =
    prazo.tom === 'estourado'
      ? 'erro'
      : prazo.tom === 'atencao'
        ? 'alerta'
        : prazo.tom === 'ok'
          ? 'sucesso'
          : 'info';

  return (
    <div className="space-y-3">
      {pauta.status === 'PUBLICADA' && pauta.linkPublicado && (
        <Aviso tom="sucesso" titulo="Matéria publicada">
          <a
            href={pauta.linkPublicado}
            target="_blank"
            rel="noreferrer"
            className="font-medium break-all underline"
          >
            {pauta.linkPublicado}
          </a>
        </Aviso>
      )}
      {pauta.status === 'ARQUIVADA' && (
        <Aviso tom="info" titulo="Pauta arquivada">
          Motivo: {pauta.motivoArquivamento}
        </Aviso>
      )}
      {pauta.status === 'DEVOLVIDA' && ultimaPergunta && (
        <Aviso
          tom="alerta"
          titulo={
            perfil === 'SECRETARIA'
              ? 'A Secom precisa de mais informações'
              : 'Aguardando resposta da secretaria'
          }
        >
          “{ultimaPergunta.observacao}”
        </Aviso>
      )}
      {pauta.status === 'ACEITA' && pauta.jornalista && (
        <Aviso tom="info" titulo="Aceita pela Secom">
          Jornalista responsável: {pauta.jornalista.nome}.
        </Aviso>
      )}
      <Aviso tom={tomPrazo} titulo="Prazo de resposta da Secom">
        {prazo.texto}. O acordo é de 2 dias úteis; o tempo em que a pauta fica
        com a secretaria não conta.
      </Aviso>
    </div>
  );
}

function Briefing({ pauta }: { pauta: PautaDetalhe }) {
  const itens: [string, ReactNode][] = [];
  if (pauta.tipo === 'EVENTO') {
    itens.push([
      'Quando',
      `${formatarData(pauta.dataEvento)}${pauta.horaEvento ? `, às ${pauta.horaEvento}` : ''}`,
    ]);
  }
  itens.push(['Local', pauta.local]);
  itens.push([
    'Porta-voz',
    <>
      {pauta.portaVozNome} ·{' '}
      <a
        href={`tel:+55${pauta.portaVozTelefone}`}
        className="font-medium text-teal-800 underline"
      >
        {formatarTelefone(pauta.portaVozTelefone)}
      </a>
    </>,
  ]);
  if (pauta.justificativaUrgencia) {
    itens.push(['Justificativa da urgência', pauta.justificativaUrgencia]);
  }
  if (pauta.jornalista) itens.push(['Jornalista', pauta.jornalista.nome]);
  itens.push(['Registrada por', pauta.criadoPor.nome]);

  return (
    <Secao titulo="Briefing">
      <p className="whitespace-pre-line text-slate-800">{pauta.descricao}</p>
      <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
        {itens.map(([rotulo, valor]) => (
          <div key={rotulo}>
            <dt className="text-xs font-medium text-slate-500 uppercase">
              {rotulo}
            </dt>
            <dd className="mt-0.5 text-slate-800">{valor}</dd>
          </div>
        ))}
      </dl>
    </Secao>
  );
}

const ROTULO_EVENTO: Record<TipoPautaEvento, string> = {
  CRIADA: 'Pauta enviada',
  ANALISE_INICIADA: 'Análise iniciada',
  DEVOLVIDA: 'Devolvida com pergunta',
  RESPONDIDA: 'Secretaria respondeu',
  ACEITA: 'Aceita e atribuída',
  REATRIBUIDA: 'Jornalista trocado',
  PUBLICADA: 'Publicada',
  ARQUIVADA: 'Arquivada',
};

function Historico({ eventos }: { eventos: EventoHistorico[] }) {
  return (
    <Secao titulo="Histórico">
      <ol className="relative space-y-4 border-l-2 border-slate-200 pl-5">
        {eventos.map((e) => (
          <li key={e.id} className="relative">
            <span className="absolute top-1.5 -left-[1.6rem] size-3 rounded-full border-2 border-white bg-teal-600 ring-1 ring-slate-200" />
            <p className="font-medium text-slate-900">
              {ROTULO_EVENTO[e.tipo]}
            </p>
            <p className="text-xs text-slate-500">
              {formatarInstante(e.createdAt)} · {e.autor.nome}
            </p>
            {e.observacao && (
              <p className="mt-1 rounded-lg bg-slate-50 px-3 py-2 text-sm whitespace-pre-line text-slate-700">
                {e.observacao}
              </p>
            )}
          </li>
        ))}
      </ol>
    </Secao>
  );
}
