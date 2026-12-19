import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import {
  criarPautaSchema,
  hojeSaoPaulo,
  type CriarPautaInput,
  type TipoPauta,
} from '@lagoa/shared';
import {
  useAntecedencia,
  useCriarPauta,
  useSecretarias,
  useUsuario,
} from '../api/hooks';
import { ApiError, separarErros } from '../api/cliente';
import {
  Aviso,
  Botao,
  Campo,
  ErrosGerais,
  classeInput,
} from '../components/ui';
import { plural } from '../lib/formato';

type Valores = {
  secretariaId: string;
  tipo: TipoPauta;
  titulo: string;
  descricao: string;
  dataEvento: string;
  horaEvento: string;
  local: string;
  portaVozNome: string;
  portaVozTelefone: string;
  justificativaUrgencia: string;
};
type NomeCampo = keyof Valores;

const INICIAL: Valores = {
  secretariaId: '',
  tipo: 'EVENTO',
  titulo: '',
  descricao: '',
  dataEvento: '',
  horaEvento: '',
  local: '',
  portaVozNome: '',
  portaVozTelefone: '',
  justificativaUrgencia: '',
};

// Ordem dos campos na tela (para focar o primeiro com erro).
const ORDEM: NomeCampo[] = [
  'secretariaId',
  'titulo',
  'descricao',
  'dataEvento',
  'horaEvento',
  'local',
  'portaVozNome',
  'portaVozTelefone',
  'justificativaUrgencia',
];

const MIN_JUSTIFICATIVA = 10;

// Campo opcional vazio vai como undefined, não "" (senão o Zod reclama).
const ouUndefined = (s: string) => (s.trim() === '' ? undefined : s);

