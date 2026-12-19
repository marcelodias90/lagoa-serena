import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { loginSchema } from '@lagoa/shared';
import { useEntrar, useUsuario } from '../api/hooks';
import { separarErros } from '../api/cliente';
import { Botao, Campo, ErrosGerais, classeInput } from '../components/ui';

// Atalhos só em desenvolvimento, para a demonstração.
const USUARIOS_DEMO = [
  ['saude@lagoa.test', 'Assessora de Saúde'],
  ['obras@lagoa.test', 'Assessor de Obras'],
  ['editora@secom.test', 'Editora (Secom)'],
  ['ana@secom.test', 'Jornalista Ana'],
];

export function Login() {
  const { data: usuario } = useUsuario();
  const entrar = useEntrar();
  const navigate = useNavigate();
  const local = useLocation();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erros, setErros] = useState<Record<string, string>>({});

  const destino = (local.state as { de?: string } | null)?.de ?? '/pautas';
  if (usuario) return <Navigate to={destino} replace />;

  function enviar(e: FormEvent) {
    e.preventDefault();
    const r = loginSchema.safeParse({ email, senha });
    if (!r.success) {
      setErros(
        Object.fromEntries(
          r.error.issues.map((i) => [String(i.path[0]), i.message]),
        ),
      );
      return;
    }
    setErros({});
    entrar.mutate(r.data, { onSuccess: () => navigate(destino) });
  }

  const doServidor = entrar.error ? separarErros(entrar.error) : null;

  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <img src="/favicon.svg" alt="" className="mx-auto mb-3 size-12" />
          <h1 className="text-xl font-semibold text-slate-900">Pautas Secom</h1>
          <p className="text-sm text-slate-500">Prefeitura de Lagoa Serena</p>
        </div>

        <form
          onSubmit={enviar}
          noValidate
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <ErrosGerais erros={doServidor?.gerais ?? []} />
          <Campo id="email" rotulo="E-mail" erro={erros.email}>
            <input
              id="email"
              type="email"
              inputMode="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(erros.email)}
              className={classeInput}
            />
          </Campo>
          <Campo id="senha" rotulo="Senha" erro={erros.senha}>
            <input
              id="senha"
              type="password"
              autoComplete="current-password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              aria-invalid={Boolean(erros.senha)}
              className={classeInput}
            />
          </Campo>
          <Botao type="submit" carregando={entrar.isPending} className="w-full">
            Entrar
          </Botao>
        </form>

        {import.meta.env.DEV && (
          <div className="mt-6 rounded-xl border border-dashed border-slate-300 p-4">
            <p className="mb-2 text-xs font-medium text-slate-500 uppercase">
              Demonstração (senha: senha123)
            </p>
            <div className="grid grid-cols-2 gap-2">
              {USUARIOS_DEMO.map(([e, nome]) => (
                <button
                  key={e}
                  type="button"
                  onClick={() => {
                    setEmail(e);
                    setSenha('senha123');
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-2 text-left text-xs hover:bg-slate-50"
                >
                  <span className="block font-medium text-slate-800">
                    {nome}
                  </span>
                  <span className="block truncate text-slate-500">{e}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
