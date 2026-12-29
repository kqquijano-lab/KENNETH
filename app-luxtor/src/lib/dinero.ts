import type { Cobro, Metodo, Venta } from './tipos';

/** Se calcula en centavos enteros para que las sumas siempre cuadren. */
export const centavos = (q: number) => Math.round(q * 100);
export const quetzales = (n: number) => {
  const [q, c] = Math.abs(n).toFixed(2).split('.');
  return `${n < 0 ? '-' : ''}Q${q.replace(/\B(?=(\d{3})+$)/g, ',')}.${c}`;
};
/** Lee "1,500.50" o "Q1500". Devuelve null si está vacío o no es un número. */
export function monto(s: string): number | null {
  const t = s.replace(/[Q,\s]/gi, '');
  return /^(\d+\.?\d{0,2}|\.\d{1,2})$/.test(t) ? Number(t) : null;
}
export const suma = (l: number[]) => l.reduce((s, n) => s + centavos(n), 0) / 100;
export const pagado = (v: Pick<Venta, 'pagos'>) => suma(v.pagos.map((p) => p.monto));
export const saldo = (v: Venta) => (v.anulada ? 0 : (centavos(v.total) - centavos(pagado(v))) / 100);

export const METODOS: { id: Metodo; nombre: string }[] = [
  { id: 'efectivo', nombre: 'Efectivo' },
  { id: 'tarjeta', nombre: 'Tarjeta' },
  { id: 'cuotas', nombre: 'Tarjeta en cuotas' },
  { id: 'transferencia', nombre: 'Transferencia o depósito' },
  { id: 'cheque', nombre: 'Cheque' },
];
export const nombreMetodo = (m: Metodo) => METODOS.find((x) => x.id === m)!.nombre;
export const porMetodo = (l: Cobro[]) =>
  METODOS.map((m) => ({ ...m, total: suma(l.filter((c) => c.metodo === m.id).map((c) => c.monto)) })).filter((m) => m.total);

/** Ganancia de lo vendido. Los productos sin costo no se cuentan y se avisa cuántos son. */
export function ganancia(ventas: Venta[]) {
  let c = 0;
  let sinCosto = 0;
  for (const v of ventas) {
    if (v.anulada) continue;
    c -= centavos(v.descuento);
    for (const i of v.items) {
      if (i.productoId && (i.costo ?? null) === null) sinCosto += i.cantidad;
      else c += i.cantidad * (centavos(i.precio) - centavos(i.costo ?? 0));
    }
  }
  return { total: c / 100, sinCosto };
}

export const numeroVenta = (n: number) => `V-${String(n).padStart(4, '0')}`;
/** Las sucursales de El Salvador cobran en dólares; las ventas de la app son en quetzales. */
export const vendeEnQuetzales = (s: { id: string }) => s.id !== 'el-salvador';

/** Inicio de un día local, `n` días atrás. */
export function inicioDia(n = 0) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - n);
  return d;
}
export type Periodo = 'hoy' | 'ayer' | 'semana' | 'mes';
export const PERIODOS: { id: Periodo; nombre: string }[] = [
  { id: 'hoy', nombre: 'Hoy' },
  { id: 'ayer', nombre: 'Ayer' },
  { id: 'semana', nombre: '7 días' },
  { id: 'mes', nombre: 'Este mes' },
];
export function rango(p: Periodo) {
  const manana = inicioDia(-1);
  const hoy = inicioDia();
  const mes = inicioDia();
  mes.setDate(1);
  const [a, b] = { hoy: [hoy, manana], ayer: [inicioDia(1), hoy], semana: [inicioDia(6), manana], mes: [mes, manana] }[p];
  return { desde: a.toISOString(), hasta: b.toISOString() };
}
/** Identificador único (UUID v4) hecho en el teléfono. */
export const nuevoId = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === 'x' ? r : (r % 4) + 8).toString(16);
  });
