import { useState } from 'react';
import { View } from 'react-native';
import { AL_VENCER, NO_CUBRE, VALIDACION } from '../lib/formularios';
import { repo } from '../lib/repo';
import type { Garantia as TGarantia, OrdenDetalle, Venta } from '../lib/tipos';
import { avisar, enDias, entero, fecha, numeroGarantia, sumarMeses, tiempo, useCarga, type Guardar } from '../lib/util';
import { Boton, Campo, Cargando, Chip, Chips, T, Tarjeta, Vacio } from './base';
import { Firmas, firmado } from './Firmas';
import { C } from './tema';

const TIEMPOS = [1, 3, 6, 12, 24];

export function Garantia({ orden: o, personal, guardar }: { orden: OrdenDetalle; personal: boolean; guardar: Guardar }) {
  const [editando, setEditando] = useState(false);
  const g = o.garantia;
  // La venta trae lo que se instaló y el número de factura.
  const { datos: ventas, error } = useCarga(async () => (personal && !g ? repo.ventas({ ordenId: o.id }) : []), o.id);

  if (!g && !personal) return <Vacio icono="shield-checkmark-outline" titulo="Aún no hay garantía" texto="Aparecerá aquí cuando te entreguemos tu carro." />;
  if (personal && (!g || editando)) {
    if (error) return <T>{error}</T>;
    if (!ventas) return <Cargando />;
    return <Formulario key={g?.id ?? 'nueva'} o={o} ventas={ventas.filter((v) => !v.anulada)} guardar={guardar} onListo={() => setEditando(false)} />;
  }
  return (
    <>
      <Tarjeta>
        <T v="seccion">Garantía {numeroGarantia(g!.numero)}</T>
        <T v="suave">Desde el {fecha(g!.fecha)}</T>
        {g!.productos.map((p, i) => <Cubierto key={i} p={p} desde={g!.fecha} />)}
        {([['No. factura', g!.factura], ['No. sticker', g!.sticker], ['No. marchamo', g!.marchamo], ['Sellos', g!.sellos]]).map(([k, v]) => (v ? <T key={k} v="suave">{k}: {v}</T> : null))}
        {personal && !firmado(o, 'garantia') ? <Boton titulo="Corregir garantía" tipo="linea" icono="create-outline" onPress={() => setEditando(true)} /> : null}
      </Tarjeta>
      <Condiciones />
      <Firmas orden={o} documento="garantia" editable={personal} guardar={guardar} />
    </>
  );
}

function Cubierto({ p, desde }: { p: TGarantia['productos'][number]; desde: string }) {
  const vence = sumarMeses(desde, p.meses);
  const vigente = enDias(0) <= vence;
  return (
    <View style={{ paddingVertical: 4 }}>
      <T v="fuerte">{p.cantidad} × {p.nombre}</T>
      <T v="suave" style={{ color: vigente ? C.verde : C.rojo }}>{tiempo(p.meses)}: {vigente ? 'vigente hasta el' : 'venció el'} {fecha(vence)}</T>
    </View>
  );
}

function Condiciones() {
  const [ver, setVer] = useState(false);
  if (!ver) return <Boton titulo="Leer términos y condiciones" tipo="linea" icono="document-text-outline" onPress={() => setVer(true)} />;
  return (
    <Tarjeta>
      <T v="seccion">La garantía no cubre</T>
      {NO_CUBRE.map((x) => <T key={x} v="suave">• {x}</T>)}
      <T v="seccion">Proceso de validación</T>
      {VALIDACION.map((x) => <T key={x} v="suave">• {x}</T>)}
      <T>{AL_VENCER}</T>
    </Tarjeta>
  );
}

type Linea = { clave: number; cantidad: string; nombre: string; meses: string };
let clave = 0;
const linea = (nombre = '', cantidad = 1, meses = ''): Linea => ({ clave: clave++, nombre, cantidad: String(cantidad), meses });

