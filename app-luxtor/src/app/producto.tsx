import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { monto, quetzales, vendeEnQuetzales } from '../lib/dinero';
import { repo } from '../lib/repo';
import { useSesion } from '../lib/sesion';
import type { Producto } from '../lib/tipos';
import { avisar, entero, fechaHora, useAccion, useCarga } from '../lib/util';
import { Boton, Campo, Cargando, Chip, Chips, Pantalla, T, Tarjeta } from '../ui/base';
import { C } from '../ui/tema';

const MOTIVOS = { entrada: 'Entrada', salida: 'Salida', venta: 'Venta', anulacion: 'Venta anulada' };

/** Crear un producto o, con ?id=, editarlo y mover su inventario. */
export default function PantallaProducto() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { datos, error, cargando, recargar } = useCarga(async () => {
    if (!id) return null;
    const [productos, movimientos, sucursales] = await Promise.all([repo.productos(), repo.movimientos(id), repo.sucursales()]);
    const p = productos.find((x) => x.id === id);
    if (!p) throw new Error('No se encontró el producto.');
    return { p, movimientos, sucursales };
  }, id);
  return (
    <Pantalla error={error} cargando={cargando} onRecargar={id ? recargar : undefined}>
      {id && !datos && !error ? <Cargando /> : null}
      {!id || datos ? <Datos p={datos?.p} recargar={recargar} /> : null}
      {datos && !datos.p.esServicio ? <Inventario {...datos} recargar={recargar} /> : null}
    </Pantalla>
  );
}

function Datos({ p, recargar }: { p?: Producto; recargar: () => Promise<void> }) {
  const admin = useSesion().perfil?.rol === 'admin';
  const [f, setF] = useState({ nombre: p?.nombre ?? '', codigo: p?.codigo ?? '', categoria: p?.categoria ?? '', precio: p ? p.precio.toFixed(2) : '', costo: p?.costo?.toFixed(2) ?? '' });
  const [activo, setActivo] = useState(p?.activo ?? true);
  const [esServicio, setEsServicio] = useState(p?.esServicio ?? false);
  const { ocupado, correr } = useAccion();
  const pon = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  const [precio, costo] = [monto(f.precio), monto(f.costo)];

  const guardar = () => {
    if (!f.nombre.trim()) return avisar('Falta el nombre');
    if (precio === null) return avisar('Revisa el precio', 'Escribe solo el número, por ejemplo 1500.');
    if (f.costo.trim() && costo === null) return avisar('Revisa el costo', 'Escribe solo el número, por ejemplo 900.');
    correr(async () => {
      const id = await repo.guardarProducto(
        { nombre: f.nombre.trim(), codigo: f.codigo.trim(), categoria: f.categoria.trim(), precio, activo, esServicio }, admin ? costo : undefined, p?.id,
      );
      if (p) { await recargar(); avisar('Guardado'); }
      else router.replace({ pathname: '/producto', params: { id } });
    });
  };
  return (
    <Tarjeta>
      <T v="seccion">{p ? 'Datos del producto' : 'Producto nuevo'}</T>
      <Chips><Chip titulo="Producto" activo={!esServicio} onPress={() => setEsServicio(false)} /><Chip titulo="Servicio (sin existencias)" activo={esServicio} onPress={() => setEsServicio(true)} /></Chips>
      <Campo etiqueta="Nombre del producto" value={f.nombre} onChangeText={pon('nombre')} />
      <Campo etiqueta="Código" ayuda="El mismo de SES4 o el de barras. Opcional." value={f.codigo} onChangeText={pon('codigo')} autoCapitalize="characters" autoCorrect={false} />
      <Campo etiqueta="Categoría" value={f.categoria} onChangeText={pon('categoria')} />
      <Campo etiqueta="Precio de venta (Q)" value={f.precio} onChangeText={pon('precio')} keyboardType="decimal-pad" />
      {admin ? (
        <Campo etiqueta="Costo (Q)" value={f.costo} onChangeText={pon('costo')} keyboardType="decimal-pad"
          ayuda={precio !== null && costo !== null ? `Ganancia por pieza: ${quetzales(precio - costo)}` : 'Solo lo ven los administradores.'} />
      ) : null}
      {p ? <Chips><Chip titulo="Se vende" activo={activo} onPress={() => setActivo(true)} /><Chip titulo="No se vende" activo={!activo} onPress={() => setActivo(false)} /></Chips> : null}
      <Boton titulo={p ? 'Guardar producto' : 'Crear producto'} onPress={guardar} ocupado={ocupado} />
    </Tarjeta>
  );
}

