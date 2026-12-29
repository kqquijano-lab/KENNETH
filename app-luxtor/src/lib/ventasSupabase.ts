import type { SupabaseClient } from '@supabase/supabase-js';
import type { ClienteVenta, Pago, RepoVentas, Venta } from './tipos';

type Fila = Record<string, any>;
type Resp = { error: { message: string } | null };
type Ayudas = { dato: <T>(r: Resp & { data: T }) => NonNullable<T>; ok: (r: Resp) => void };

const VENTA = '*, perfiles(nombre), venta_items(*, venta_item_costos(costo)), venta_pagos(*)';
const PAGINA = 1000;

const aPago = (p: Fila): Pago => ({ metodo: p.metodo, banco: p.banco, cuotas: p.cuotas, monto: Number(p.monto), referencia: p.referencia, creado: p.creado });
const aVenta = (f: Fila): Venta => ({
  id: f.id,
  numero: f.numero,
  sucursalId: f.sucursal_id,
  ordenId: f.orden_id,
  vendedor: f.perfiles?.nombre ?? '',
  clienteNombre: f.cliente_nombre,
  clienteNit: f.cliente_nit,
  clienteTelefono: f.cliente_telefono,
  condicion: f.condicion,
  descuento: Number(f.descuento),
  total: Number(f.total),
  factura: f.factura,
  nota: f.nota,
  entrega: f.entrega,
  medio: f.medio,
  anulada: f.anulada,
  creado: f.creado,
  items: f.venta_items
    .sort((a: Fila, b: Fila) => a.id - b.id)
    .map((i: Fila) => ({
      productoId: i.producto_id,
      nombre: i.nombre,
      cantidad: i.cantidad,
      precio: Number(i.precio),
      esInsumo: i.es_insumo,
      costo: i.venta_item_costos ? Number(i.venta_item_costos.costo) : null,
    })),
  pagos: f.venta_pagos.sort((a: Fila, b: Fila) => a.id - b.id).map(aPago),
});

export function ventasSupabase(sb: SupabaseClient, { dato, ok }: Ayudas): RepoVentas {
  /** El servidor entrega como máximo 1000 filas por consulta. */
  async function todas(pagina: (desde: number, hasta: number) => PromiseLike<Resp & { data: Fila[] | null }>) {
    const filas: Fila[] = [];
    for (;;) {
      const r = dato(await pagina(filas.length, filas.length + PAGINA - 1));
      filas.push(...r);
      if (r.length < PAGINA) return filas;
    }
  }

  return {
    async clientesVenta() {
      const filas = await todas((a, b) => sb.from('clientes').select('id, nombre, nit, telefono, direccion').order('nombre').order('id').range(a, b));
      return filas as ClienteVenta[];
    },
    async productos() {
      const filas = await todas((a, b) =>
        sb.from('productos').select('*, producto_costos(costo), existencias(sucursal_id, cantidad)').order('nombre').order('id').range(a, b),
      );
      return filas.map((f) => ({
        id: f.id,
        codigo: f.codigo ?? '',
        nombre: f.nombre,
        categoria: f.categoria,
        precio: Number(f.precio),
        costo: f.producto_costos ? Number(f.producto_costos.costo) : null,
        foto: f.foto,
        activo: f.activo,
        esServicio: f.es_servicio,
        existencias: Object.fromEntries(f.existencias.map((e: Fila) => [e.sucursal_id, e.cantidad])),
      }));
    },
    async guardarProducto({ esServicio, ...d }, costo, id) {
      const fila = { ...d, es_servicio: esServicio, codigo: d.codigo || null };
      const t = sb.from('productos');
      const { id: producto_id } = dato(await (id ? t.update(fila).eq('id', id) : t.insert(fila)).select('id').single());
      const c = sb.from('producto_costos');
      if (costo === null) ok(await c.delete().eq('producto_id', producto_id));
      else if (costo !== undefined) ok(await c.upsert({ producto_id, costo }));
      return producto_id;
    },
    async importarProductos(l) {
      ok(
        await sb.from('productos').upsert(
          l.map((p) => ({ tienda_id: p.tiendaId, nombre: p.nombre, categoria: p.categoria, precio: p.precio, foto: p.foto })),
          { onConflict: 'tienda_id' },
        ),
      );
    },
    async ajustarExistencia(p_producto, p_sucursal, p_cantidad, p_nota) {
      ok(await sb.rpc('ajustar_existencia', { p_producto, p_sucursal, p_cantidad, p_nota }));
    },
    async movimientos(producto) {
      const r = dato(
        await sb.from('inventario_movimientos').select('*').eq('producto_id', producto).order('id', { ascending: false }).limit(30),
      );
      return r.map((m: Fila) => ({ id: String(m.id), sucursalId: m.sucursal_id, cantidad: m.cantidad, motivo: m.motivo, nota: m.nota, creado: m.creado }));
    },
    async ventas(f) {
      const filas = await todas((a, b) => {
        let q = sb.from('ventas').select(VENTA).order('numero', { ascending: false }).range(a, b);
        if (f.desde) q = q.gte('creado', f.desde);
        if (f.hasta) q = q.lt('creado', f.hasta);
        if (f.ordenId) q = q.eq('orden_id', f.ordenId);
        if (f.conSaldo) q = q.eq('condicion', 'credito').is('anulada', null);
        return q;
      });
      const v = filas.map(aVenta);
      return f.conSaldo ? v.filter((x) => x.pagos.reduce((s, p) => s + Math.round(p.monto * 100), 0) < Math.round(x.total * 100)) : v;
    },
    async cobros(desde, hasta) {
      const filas = await todas((a, b) =>
        sb.from('venta_pagos').select('*, ventas!inner(sucursal_id, anulada)').is('ventas.anulada', null)
          .gte('creado', desde).lt('creado', hasta).order('id').range(a, b),
      );
      return filas.map((p) => ({ ...aPago(p), ventaId: p.venta_id, sucursalId: p.ventas.sucursal_id }));
    },
    async venta(id) {
      return aVenta(dato(await sb.from('ventas').select(VENTA).eq('id', id).single()) as Fila);
    },
    async registrarVenta(v) {
      return dato(
        await sb.rpc('registrar_venta', {
          p: {
            id: v.id, sucursal: v.sucursalId, orden: v.ordenId, cliente: v.clienteNombre, nit: v.clienteNit, telefono: v.clienteTelefono,
            condicion: v.condicion, descuento: v.descuento, nota: v.nota, pagos: v.pagos,
            vendedor: v.vendedorId, entrega: v.entrega, medio: v.medio,
            items: v.items.map((i) => ({ producto: i.productoId, nombre: i.nombre, cantidad: i.cantidad, precio: i.precio, insumo: i.esInsumo })),
          },
        }),
      );
    },
    async abonarVenta(p_venta, p) {
      ok(await sb.rpc('abonar_venta', { p_venta, p_metodo: p.metodo, p_monto: p.monto, p_referencia: p.referencia, p_banco: p.banco, p_cuotas: p.cuotas }));
    },
    async anotarFactura(id, factura) {
      ok(await sb.from('ventas').update({ factura }).eq('id', id));
    },
    async anularVenta(p_venta) {
      ok(await sb.rpc('anular_venta', { p_venta }));
    },
  };
}
