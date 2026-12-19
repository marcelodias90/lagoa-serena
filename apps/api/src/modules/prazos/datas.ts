export type DataISO = string; // 'YYYY-MM-DD'
export type Feriados = ReadonlySet<DataISO>;

const MS_DIA = 86_400_000;

function paraUtc(d: DataISO): Date {
  const [ano, mes, dia] = d.split('-').map(Number);
  return new Date(Date.UTC(ano, mes - 1, dia));
}

export function somarDias(d: DataISO, n: number): DataISO {
  return new Date(paraUtc(d).getTime() + n * MS_DIA).toISOString().slice(0, 10);
}

// Converte um instante para a data civil em São Paulo.
export function dataSaoPaulo(instante: Date): DataISO {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
  }).format(instante);
}

// Converte uma coluna @db.Date lida pelo Prisma (meia-noite UTC) em 'YYYY-MM-DD'.
// NÃO usar dataSaoPaulo aqui: meia-noite UTC é 21h do dia anterior em SP,
// e todo feriado cairia um dia antes.
export function dataDoBanco(d: Date): DataISO {
  return d.toISOString().slice(0, 10);
}

export function ehDiaUtil(d: DataISO, feriados: Feriados): boolean {
  const diaSemana = paraUtc(d).getUTCDay(); // 0 = domingo, 6 = sábado
  return diaSemana !== 0 && diaSemana !== 6 && !feriados.has(d);
}

// Se a data já é dia útil, devolve ela mesma.
export function proximoDiaUtil(d: DataISO, feriados: Feriados): DataISO {
  let atual = d;
  while (!ehDiaUtil(atual, feriados)) atual = somarDias(atual, 1);
  return atual;
}

export function adicionarDiasUteis(
  d: DataISO,
  n: number,
  feriados: Feriados,
): DataISO {
  if (n < 0) throw new Error('n deve ser >= 0');
  let atual = d;
  let restantes = n;
  while (restantes > 0) {
    atual = somarDias(atual, 1);
    if (ehDiaUtil(atual, feriados)) restantes--;
  }
  return atual;
}

// Dias úteis em (depoisDe, ate]: exclui o dia inicial, inclui o final.
export function contarDiasUteis(
  depoisDe: DataISO,
  ate: DataISO,
  feriados: Feriados,
): number {
  let total = 0;
  for (let dia = somarDias(depoisDe, 1); dia <= ate; dia = somarDias(dia, 1)) {
    if (ehDiaUtil(dia, feriados)) total++;
  }
  return total;
}

// Igual a contarDiasUteis, mas o relógio só começa no próximo dia útil.
export function diasUteisDecorridos(
  inicio: DataISO,
  fim: DataISO,
  feriados: Feriados,
): number {
  return contarDiasUteis(proximoDiaUtil(inicio, feriados), fim, feriados);
}