function Inventario({ p, movimientos, sucursales, recargar }: {
  p: Producto; movimientos: Awaited<ReturnType<typeof repo.movimientos>>; sucursales: { id: string; nombre: string }[]; recargar: () => Promise<void>;
}) {
  const [sucursal, setSucursal] = useState('');
  const [cantidad, setCantidad] = useState('');
  const [nota, setNota] = useState('');
  const { ocupado, correr } = useAccion();
  // Al cambiar de producto no debe quedar escrito un movimiento a medias.
  useEffect(() => { setCantidad(''); setNota(''); }, [p.id]);
  const nombre = (id: string) => sucursales.find((s) => s.id === id)?.nombre ?? id;

  const mover = (signo: 1 | -1) => {
    const n = entero(cantidad);
    if (!sucursal) return avisar('Falta la sucursal', 'Elige dónde están las piezas.');
    if (!n) return avisar('Falta la cantidad', 'Escribe cuántas piezas.');
    correr(async () => {
      await repo.ajustarExistencia(p.id, sucursal, signo * n, nota.trim());
      setCantidad('');
      setNota('');
      await recargar();
    });
  };
  return (
    <>
      <Tarjeta>
        <T v="seccion">Existencias</T>
        {sucursales.filter(vendeEnQuetzales).map((s) => (
          <View key={s.id} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <T>{s.nombre}</T>
            <T v="fuerte" style={(p.existencias[s.id] ?? 1) <= 0 ? { color: C.rojo } : undefined}>{p.existencias[s.id] ?? 'Sin contar'}</T>
          </View>
        ))}
      </Tarjeta>
      <Tarjeta>
        <T v="seccion">Mover inventario</T>
        <Chips>{sucursales.filter(vendeEnQuetzales).map((s) => <Chip key={s.id} titulo={s.nombre} activo={sucursal === s.id} onPress={() => setSucursal(s.id)} />)}</Chips>
        <Campo etiqueta="Cantidad de piezas" value={cantidad} onChangeText={setCantidad} keyboardType="number-pad" maxLength={6} />
        <Campo etiqueta="Motivo (opcional)" placeholder="Compra, pieza dañada, conteo" value={nota} onChangeText={setNota} />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Boton titulo="Entrada" icono="add" onPress={() => mover(1)} ocupado={ocupado} style={{ flex: 1 }} />
          <Boton titulo="Salida" icono="remove" tipo="linea" onPress={() => mover(-1)} ocupado={ocupado} style={{ flex: 1 }} />
        </View>
      </Tarjeta>
      {movimientos.length ? (
        <Tarjeta>
          <T v="seccion">Últimos movimientos</T>
          {movimientos.map((m) => (
            <View key={m.id} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <T>{MOTIVOS[m.motivo]} · {nombre(m.sucursalId)}</T>
                <T v="suave">{[fechaHora(m.creado), m.nota].filter(Boolean).join(' · ')}</T>
              </View>
              <T v="fuerte" style={{ color: m.cantidad > 0 ? C.verde : C.texto }}>{m.cantidad > 0 ? `+${m.cantidad}` : m.cantidad}</T>
            </View>
          ))}
        </Tarjeta>
      ) : null}
    </>
  );
}
