import { useState, type FormEvent } from 'react';
import {
  aceitarPautaSchema,
  arquivarPautaSchema,
  devolverPautaSchema,
  publicarPautaSchema,
  reatribuirPautaSchema,
  responderPautaSchema,
} from '@lagoa/shared';
import { useAcaoPauta, useJornalistas, useUsuario } from '../api/hooks';
import { separarErros } from '../api/cliente';
import type { AcaoPauta, PautaDetalhe } from '../api/tipos';
import { Botao, Campo, ErrosGerais, Secao, classeInput } from './ui';

// Basta o safeParse dos schemas do @lagoa/shared.
type SchemaAcao = {
  safeParse: (
    v: unknown,
  ) =>
    | { success: true; data: unknown }
    | { success: false; error: { issues: { message: string }[] } };
};

interface ConfigAcao {
  rotulo: string;
  confirmar?: string;
  perigo?: boolean;
  campo?: {
    nome: string;
    rotulo: string;
    tipo: 'texto' | 'url' | 'jornalista';
    dica?: string;
  };
  schema?: SchemaAcao;
}

// Quais ações aparecem quem decide é a API (campo `acoes` do detalhe, tirado
// do mesmo mapa de transições que valida a requisição). Aqui é só a tela.
const ACOES: Record<AcaoPauta, ConfigAcao> = {
  INICIAR_ANALISE: { rotulo: 'Iniciar análise' },
  ACEITAR: {
    rotulo: 'Aceitar e atribuir',
    confirmar: 'Aceitar pauta',
    campo: { nome: 'jornalistaId', rotulo: 'Jornalista', tipo: 'jornalista' },
    schema: aceitarPautaSchema,
  },
  DEVOLVER: {
    rotulo: 'Devolver com pergunta',
    confirmar: 'Devolver à secretaria',
    campo: {
      nome: 'pergunta',
      rotulo: 'O que falta saber?',
      tipo: 'texto',
      dica: 'A secretaria vê a pergunta. O prazo da Secom fica pausado até ela responder.',
    },
    schema: devolverPautaSchema,
  },
  RESPONDER: {
    rotulo: 'Responder à Secom',
    confirmar: 'Enviar resposta',
    campo: { nome: 'resposta', rotulo: 'Sua resposta', tipo: 'texto' },
    schema: responderPautaSchema,
  },
  REATRIBUIR: {
    rotulo: 'Trocar jornalista',
    confirmar: 'Trocar',
    campo: {
      nome: 'jornalistaId',
      rotulo: 'Novo jornalista',
      tipo: 'jornalista',
    },
    schema: reatribuirPautaSchema,
  },
  PUBLICAR: {
    rotulo: 'Marcar como publicada',
    confirmar: 'Registrar publicação',
    campo: {
      nome: 'linkPublicado',
      rotulo: 'Link da matéria',
      tipo: 'url',
      dica: 'A secretaria verá este link.',
    },
    schema: publicarPautaSchema,
  },
  ARQUIVAR: {
    rotulo: 'Arquivar',
    confirmar: 'Arquivar pauta',
    perigo: true,
    campo: {
      nome: 'motivo',
      rotulo: 'Motivo',
      tipo: 'texto',
      dica: 'O motivo fica visível para a secretaria.',
    },
    schema: arquivarPautaSchema,
  },
};

