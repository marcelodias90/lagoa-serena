import { Navigate, NavLink, Outlet, useLocation } from 'react-router';
import type { Perfil, UsuarioLogado } from '@lagoa/shared';
import { useSair, useUsuario } from '../api/hooks';
import { SinoAvisos } from './Avisos';
import { Carregando } from './ui';

const ROTULO_PERFIL: Record<Perfil, string> = {
  SECRETARIA: 'Secretaria',
  EDITOR: 'Editor(a) Secom',
  JORNALISTA: 'Jornalista Secom',
};

function linksDoPerfil(perfil: Perfil) {
  const links = [{ para: '/pautas', texto: 'Pautas' }];
  if (perfil === 'SECRETARIA') {
    links.push({ para: '/pautas/nova', texto: 'Nova pauta' });
  }
  if (perfil === 'EDITOR') {
    links.push({ para: '/pautas/nova', texto: 'Registrar pauta' });
    links.push({ para: '/relatorio', texto: 'Relatório' });
  }
  return links;
}

// Exige login. A checagem de verdade é da API (toda rota exige sessão e
// perfil); aqui é só para não mostrar uma tela que daria 401.
export function RotaProtegida({ perfis }: { perfis?: Perfil[] }) {
  const { data: usuario, isPending } = useUsuario();
  const local = useLocation();
  if (isPending) return <Carregando />;
  if (!usuario) {
    return <Navigate to="/login" replace state={{ de: local.pathname }} />;
  }
  if (perfis && !perfis.includes(usuario.perfil)) {
    return <Navigate to="/pautas" replace />;
  }
  return <Outlet />;
}

export function Layout() {
  const { data: usuario } = useUsuario();
  const sair = useSair();
  if (!usuario) return null;

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-2.5">
          <NavLink to="/pautas" className="flex items-center gap-2">
            <img src="/favicon.svg" alt="" className="size-8" />
            <span className="leading-tight">
              <span className="block text-sm font-semibold text-slate-900">
                Pautas Secom
              </span>
              <span className="hidden text-xs text-slate-500 sm:block">
                Prefeitura de Lagoa Serena
              </span>
            </span>
          </NavLink>
          <div className="flex min-w-0 items-center gap-1 sm:gap-3">
            <Identificacao usuario={usuario} />
            <SinoAvisos />
            <button
              onClick={() => sair.mutate()}
              className="min-h-11 rounded-lg px-3 text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              Sair
            </button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-3 pb-2">
          {linksDoPerfil(usuario.perfil).map((l) => (
            <NavLink
              key={l.para}
              to={l.para}
              end
              className={({ isActive }) =>
                `rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap ${
                  isActive
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-600 hover:bg-slate-100'
                }`
              }
            >
              {l.texto}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-5 pb-16">
        <Outlet />
      </main>
    </div>
  );
}

function Identificacao({ usuario }: { usuario: UsuarioLogado }) {
  return (
    <div className="max-w-32 min-w-0 text-right leading-tight sm:max-w-none">
      <p className="truncate text-sm font-medium text-slate-800">
        {usuario.nome}
      </p>
      <p className="truncate text-xs text-slate-500">
        {usuario.secretaria
          ? `Secretaria de ${usuario.secretaria.nome}`
          : ROTULO_PERFIL[usuario.perfil]}
      </p>
    </div>
  );
}