function Formulario({ o, ventas, guardar, onListo }: { o: OrdenDetalle; ventas: Venta[]; guardar: Guardar; onListo: () => void }) {
  const g = o.garantia;
  const [productos, setProductos] = useState<Linea[]>(() => {
    if (g) return g.productos.map((p) => linea(p.nombre, p.cantidad, String(p.meses)));
    const vendidos = ventas.flatMap((v) => v.items).filter((i) => i.productoId);
    return vendidos.length ? vendidos.map((i) => linea(i.nombre, i.cantidad)) : o.trabajos.map((t) => linea(t.nombre));
  });
  const [d, setD] = useState({
    factura: g?.factura ?? ventas.map((v) => v.factura).filter(Boolean).join(', '), sticker: g?.sticker ?? '', marchamo: g?.marchamo ?? '', sellos: g?.sellos ?? '',
  });
  const [ocupado, setOcupado] = useState(false);
  const pon = (k: keyof typeof d) => (v: string) => setD((x) => ({ ...x, [k]: v }));
  const editar = (l: Linea, x: Partial<Linea>) => setProductos((p) => p.map((y) => (y.clave === l.clave ? { ...y, ...x } : y)));

  const enviar = async () => {
    if (!productos.length) return avisar('Falta el producto', 'Agrega al menos un producto con garantía.');
    for (const p of productos) {
      if (!p.nombre.trim()) return avisar('Falta el producto', 'Escribe el nombre o quita el renglón vacío.');
      if (!entero(p.cantidad)) return avisar('Falta la cantidad', `Escribe cuántas unidades de “${p.nombre.trim()}”.`);
      const m = entero(p.meses);
      if (!m || m > 120) return avisar('Falta el tiempo', `Elige cuánto dura la garantía de “${p.nombre.trim()}”.`);
    }
    setOcupado(true);
    const bien = await guardar(() => repo.guardarGarantia(o.id, {
      factura: d.factura.trim(), sticker: d.sticker.trim(), marchamo: d.marchamo.trim(), sellos: d.sellos.trim(),
      productos: productos.map((p) => ({ nombre: p.nombre.trim(), cantidad: entero(p.cantidad)!, meses: entero(p.meses)! })),
    }, g?.id));
    setOcupado(false);
    if (bien) onListo();
  };

  return (
    <>
      <T v="suave">Quita lo que no lleva garantía y elige el tiempo de cada producto.</T>
      {productos.map((p, i) => (
        <Tarjeta key={p.clave}>
          <Campo etiqueta={`Producto ${i + 1}`} value={p.nombre} onChangeText={(nombre) => editar(p, { nombre })} />
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}><Campo etiqueta="Cantidad" value={p.cantidad} onChangeText={(cantidad) => editar(p, { cantidad })} keyboardType="number-pad" maxLength={4} /></View>
            <View style={{ flex: 1 }}><Campo etiqueta="Tiempo en meses" value={p.meses} onChangeText={(meses) => editar(p, { meses })} keyboardType="number-pad" maxLength={3} /></View>
          </View>
          <Chips>{TIEMPOS.map((m) => <Chip key={m} titulo={tiempo(m)} activo={p.meses === String(m)} onPress={() => editar(p, { meses: String(m) })} />)}</Chips>
          <Boton titulo={`Quitar producto ${i + 1}`} tipo="linea" icono="trash-outline" onPress={() => setProductos((l) => l.filter((x) => x.clave !== p.clave))} />
        </Tarjeta>
      ))}
      <Boton titulo="Agregar producto" tipo="linea" icono="add" onPress={() => setProductos((l) => [...l, linea()])} />
      <Tarjeta>
        <Campo etiqueta="No. factura" value={d.factura} onChangeText={pon('factura')} />
        <Campo etiqueta="No. sticker" value={d.sticker} onChangeText={pon('sticker')} />
        <Campo etiqueta="No. marchamo" value={d.marchamo} onChangeText={pon('marchamo')} />
        <Campo etiqueta="Sellos" value={d.sellos} onChangeText={pon('sellos')} />
      </Tarjeta>
      <Boton titulo={g ? 'Guardar cambios' : 'Crear garantía'} icono="shield-checkmark-outline" onPress={enviar} ocupado={ocupado} />
      {g ? <Boton titulo="Cancelar" tipo="linea" onPress={onListo} /> : null}
    </>
  );
}
