import type { Movimiento, Perfil, Producto, RepoVentas, Venta } from './tipos';
import { centavos, pagado } from './dinero';

export type BDVentas = {
  productos: (Producto & { tiendaId?: number })[];
  movimientos: (Movimiento & { productoId: string })[];
  ventas: Venta[];
};
type Herramientas = {
  leer: () => Promise<BDVentas>;
  cambiar: <T>(f: (b: BDVentas) => T) => Promise<T>;
  copia: <T>(x: T) => T;
  buscar: <T extends { id: string }>(l: T[], id: string) => T;
  id: () => string;
  quien: (b: BDVentas) => Perfil | null;
  vendedores: (b: BDVentas) => Perfil[];
};

export function semillaVentas(hace: (h: number) => string): BDVentas {
  const p = (id: string, nombre: string, categoria: string, precio: number, costo: number, a: number, e: number): Producto => ({
    id, codigo: id.toUpperCase(), nombre, categoria, precio, costo, foto: null, activo: true, esServicio: false, existencias: { amatitlan: a, escuintla: e },
  });
  const base = { ordenId: null, vendedor: 'Personal de ejemplo', clienteNit: 'CF', clienteTelefono: '', descuento: 0, factura: '', nota: '', entrega: 'Tienda', medio: 'Tienda', anulada: null };
  return {
    productos: [
      p('neb-01', 'Neblineras de ejemplo', 'Neblineras', 1500, 900, 8, 3),
      p('bar-01', 'Barra LED de ejemplo', 'Barras LED', 2200, 1300, 2, 0),
      p('bom-01', 'Bombillas LED de ejemplo', 'Bombillas LED', 450, 200, 25, 14),
    ],
    movimientos: [],
    ventas: [
      { ...base, id: 's2', numero: 2, sucursalId: 'escuintla', clienteNombre: 'Cliente a crédito', clienteTelefono: '55550000', condicion: 'credito', total: 2200, creado: hace(50),
        items: [{ productoId: 'bar-01', nombre: 'Barra LED de ejemplo', cantidad: 1, precio: 2200, costo: 1300 }], pagos: [{ metodo: 'efectivo', banco: '', cuotas: null, monto: 1000, referencia: '', creado: hace(50) }] },
      { ...base, id: 's1', numero: 1, sucursalId: 'amatitlan', clienteNombre: '', condicion: 'contado', total: 900, creado: hace(0),
        items: [{ productoId: 'bom-01', nombre: 'Bombillas LED de ejemplo', cantidad: 2, precio: 450, costo: 200 }], pagos: [{ metodo: 'tarjeta', banco: 'NeoNet', cuotas: null, monto: 900, referencia: '', creado: hace(0) }] },
    ],
  };
}

export function ventasDemo({ leer, cambiar, copia, buscar, id, quien, vendedores }: Herramientas): RepoVentas {
  const ahora = () => new Date().toISOString();
  const mover = (b: BDVentas, productoId: string, sucursalId: string, cantidad: number, motivo: Movimiento['motivo'], nota = '') => {
    const p = buscar(b.productos, productoId);
    if (p.esServicio) return;
    p.existencias[sucursalId] = (p.existencias[sucursalId] ?? 0) + cantidad;
    b.movimientos.unshift({ id: id(), productoId, sucursalId, cantidad, motivo, nota, creado: ahora() });
  };
  return {
    clientesVenta: async () => {
      const unicos = new Map((await leer()).ventas.filter((v) => v.clienteNombre)
        .map((v) => [`${v.clienteNit} ${v.clienteNombre}`, { id: v.id, nombre: v.clienteNombre, nit: v.clienteNit, telefono: v.clienteTelefono, direccion: '' }]));
      return [...unicos.values()];
    },
    productos: async () => copia((await leer()).productos).sort((a, b) => a.nombre.localeCompare(b.nombre)),
    guardarProducto: (d, costo, x) =>
      cambiar((b) => {
        if (d.codigo && b.productos.some((p) => p.codigo === d.codigo && p.id !== x)) throw new Error('Ya hay un producto con ese código.');
        const p = x ? buscar(b.productos, x) : { id: id(), costo: null, foto: null, existencias: {} };
        Object.assign(p, d, costo === undefined ? {} : { costo });
        if (!x) b.productos.push(p as Producto);
        return p.id;
      }),
    importarProductos: (l) =>
      cambiar((b) => {
        for (const { tiendaId, ...d } of l) {
          const p = b.productos.find((y) => y.tiendaId === tiendaId);
          if (p) Object.assign(p, d);
          else b.productos.push({ ...d, tiendaId, id: id(), codigo: '', costo: null, activo: true, esServicio: false, existencias: {} });
        }
      }),
    ajustarExistencia: (p, s, n, nota) => cambiar((b) => mover(b, p, s, n, n > 0 ? 'entrada' : 'salida', nota)),
    movimientos: async (p) => copia((await leer()).movimientos.filter((m) => m.productoId === p).slice(0, 30)),
    ventas: async (f) =>
      copia(
        (await leer()).ventas.filter(
          (v) => (!f.desde || v.creado >= f.desde) && (!f.hasta || v.creado < f.hasta) && (!f.ordenId || v.ordenId === f.ordenId) &&
            (!f.conSaldo || (!v.anulada && centavos(pagado(v)) < centavos(v.total))),
        ),
      ).sort((a, b) => b.numero - a.numero),
    cobros: async (desde, hasta) =>
      (await leer()).ventas.filter((v) => !v.anulada).flatMap((v) =>
        v.pagos.filter((p) => p.creado >= desde && p.creado < hasta).map((p) => ({ ...p, ventaId: v.id, sucursalId: v.sucursalId }))),
    venta: async (x) => copia(buscar((await leer()).ventas, x)),
    registrarVenta: ({ vendedorId, ...v }) =>
      cambiar((b) => {
        if (b.ventas.some((y) => y.id === v.id)) return v.id;
        const creado = ahora();
        const total = (v.items.reduce((s, i) => s + i.cantidad * centavos(i.precio), 0) - centavos(v.descuento)) / 100;
        const items = v.items.map((i) => ({ ...i, costo: i.productoId ? buscar(b.productos, i.productoId).costo : null }));
        items.forEach((i) => i.productoId && mover(b, i.productoId, v.sucursalId, -i.cantidad, 'venta'));
        b.ventas.push({
          ...v, items, total, numero: Math.max(0, ...b.ventas.map((y) => y.numero)) + 1, vendedor: (vendedores(b).find((y) => y.id === vendedorId) ?? quien(b))?.nombre ?? '', factura: '', anulada: null, creado,
          pagos: v.pagos.map((p) => ({ ...p, creado })),
        });
        return v.id;
      }),
    abonarVenta: (x, p) => cambiar((b) => void buscar(b.ventas, x).pagos.push({ ...p, creado: ahora() })),
    anotarFactura: (x, factura) => cambiar((b) => void (buscar(b.ventas, x).factura = factura)),
    anularVenta: (x) =>
      cambiar((b) => {
        const v = buscar(b.ventas, x);
        if (v.anulada) throw new Error('La venta ya está anulada.');
        v.anulada = ahora();
        v.items.forEach((i) => i.productoId && mover(b, i.productoId, v.sucursalId, i.cantidad, 'anulacion'));
      }),
  };
}
