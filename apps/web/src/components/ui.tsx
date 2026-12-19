import type { ButtonHTMLAttributes, ReactNode } from 'react';

// Primitivos visuais. Texto dos inputs em 16px (text-base): abaixo disso o
// iPhone dá zoom ao focar o campo.

export const classeInput =
  'block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 shadow-xs placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none aria-invalid:border-red-500 aria-invalid:ring-red-500/20 disabled:bg-slate-100';

type Variante = 'primario' | 'secundario' | 'perigo' | 'discreto';

const VARIANTES: Record<Variante, string> = {
  primario: 'bg-teal-700 text-white hover:bg-teal-800 shadow-sm',
  secundario:
    'bg-white text-slate-800 border border-slate-300 hover:bg-slate-50 shadow-xs',
  perigo: 'bg-white text-red-700 border border-red-300 hover:bg-red-50',
  discreto: 'text-teal-800 hover:bg-teal-50',
};

export function Botao({
  variante = 'primario',
  carregando = false,
  className = '',
  children,
  disabled,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variante?: Variante;
  carregando?: boolean;
}) {
  return (
    <button
      {...props}
      disabled={disabled || carregando}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 py-2 text-base font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${VARIANTES[variante]} ${className}`}
    >
      {carregando && <Giro />}
      {children}
    </button>
  );
}

export function Campo({
  id,
  rotulo,
  erro,
  dica,
  opcional,
  children,
}: {
  id: string;
  rotulo: string;
  erro?: string;
  dica?: ReactNode;
  opcional?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-slate-800">
        {rotulo}
        {opcional && (
          <span className="font-normal text-slate-500"> (opcional)</span>
        )}
      </label>
      {children}
      {erro ? (
        <p id={`${id}-erro`} className="text-sm text-red-700">
          {erro}
        </p>
      ) : (
        dica && <p className="text-sm text-slate-500">{dica}</p>
      )}
    </div>
  );
}

type Tom = 'erro' | 'alerta' | 'sucesso' | 'info';

const TONS: Record<Tom, string> = {
  erro: 'border-red-200 bg-red-50 text-red-900',
  alerta: 'border-amber-200 bg-amber-50 text-amber-950',
  sucesso: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  info: 'border-sky-200 bg-sky-50 text-sky-950',
};

export function Aviso({
  tom = 'info',
  titulo,
  children,
}: {
  tom?: Tom;
  titulo?: string;
  children?: ReactNode;
}) {
  return (
    <div
      role={tom === 'erro' ? 'alert' : 'status'}
      className={`rounded-lg border px-4 py-3 text-sm ${TONS[tom]}`}
    >
      {titulo && <p className="font-semibold">{titulo}</p>}
      {children && <div className={titulo ? 'mt-1' : ''}>{children}</div>}
    </div>
  );
}

export function ErrosGerais({ erros }: { erros: string[] }) {
  if (erros.length === 0) return null;
  return (
    <Aviso tom="erro">
      {erros.length === 1 ? (
        erros[0]
      ) : (
        <ul className="list-disc pl-4">
          {erros.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
    </Aviso>
  );
}

export function Secao({
  titulo,
  children,
  acao,
}: {
  titulo?: string;
  children: ReactNode;
  acao?: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
      {(titulo || acao) && (
        <div className="mb-3 flex items-center justify-between gap-2">
          {titulo && (
            <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">
              {titulo}
            </h2>
          )}
          {acao}
        </div>
      )}
      {children}
    </section>
  );
}

export function Giro() {
  return (
    <span
      aria-hidden
      className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent"
    />
  );
}

export function Carregando({ texto = 'Carregando…' }: { texto?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-slate-500">
      <Giro />
      {texto}
    </div>
  );
}

export function Selo({
  children,
  className,
}: {
  children: ReactNode;
  className: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-left text-xs font-medium ring-1 ring-inset ${className}`}
    >
      {children}
    </span>
  );
}
