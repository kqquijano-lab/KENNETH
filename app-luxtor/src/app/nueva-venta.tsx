import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { centavos, EFECTIVO, ENTREGAS, faltaEnPago, MEDIOS, monto, nuevoId, quetzales, vendeEnQuetzales } from '../lib/dinero';
import { repo } from '../lib/repo';
import { useSesion } from '../lib/sesion';
import type { Condicion, FormaPago, Producto } from '../lib/tipos';
import { avisar, normalizar, useAccion, useCarga } from '../lib/util';
import { Boton, Campo, Cargando, Chip, Chips, Pantalla, T, Tarjeta } from '../ui/base';
import { ElegirPago } from '../ui/ElegirPago';
import { C } from '../ui/tema';

type Linea = { clave: string; productoId: string | null; nombre: string; cantidad: number; precio: string; esInsumo?: boolean };
type PagoEscrito = FormaPago & { monto: string; referencia: string };

/** Vender. Con ?orden= cobra una orden de trabajo y trae sus datos. */
export default function NuevaVenta() {
  const { orden } = useLocalSearchParams<{ orden?: string }>();
  const yo = useSesion().perfil?.id ?? '';
  const { datos, error, recargar } = useCarga(async () => {
    const [productos, sucursales, equipo, clientes, o, insumos, cobros] = await Promise.all([repo.productos(), repo.sucursales(), repo.equipo(), repo.clientesVenta(), orden ? repo.orden(orden) : null,
      orden ? repo.insumos({ ordenId: orden }) : [], orden ? repo.ventas({ ordenId: orden }) : []]);
    return { productos: productos.filter((p) => p.activo), sucursales: sucursales.filter(vendeEnQuetzales), equipo, clientes, o,
      // Si la orden ya se cobró, los insumos no se vuelven a poner solos.
      insumos: cobros.some((v) => !v.anulada) ? [] : insumos };
  }, orden);
  // Un solo id por pantalla: si falla el internet y se reintenta, no se cobra dos veces.
  const id = useRef(nuevoId()).current;
  const [lineas, setLineas] = useState<Linea[]>([]);
  const [q, setQ] = useState('');
  const [sucursal, setSucursal] = useState('');
  const [cliente, setCliente] = useState({ nombre: '', nit: '', telefono: '' });
  const [descuento, setDescuento] = useState('');
  const [condicion, setCondicion] = useState<Condicion>('contado');
  const [pagos, setPagos] = useState<PagoEscrito[]>([{ ...EFECTIVO, monto: '', referencia: '' }]);
  const [vendedor, setVendedor] = useState('');
  const [entrega, setEntrega] = useState(ENTREGAS[0]);
  const [medio, setMedio] = useState(MEDIOS[0]);
  const [nota, setNota] = useState('');
  const [masDatos, setMasDatos] = useState(false);
  const [recibido, setRecibido] = useState('');
  const { ocupado, correr } = useAccion();

  const cargada = useRef(false);
  useEffect(() => {
    if (!datos || cargada.current) return;
    cargada.current = true;
    const { o, sucursales, insumos } = datos;
    if (!o) return;
    if (sucursales.some((s) => s.id === o.sucursalId)) setSucursal(o.sucursalId!);
    setCliente({ nombre: o.vehiculo.clienteNombre, nit: o.vehiculo.clienteNit, telefono: o.vehiculo.clienteTelefono });
    setLineas([
      ...o.trabajos.map((t) => ({ clave: nuevoId(), productoId: null, nombre: t.nombre, cantidad: 1, precio: '' })),
      ...insumos.map((i) => ({ clave: nuevoId(), productoId: null, nombre: i.nombre, cantidad: i.cantidad, precio: i.costo.toFixed(2), esInsumo: true })),
    ]);
  }, [datos]);

  const encontrados = q.trim() ? datos?.productos.filter((p) => normalizar(`${p.codigo} ${p.nombre}`).includes(normalizar(q))).slice(0, 8) : [];
  // Se busca por nombre o NIT, y se deja de sugerir cuando ya está elegido.
  const buscado = normalizar(cliente.nombre || cliente.nit);
  const conocidos = buscado.length < 2 ? [] : (datos?.clientes ?? [])
    .filter((c) => normalizar(`${c.nombre} ${c.nit}`).includes(buscado) && !(c.nombre === cliente.nombre && c.nit === (cliente.nit || 'CF'))).slice(0, 5);
  const agregar = (p: Producto) => {
    setLineas((l) => l.some((x) => x.productoId === p.id)
      ? l.map((x) => (x.productoId === p.id ? { ...x, cantidad: x.cantidad + 1 } : x))
      : [...l, { clave: nuevoId(), productoId: p.id, nombre: p.nombre, cantidad: 1, precio: p.precio.toFixed(2) }]);
    setQ('');
  };
  const editar = (clave: string, d: Partial<Linea>) => setLineas((l) => l.map((x) => (x.clave === clave ? { ...x, ...d } : x)));

  // Todo en centavos.
  const subtotal = lineas.reduce((s, l) => s + l.cantidad * centavos(monto(l.precio) ?? 0), 0);
  const total = subtotal - centavos(monto(descuento) ?? 0);
  // Con un solo pago al contado, el monto es el total: no hay que escribirlo.
  const unico = condicion === 'contado' && pagos.length === 1;
  const pagadoC = unico ? total : pagos.reduce((s, p) => s + centavos(monto(p.monto) ?? 0), 0);
  const resta = total - pagadoC;
  const cambio = unico && pagos[0].metodo === 'efectivo' && monto(recibido) !== null ? centavos(monto(recibido)!) - total : null;

  const ponPago = (i: number, d: Partial<PagoEscrito>) => setPagos((l) => l.map((p, j) => (j === i ? { ...p, ...d } : p)));
  const dividir = () => setPagos((l) => [
    ...(l.length === 1 && !l[0].monto ? [{ ...l[0], monto: '' }] : l),
    { ...EFECTIVO, metodo: l[0].metodo === 'efectivo' ? 'tarjeta' : 'efectivo', monto: '', referencia: '' },
  ]);

  const vender = () => {
    if (!lineas.length) return avisar('La venta está vacía', 'Agrega al menos un producto o servicio.');
    const mala = lineas.find((l) => !l.nombre.trim() || monto(l.precio) === null);
    if (mala) return avisar('Falta un precio', mala.nombre.trim() ? `Escribe el precio de “${mala.nombre.trim()}”.` : 'Escribe el nombre del servicio.');
    if (!sucursal) return avisar('Falta la sucursal', 'Elige dónde se hace la venta.');
    if (descuento.trim() && monto(descuento) === null) return avisar('Revisa el descuento', 'Escribe solo el número.');
    if (total < 0) return avisar('Revisa el descuento', 'Es mayor que la venta.');
    if (!unico && pagos.some((p) => p.monto.trim() && monto(p.monto) === null)) return avisar('Revisa los pagos', 'Escribe solo números.');
    if (resta < 0) return avisar('Revisa los pagos', `Suman ${quetzales(-resta / 100)} de más.`);
    if (condicion === 'contado' && resta > 0) return avisar('Falta por cobrar', `Faltan ${quetzales(resta / 100)}. Si pagará después, elige “Crédito”.`);
    if (condicion === 'credito' && !cliente.nombre.trim()) return avisar('Falta el cliente', 'Para vender al crédito escribe quién debe.');
    const incompleto = pagos.find((p) => (unico || monto(p.monto)) && faltaEnPago(p));
    if (incompleto) return avisar('Falta un dato del pago', faltaEnPago(incompleto)!);
    if (cambio !== null && cambio < 0) return avisar('Falta efectivo', `Faltan ${quetzales(-cambio / 100)}.`);
    correr(async () => {
      await repo.registrarVenta({
        id, sucursalId: sucursal, ordenId: orden ?? null, condicion, nota: nota.trim(), entrega, medio, vendedorId: vendedor || yo, descuento: monto(descuento) ?? 0,
        clienteNombre: cliente.nombre.trim(), clienteNit: cliente.nit.trim().toUpperCase() || 'CF', clienteTelefono: cliente.telefono.trim(),
        items: lineas.map((l) => ({ productoId: l.productoId, nombre: l.nombre.trim(), cantidad: l.cantidad, precio: monto(l.precio)!, esInsumo: l.esInsumo })),
        pagos: pagos
          .map((p) => ({ metodo: p.metodo, banco: p.banco, cuotas: p.cuotas, monto: unico ? total / 100 : (monto(p.monto) ?? 0), referencia: p.referencia.trim() }))
          .filter((p) => p.monto > 0),
      });
      router.replace(`/venta/${id}`);
    });
  };

  return (
    <Pantalla error={error} onRecargar={recargar}>
      {!datos && !error ? <Cargando /> : null}
      {datos ? (
        <>
          <Campo etiqueta="Buscar producto" placeholder="Nombre o código" value={q} onChangeText={setQ} autoCorrect={false} />
          {encontrados?.map((p) => {
            const hay = sucursal && !p.esServicio ? p.existencias[sucursal] : undefined;
            return (
              <Tarjeta key={p.id} etiqueta={`Agregar ${p.nombre}`} style={{ flexDirection: 'row', alignItems: 'center', padding: 12 }} onPress={() => agregar(p)}>
                <Ionicons name="add-circle" size={26} color={C.acentoClaro} />
                <View style={{ flex: 1 }}>
                  <T>{p.nombre}</T>
                  {hay !== undefined ? <T v="suave">Hay {hay} en esta sucursal</T> : null}
                </View>
                <T v="fuerte">{quetzales(p.precio)}</T>
              </Tarjeta>
            );
          })}
          {q.trim() && !encontrados?.length ? <T v="suave">Ningún producto coincide.</T> : null}

          <T v="seccion">Lo que lleva</T>
          {lineas.map((l) => {
            const p = datos.productos.find((x) => x.id === l.productoId);
            const hay = p && sucursal && !p.esServicio ? p.existencias[sucursal] : undefined;
            return (
              <Tarjeta key={l.clave}>
                {l.productoId ? <T v="fuerte">{l.nombre}</T> : <Campo etiqueta={l.esInsumo ? 'Insumo' : 'Servicio'} placeholder={l.esInsumo ? 'Cinta, cable' : 'Instalación'} value={l.nombre} onChangeText={(nombre) => editar(l.clave, { nombre })} />}
                <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12 }}>
                  <View style={{ flex: 1 }}><Campo etiqueta="Precio por unidad (Q)" value={l.precio} onChangeText={(precio) => editar(l.clave, { precio })} keyboardType="decimal-pad" /></View>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Redondo icono={l.cantidad > 1 ? 'remove' : 'trash-outline'} etiqueta={l.cantidad > 1 ? `Quitar uno de ${l.nombre}` : `Quitar ${l.nombre}`}
                      onPress={() => (l.cantidad > 1 ? editar(l.clave, { cantidad: l.cantidad - 1 }) : setLineas((x) => x.filter((y) => y !== l)))} />
                    <T v="fuerte" style={{ minWidth: 34, textAlign: 'center' }}>{l.cantidad}</T>
                    <Redondo icono="add" etiqueta={`Agregar otro ${l.nombre}`} onPress={() => editar(l.clave, { cantidad: l.cantidad + 1 })} />
                  </View>
                </View>
                {p && !p.esServicio ? (
                  <Chips>
                    <Chip titulo="1 unidad" activo={l.cantidad === 1} onPress={() => editar(l.clave, { cantidad: 1 })} />
                    <Chip titulo="1 par" activo={l.cantidad === 2} onPress={() => editar(l.clave, { cantidad: 2 })} />
                    <T v="fuerte" style={{ alignSelf: 'center' }}>{quetzales((l.cantidad * centavos(monto(l.precio) ?? 0)) / 100)}</T>
                  </Chips>
                ) : null}
                {hay !== undefined && hay < l.cantidad ? <T v="suave" style={{ color: C.ambar }}>El sistema solo tiene {hay} en esta sucursal. Puedes vender, y revisa el conteo después.</T> : null}
              </Tarjeta>
            );
          })}
          <Boton titulo="Agregar servicio o mano de obra" tipo="linea" icono="construct-outline"
            onPress={() => setLineas((l) => [...l, { clave: nuevoId(), productoId: null, nombre: '', cantidad: 1, precio: '' }])} />
          {orden ? (
            <>
              <Boton titulo="Agregar insumo" tipo="linea" icono="add"
                onPress={() => setLineas((l) => [...l, { clave: nuevoId(), productoId: null, nombre: '', cantidad: 1, precio: '', esInsumo: true }])} />
              <T v="suave">El técnico gana sobre los servicios. Los insumos y el descuento no cambian lo que le toca.</T>
            </>
          ) : null}

          <T v="seccion">Sucursal</T>
          <Chips>{datos.sucursales.map((s) => <Chip key={s.id} titulo={s.nombre} activo={sucursal === s.id} onPress={() => setSucursal(s.id)} />)}</Chips>

          <Tarjeta>
            <T v="seccion">Cliente</T>
            <Campo etiqueta="Nombre" placeholder="Consumidor final" value={cliente.nombre} onChangeText={(nombre) => setCliente((c) => ({ ...c, nombre }))} />
            {conocidos.map((c) => (
              <Boton key={c.id} titulo={`${c.nombre} · ${c.nit}`} tipo="linea" icono="person-outline" onPress={() => setCliente({ nombre: c.nombre, nit: c.nit, telefono: c.telefono })} />
            ))}
            <Campo etiqueta="NIT" placeholder="CF" value={cliente.nit} onChangeText={(nit) => setCliente((c) => ({ ...c, nit }))} autoCapitalize="characters" autoCorrect={false} />
            <Campo etiqueta="Teléfono" value={cliente.telefono} onChangeText={(telefono) => setCliente((c) => ({ ...c, telefono }))} keyboardType="phone-pad" />
          </Tarjeta>

          <Tarjeta>
            <T v="seccion">¿Quién vendió?</T>
            <Chips>{datos.equipo.map((e) => <Chip key={e.id} titulo={e.nombre || e.email} activo={(vendedor || yo) === e.id} onPress={() => setVendedor(e.id)} />)}</Chips>
            {masDatos ? (
              <>
                <T v="suave">Entrega</T>
                <Chips>{ENTREGAS.map((x) => <Chip key={x} titulo={x} activo={entrega === x} onPress={() => setEntrega(x)} />)}</Chips>
                <T v="suave">El cliente lo pidió por</T>
                <Chips>{MEDIOS.map((x) => <Chip key={x} titulo={x} activo={medio === x} onPress={() => setMedio(x)} />)}</Chips>
                <Campo etiqueta="Nota" placeholder="Opcional" value={nota} onChangeText={setNota} />
              </>
            ) : <Boton titulo="Envío, redes o nota" tipo="linea" icono="add" onPress={() => setMasDatos(true)} />}
          </Tarjeta>

          <Tarjeta>
            <T v="seccion">Cobro</T>
            <Campo etiqueta="Descuento (Q)" placeholder="0" value={descuento} onChangeText={setDescuento} keyboardType="decimal-pad" />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <T v="seccion">Total</T>
              <T v="titulo" style={{ color: C.ambar }}>{quetzales(total / 100)}</T>
            </View>
            <Chips>
              <Chip titulo="Contado" activo={condicion === 'contado'} onPress={() => setCondicion('contado')} />
              <Chip titulo="Crédito" activo={condicion === 'credito'} onPress={() => setCondicion('credito')} />
            </Chips>
            {condicion === 'credito' ? <T v="suave">Escribe el anticipo, o déjalo vacío si no deja nada.</T> : null}
            {pagos.map((p, i) => (
              <View key={i} style={{ gap: 10, paddingTop: 8 }}>
                <ElegirPago valor={p} onCambio={(f) => ponPago(i, { metodo: f.metodo, banco: f.banco, cuotas: f.cuotas })} />
                {unico ? null : <Campo etiqueta={pagos.length > 1 ? `Monto del pago ${i + 1} (Q)` : 'Anticipo (Q)'} value={p.monto} onChangeText={(m) => ponPago(i, { monto: m })} keyboardType="decimal-pad" />}
                {p.metodo !== 'efectivo' ? <Campo etiqueta={pagos.length > 1 ? `Referencia del pago ${i + 1}` : 'Referencia'} placeholder="No. de boleta o autorización" ayuda="Nunca escribas el número de la tarjeta." value={p.referencia} onChangeText={(referencia) => ponPago(i, { referencia })} /> : null}
                {pagos.length > 1 ? <Boton titulo={`Quitar pago ${i + 1}`} tipo="linea" onPress={() => setPagos((l) => l.filter((_, j) => j !== i))} /> : null}
              </View>
            ))}
            {unico && pagos[0].metodo === 'efectivo' ? <Campo etiqueta="Con cuánto paga (Q)" placeholder="Opcional" value={recibido} onChangeText={setRecibido} keyboardType="decimal-pad" /> : null}
            {cambio !== null && cambio >= 0 ? <T v="seccion">Cambio: {quetzales(cambio / 100)}</T> : null}
            {!unico && resta > 0 ? <T v="fuerte">{condicion === 'credito' ? 'Queda debiendo' : 'Falta por cobrar'}: {quetzales(resta / 100)}</T> : null}
            {pagos.length < 4 ? <Boton titulo="Dividir en otro método" tipo="linea" icono="git-branch-outline" onPress={dividir} /> : null}
          </Tarjeta>
          <Boton titulo="Registrar venta" icono="checkmark" onPress={vender} ocupado={ocupado} />
        </>
      ) : null}
    </Pantalla>
  );
}

function Redondo({ icono, etiqueta, onPress }: { icono: 'add' | 'remove' | 'trash-outline'; etiqueta: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={etiqueta} onPress={onPress}
      style={({ pressed }) => ({ width: 46, height: 46, borderRadius: 23, borderWidth: 1, borderColor: C.borde, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
      <Ionicons name={icono} size={20} color={C.texto} />
    </Pressable>
  );
}