export function NovaPauta() {
  const { data: usuario } = useUsuario();
  const ehEditor = usuario?.perfil === 'EDITOR';
  const secretarias = useSecretarias(ehEditor);
  const criar = useCriarPauta();
  const navigate = useNavigate();

  const [v, setV] = useState<Valores>(INICIAL);
  const [tocados, setTocados] = useState<Set<NomeCampo>>(new Set());
  const [tentouEnviar, setTentouEnviar] = useState(false);
  const [errosServidor, setErrosServidor] = useState<Record<string, string>>(
    {},
  );
  const [servidorPediuJustificativa, setServidorPediuJustificativa] =
    useState(false);

  const evento = v.tipo === 'EVENTO';
  const entrada = {
    tipo: v.tipo,
    titulo: v.titulo,
    descricao: v.descricao,
    dataEvento: evento ? ouUndefined(v.dataEvento) : undefined,
    horaEvento: evento ? ouUndefined(v.horaEvento) : undefined,
    local: v.local,
    portaVozNome: v.portaVozNome,
    portaVozTelefone: v.portaVozTelefone,
    justificativaUrgencia: ouUndefined(v.justificativaUrgencia),
    secretariaId: ehEditor ? ouUndefined(v.secretariaId) : undefined,
  };

  // Mesmo schema da API: o que passa aqui passa lá.
  const validacao = criarPautaSchema.safeParse(entrada);
  const errosCliente: Partial<Record<NomeCampo, string>> = {};
  if (!validacao.success) {
    for (const i of validacao.error.issues) {
      errosCliente[i.path[0] as NomeCampo] ??= i.message;
    }
  }
  if (ehEditor && !entrada.secretariaId) {
    errosCliente.secretariaId = 'Escolha a secretaria da pauta';
  }

  // Aviso de antecedência: quem decide é a API (dias úteis + feriados).
  const dataValida =
    evento && entrada.dataEvento && !errosCliente.dataEvento
      ? entrada.dataEvento
      : undefined;
  const antecedencia = useAntecedencia(dataValida);
  const foraDoPrazo =
    evento &&
    ((dataValida && antecedencia.data?.foraAntecedencia) ||
      servidorPediuJustificativa);
  if (
    foraDoPrazo &&
    v.justificativaUrgencia.trim().length < MIN_JUSTIFICATIVA
  ) {
    errosCliente.justificativaUrgencia = `Explique a urgência (mínimo ${MIN_JUSTIFICATIVA} caracteres)`;
  }

  const erro = (c: NomeCampo) =>
    errosServidor[c] ??
    (tocados.has(c) || tentouEnviar ? errosCliente[c] : undefined);

  function mudar<K extends NomeCampo>(campo: K, valor: Valores[K]) {
    setV((atual) => ({ ...atual, [campo]: valor }));
    setErrosServidor((atual) => {
      const resto = { ...atual };
      delete resto[campo];
      return resto;
    });
  }
  const tocar = (c: NomeCampo) => setTocados((t) => new Set(t).add(c));

  // Props comuns de cada input: valor, mudança, foco perdido e acessibilidade.
  const ligar = (c: NomeCampo) => ({
    id: c,
    name: c,
    value: v[c],
    onChange: (
      e: ChangeEvent<
        HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
      >,
    ) => mudar(c, e.target.value),
    onBlur: () => tocar(c),
    'aria-invalid': Boolean(erro(c)),
    'aria-describedby': erro(c) ? `${c}-erro` : undefined,
  });

  function enviar(e: FormEvent) {
    e.preventDefault();
    setTentouEnviar(true);
    const primeiro = ORDEM.find((c) => errosCliente[c] || errosServidor[c]);
    if (primeiro || !validacao.success) {
      document.getElementById(primeiro ?? 'titulo')?.focus();
      return;
    }
    criar.mutate(validacao.data as CriarPautaInput, {
      onSuccess: (p) =>
        navigate(`/pautas/${p.id}`, { state: { criada: true } }),
      onError: (err) => {
        setErrosServidor(separarErros(err).porCampo);
        if (err instanceof ApiError && err.corpo.foraAntecedencia) {
          setServidorPediuJustificativa(true);
        }
      },
    });
  }

  const gerais = criar.error ? separarErros(criar.error).gerais : [];

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <Link to="/pautas" className="text-sm font-medium text-teal-800">
          ← Voltar
        </Link>
        <h1 className="mt-2 text-2xl font-semibold text-slate-900">
          {ehEditor ? 'Registrar pauta' : 'Nova pauta'}
        </h1>
        <p className="text-sm text-slate-500">
          {ehEditor
            ? 'Para sugestões que chegaram por WhatsApp, e-mail ou telefone. A pauta entra no fluxo em nome da secretaria.'
            : 'Preencha com calma: a Secom responde em até 2 dias úteis.'}
        </p>
      </div>

      <form
        onSubmit={enviar}
        noValidate
        className="space-y-5 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6"
      >
        <ErrosGerais erros={gerais} />

        {ehEditor && (
          <Campo
            id="secretariaId"
            rotulo="Em nome de qual secretaria?"
            erro={erro('secretariaId')}
          >
            <select {...ligar('secretariaId')} className={classeInput}>
              <option value="">Escolha…</option>
              {secretarias.data?.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nome}
                </option>
              ))}
            </select>
          </Campo>
        )}

        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-slate-800">
            Tipo de pauta
          </legend>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ['EVENTO', 'Evento', 'Tem data e local: inauguração, mutirão…'],
                [
                  'INFORMATIVO',
                  'Informativo',
                  'Aviso, campanha, mudança de horário…',
                ],
              ] as const
            ).map(([valor, rotulo, desc]) => (
              <label
                key={valor}
                className={`cursor-pointer rounded-lg border p-3 ring-inset has-focus-visible:ring-2 has-focus-visible:ring-teal-600 ${
                  v.tipo === valor
                    ? 'border-teal-600 bg-teal-50 ring-1 ring-teal-600'
                    : 'border-slate-300 hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="tipo"
                  value={valor}
                  checked={v.tipo === valor}
                  onChange={() => mudar('tipo', valor)}
                  className="sr-only"
                />
                <span className="block font-medium text-slate-900">
                  {rotulo}
                </span>
                <span className="block text-xs text-slate-600">{desc}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <Campo
          id="titulo"
          rotulo="Título"
          erro={erro('titulo')}
          dica="Uma frase que resuma a notícia."
        >
          <input {...ligar('titulo')} maxLength={120} className={classeInput} />
        </Campo>

        <Campo
          id="descricao"
          rotulo="Descrição"
          erro={erro('descricao')}
          dica={`O que vai acontecer, para quem, por que é importante. ${v.descricao.length}/2000`}
        >
          <textarea
            {...ligar('descricao')}
            rows={5}
            maxLength={2000}
            className={classeInput}
          />
        </Campo>

        {evento && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_10rem]">
            <Campo
              id="dataEvento"
              rotulo="Data do evento"
              erro={erro('dataEvento')}
            >
              <input
                {...ligar('dataEvento')}
                type="date"
                min={hojeSaoPaulo()}
                className={classeInput}
              />
            </Campo>
            <Campo
              id="horaEvento"
              rotulo="Horário"
              opcional
              erro={erro('horaEvento')}
            >
              <input
                {...ligar('horaEvento')}
                type="time"
                className={classeInput}
              />
            </Campo>
          </div>
        )}

        {foraDoPrazo && (
          <div className="space-y-3">
            <Aviso tom="alerta" titulo="Menos de 5 dias úteis de antecedência">
              {antecedencia.data &&
                (antecedencia.data.diasUteis === 0
                  ? 'O evento é antes do próximo dia útil. '
                  : `Faltam só ${plural(antecedencia.data.diasUteis, 'dia útil', 'dias úteis')} para o evento; o combinado são ${antecedencia.data.minimo}. `)}
              A pauta não é bloqueada, mas a Secom precisa entender a urgência.
            </Aviso>
            <Campo
              id="justificativaUrgencia"
              rotulo="Por que é urgente?"
              erro={erro('justificativaUrgencia')}
            >
              <textarea
                {...ligar('justificativaUrgencia')}
                rows={3}
                maxLength={500}
                className={classeInput}
              />
            </Campo>
          </div>
        )}

        <Campo
          id="local"
          rotulo={evento ? 'Local' : 'Local ou região'}
          erro={erro('local')}
          dica={evento ? 'Endereço ou ponto de referência.' : undefined}
        >
          <input {...ligar('local')} maxLength={200} className={classeInput} />
        </Campo>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Campo
            id="portaVozNome"
            rotulo="Porta-voz"
            erro={erro('portaVozNome')}
            dica="Quem fala com a imprensa."
          >
            <input
              {...ligar('portaVozNome')}
              autoComplete="name"
              maxLength={120}
              className={classeInput}
            />
          </Campo>
          <Campo
            id="portaVozTelefone"
            rotulo="Telefone do porta-voz"
            erro={erro('portaVozTelefone')}
            dica="Com DDD. Ex.: (31) 98888-7777"
          >
            <input
              {...ligar('portaVozTelefone')}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              className={classeInput}
            />
          </Campo>
        </div>

        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <Link
            to="/pautas"
            className="inline-flex min-h-11 items-center justify-center rounded-lg px-4 font-medium text-slate-700 hover:bg-slate-100"
          >
            Cancelar
          </Link>
          <Botao type="submit" carregando={criar.isPending}>
            Enviar pauta
          </Botao>
        </div>
      </form>
    </div>
  );
}
