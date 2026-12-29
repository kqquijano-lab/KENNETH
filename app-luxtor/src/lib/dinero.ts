import type { Cobro, FormaPago, Metodo, Venta } from './tipos';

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
/** POS y bancos donde Luxtor recibe dinero. Para agregar otro, basta escribirlo aquí. */
export const BANCOS: Partial<Record<Metodo, string[]>> = {
  tarjeta: ['NeoNet', 'BAC'],
  cuotas: ['NeoNet', 'BAC'],
  transferencia: ['Banco Industrial', 'Banrural', 'BAC'],
};
export const CUOTAS = [3, 6, 10, 12];
export const EFECTIVO: FormaPago = { metodo: 'efectivo', banco: '', cuotas: null };
export const nombrePago = (p: FormaPago) =>
  (p.cuotas ? `Tarjeta en ${p.cuotas} cuotas` : METODOS.find((x) => x.id === p.metodo)!.nombre) + (p.banco ? ` · ${p.banco}` : '');
/** Qué falta elegir en un pago, o null si está completo. */
export const faltaEnPago = (p: FormaPago) =>
  p.metodo === 'cuotas' && !p.cuotas ? 'Elige en cuántas cuotas.'
    : BANCOS[p.metodo] && !p.banco ? (p.metodo === 'transferencia' ? 'Elige a qué banco entró.' : 'Elige en qué POS se cobró.') : null;

export const ENTREGAS = ['Tienda', 'Guatex', 'Cargo', 'Forza Delivery', 'Mensajería'];
export const MEDIOS = ['Tienda', 'WhatsApp', 'Facebook', 'Instagram', 'Teléfono'];

/** Lo recibido, separado por forma de pago, banco y cuotas: así se cuadra contra cada POS. */
export function porForma(l: Cobro[]) {
  const orden = (c: FormaPago) => METODOS.findIndex((m) => m.id === c.metodo) * 100 + (c.cuotas ?? 0);
  const nombres = [...new Set([...l].sort((a, b) => orden(a) - orden(b)).map(nombrePago))];
  return nombres.map((nombre) => ({ nombre, total: suma(l.filter((c) => nombrePago(c) === nombre).map((c) => c.monto)) }));
}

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
/** Del 1 al 15, o del 16 a fin de mes. `n` son quincenas atrás. */
export function quincena(n = 0) {
  const h = new Date();
  // Mitades de mes contadas desde el año 0, para restar sin casos especiales.
  const q = (h.getFullYear() * 12 + h.getMonth()) * 2 + (h.getDate() > 15 ? 1 : 0) - n;
  const inicio = (x: number) => new Date(Math.floor(x / 24), Math.floor(x / 2) % 12, x % 2 ? 16 : 1);
  return { desde: inicio(q).toISOString(), hasta: inicio(q + 1).toISOString(), ultimo: new Date(inicio(q + 1).getTime() - 1).toISOString() };
}
/** Identificador único (UUID v4) hecho en el teléfono. */
export const nuevoId = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === 'x' ? r : (r % 4) + 8).toString(16);
  });