export function AcoesPauta({ pauta }: { pauta: PautaDetalhe }) {
  const { data: usuario } = useUsuario();
  // Só uma ação possível com formulário (ex.: secretaria respondendo): já
  // abre o formulário, sem um clique a mais.
  const unica =
    pauta.acoes.length === 1 && ACOES[pauta.acoes[0]].campo
      ? pauta.acoes[0]
      : null;
  const [aberta, setAberta] = useState<AcaoPauta | null>(null);
  const atual = aberta ?? unica;
  const executar = useAcaoPauta(pauta.id);

  if (pauta.acoes.length === 0) return null;

  return (
    <Secao titulo="O que fazer agora">
      {atual && ACOES[atual].campo ? (
        <FormularioAcao
          key={`${atual}-${pauta.status}`}
          acao={atual}
          pauta={pauta}
          executar={executar}
          aoCancelar={unica ? undefined : () => setAberta(null)}
          mostrarJornalistas={usuario?.perfil === 'EDITOR'}
        />
      ) : (
        <div className="space-y-3">
          <ErrosGerais
            erros={executar.error ? separarErros(executar.error).gerais : []}
          />
          <div className="flex flex-wrap gap-2">
            {pauta.acoes.map((acao, i) => {
              const c = ACOES[acao];
              return (
                <Botao
                  key={acao}
                  variante={
                    c.perigo ? 'perigo' : i === 0 ? 'primario' : 'secundario'
                  }
                  carregando={
                    executar.isPending && executar.variables?.acao === acao
                  }
                  onClick={() => {
                    executar.reset();
                    if (c.campo) setAberta(acao);
                    else executar.mutate({ acao });
                  }}
                  className="grow sm:grow-0"
                >
                  {c.rotulo}
                </Botao>
              );
            })}
          </div>
        </div>
      )}
    </Secao>
  );
}

function FormularioAcao({
  acao,
  pauta,
  executar,
  aoCancelar,
  mostrarJornalistas,
}: {
  acao: AcaoPauta;
  pauta: PautaDetalhe;
  executar: ReturnType<typeof useAcaoPauta>;
  aoCancelar?: () => void;
  mostrarJornalistas: boolean;
}) {
  const c = ACOES[acao];
  const campo = c.campo!;
  const jornalistas = useJornalistas(
    mostrarJornalistas && campo.tipo === 'jornalista',
  );
  const [valor, setValor] = useState('');
  const [tentou, setTentou] = useState(false);

  const corpo = { [campo.nome]: valor };
  const r = c.schema!.safeParse(corpo);
  const erroCliente = r.success ? undefined : r.error.issues[0]?.message;
  const doServidor = executar.error ? separarErros(executar.error) : null;
  const erro =
    doServidor?.porCampo[campo.nome] ?? (tentou ? erroCliente : undefined);

  function enviar(e: FormEvent) {
    e.preventDefault();
    setTentou(true);
    if (!r.success) return;
    executar.mutate(
      { acao, corpo: r.data as object },
      { onSuccess: () => aoCancelar?.() },
    );
  }

  const id = `acao-${campo.nome}`;
  return (
    <form onSubmit={enviar} noValidate className="space-y-3">
      <p className="font-medium text-slate-900">{c.rotulo}</p>
      <ErrosGerais erros={doServidor?.gerais ?? []} />
      <Campo id={id} rotulo={campo.rotulo} erro={erro} dica={campo.dica}>
        {campo.tipo === 'texto' && (
          <textarea
            id={id}
            rows={3}
            autoFocus
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            aria-invalid={Boolean(erro)}
            className={classeInput}
          />
        )}
        {campo.tipo === 'url' && (
          <input
            id={id}
            type="url"
            inputMode="url"
            autoFocus
            placeholder="https://"
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            aria-invalid={Boolean(erro)}
            className={classeInput}
          />
        )}
        {campo.tipo === 'jornalista' && (
          <select
            id={id}
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            aria-invalid={Boolean(erro)}
            className={classeInput}
          >
            <option value="">Escolha…</option>
            {jornalistas.data
              ?.filter((j) => j.id !== pauta.jornalista?.id)
              .map((j) => (
                <option key={j.id} value={j.id}>
                  {j.nome}
                </option>
              ))}
          </select>
        )}
      </Campo>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {aoCancelar && (
          <Botao type="button" variante="discreto" onClick={aoCancelar}>
            Cancelar
          </Botao>
        )}
        <Botao
          type="submit"
          variante={c.perigo ? 'perigo' : 'primario'}
          carregando={executar.isPending}
        >
          {c.confirmar ?? c.rotulo}
        </Botao>
      </div>
    </form>
  );
}
