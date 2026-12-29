import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { ESTADOS, ESTADOS_ITEM, MODULOS } from '../../lib/catalogo';
import { repo } from '../../lib/repo';
import { esOficina, esPersonal, useSesion } from '../../lib/sesion';
import type { Estado, ItemChecklist, OrdenDetalle } from '../../lib/tipos';
import { numeroVenta, quetzales } from '../../lib/dinero';
import { mensajeAvance, mensajeCalificar } from '../../lib/mensajes';
import { fecha, km, numeroOrden, confirmar, useCarga, useCola, whatsapp, type Guardar } from '../../lib/util';
import { Archivos } from '../../ui/Archivos';
import { Boton, Campo, Cargando, Chip, Chips, nombreCarro, Pantalla, Placa, T, Tarjeta } from '../../ui/base';
import { Firmas, firmado } from '../../ui/Firmas';
import { Garantia } from '../../ui/Garantia';
import { Insumos } from '../../ui/Insumos';
import { MapaGolpes } from '../../ui/MapaGolpes';
import { ProximaRevision } from '../../ui/ProximaRevision';
import { Calificar, QuienTrabaja, Recepcion } from '../../ui/Recepcion';
import { RutaCompleta } from '../../ui/Ruta';
import { C, colorEstado } from '../../ui/tema';

type Seccion = 'resumen' | 'checklist' | 'garantia' | (typeof MODULOS)[number]['id'];

export default function PantallaOrden() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const personal = esPersonal(useSesion().perfil);
  const { datos: o, error, cargando, recargar } = useCarga(() => repo.orden(id), id);
  const [seccion, setSeccion] = useState<Seccion>('resumen');
  const { ocupado, guardar } = useCola(recargar);

  const pestanas: { id: Seccion; nombre: string }[] = [
    { id: 'resumen', nombre: 'Resumen' },
    { id: 'checklist', nombre: 'Checklist' },
    { id: 'garantia', nombre: 'Garantía' },
    ...MODULOS.map((m) => {
      const n = o?.archivos.filter((a) => a.modulo === m.id).length;
      return { id: m.id, nombre: n ? `${m.nombre} ${n}` : m.nombre };
    }),
  ];
  const modulo = MODULOS.find((m) => m.id === seccion);

  return (
    <Pantalla error={error} cargando={cargando} onRecargar={recargar}>
      <Stack.Screen options={{ title: o ? numeroOrden(o.numero) : 'Orden de trabajo' }} />
      {!o && !error ? <Cargando /> : null}
      {o ? (
        <>
          <View style={{ gap: 6 }}>
            <T v="titulo">{o.titulo}</T>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <Placa>{o.vehiculo.placa}</Placa>
              <T v="suave">{nombreCarro(o.vehiculo)}</T>
            </View>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20, flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>
            {pestanas.map((p) => <Chip key={p.id} titulo={p.nombre} activo={seccion === p.id} onPress={() => setSeccion(p.id)} />)}
          </ScrollView>
          {seccion === 'resumen' ? <Resumen o={o} personal={personal} ocupado={ocupado} guardar={guardar} /> : null}
          {seccion === 'checklist' ? <Checklist o={o} personal={personal} guardar={guardar} /> : null}
          {seccion === 'garantia' ? <Garantia orden={o} personal={personal} guardar={guardar} /> : null}
          {modulo ? <Archivos key={modulo.id} orden={o} modulo={modulo} editable={personal} recargar={recargar} /> : null}
        </>
      ) : null}
    </Pantalla>
  );
}

function Resumen({ o, personal, ocupado, guardar }: { o: OrdenDetalle; personal: boolean; ocupado: boolean; guardar: Guardar }) {
  const oficina = esOficina(useSesion().perfil);
  const [nuevo, setNuevo] = useState('');
  const hechos = o.trabajos.filter((t) => t.hecho).length;
  const cambiar = (e: Estado) => e !== o.estado && guardar(() => repo.cambiarEstado(o.id, e));

  return (
    <>
      <Tarjeta>
        <RutaCompleta estado={o.estado} eventos={o.eventos} />
        {o.kilometraje !== null ? <T v="suave">Kilometraje al ingresar: {km(o.kilometraje)}</T> : null}
        {o.entregaEstimada && o.estado !== 'entregado' ? <T>Entrega estimada: {fecha(o.entregaEstimada)}</T> : null}
      </Tarjeta>

      {personal ? (
        <Tarjeta>
          <T v="seccion">Cambiar etapa</T>
          <Chips>
            {ESTADOS.map((e) => <Chip key={e.id} titulo={e.nombre} color={colorEstado[e.id]} activo={o.estado === e.id} onPress={() => cambiar(e.id)} />)}
          </Chips>
          {o.vehiculo.clienteTelefono ? (
            <Boton titulo="Enviar avance por WhatsApp" tipo="linea" icono="logo-whatsapp" onPress={() => whatsapp(o.vehiculo.clienteTelefono, mensajeAvance(o))} />
          ) : <T v="suave">Agrega el teléfono del cliente en los datos del vehículo para enviarle avances por WhatsApp.</T>}
        </Tarjeta>
      ) : null}

      <Tarjeta>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <T v="seccion">Modificaciones</T>
          <T v="suave">{hechos} de {o.trabajos.length} listas</T>
        </View>
        {o.trabajos.map((t) => (
          <Pressable
            key={t.id}
            disabled={!personal || ocupado}
            onPress={() => guardar(() => repo.marcarTrabajo(t.id, !t.hecho))}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: t.hecho, disabled: !personal }}
            accessibilityLabel={t.nombre}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}
          >
            <Ionicons name={t.hecho ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={t.hecho ? C.verde : C.suave} />
            <T style={{ flex: 1 }}>{t.nombre}</T>
          </Pressable>
        ))}
        {personal ? (
          <>
            <Campo etiqueta="Agregar modificación" value={nuevo} onChangeText={setNuevo} />
            <Boton titulo="Agregar" tipo="linea" desactivado={!nuevo.trim()} ocupado={ocupado}
              onPress={async () => { if (await guardar(() => repo.agregarTrabajo(o.id, nuevo.trim()))) setNuevo(''); }} />
          </>
        ) : null}
        {o.descripcion ? <T v="suave">{o.descripcion}</T> : null}
      </Tarjeta>
      {oficina ? <QuienTrabaja orden={o} guardar={guardar} /> : null}
      {personal ? <Insumos orden={o} guardar={guardar} /> : null}
      <ProximaRevision orden={o} editable={personal} ocupado={ocupado} guardar={guardar} />
      {oficina ? <Boton titulo="Cobrar esta orden" icono="cash-outline" onPress={() => router.push({ pathname: '/nueva-venta', params: { orden: o.id } })} /> : null}
      {oficina ? <VentasDeOrden id={o.id} /> : null}
      <Calificar orden={o} guardar={guardar} />
      {personal && ['listo', 'entregado'].includes(o.estado) && o.calificacionOrigen !== 'cliente' && o.vehiculo.clienteTelefono ? (
        <Boton titulo="Pedir calificación por WhatsApp" tipo="linea" icono="star-outline" onPress={() => whatsapp(o.vehiculo.clienteTelefono, mensajeCalificar(o))} />
      ) : null}
      <Firmas orden={o} documento="orden" editable={personal} guardar={guardar} />
      <Boton titulo="Ver datos del vehículo" tipo="linea" icono="car-sport-outline" onPress={() => router.push(`/vehiculo/${o.vehiculoId}`)} />
    </>
  );
}

/** Avisa si la orden ya se cobró, para no cobrarla dos veces. */
function VentasDeOrden({ id }: { id: string }) {
  const { datos } = useCarga(() => repo.ventas({ ordenId: id }), id);
  return datos?.filter((v) => !v.anulada).map((v) => (
    <Boton key={v.id} titulo={`Ya cobrada: ${numeroVenta(v.numero)}, ${quetzales(v.total)}`} tipo="linea" icono="receipt-outline" onPress={() => router.push(`/venta/${v.id}`)} />
  ));
}

const ICONO = { pendiente: 'ellipse-outline', ok: 'checkmark-circle', detalle: 'alert-circle', na: 'remove-circle-outline' } as const;
const COLOR = { pendiente: C.suave, ok: C.verde, detalle: C.ambar, na: C.suave };

function Checklist({ o, personal, guardar }: { o: OrdenDetalle; personal: boolean; guardar: Guardar }) {
  const categorias = [...new Set(o.checklist.map((c) => c.categoria))];
  const revisados = o.checklist.filter((c) => c.estado !== 'pendiente').length;
  const faltan = o.checklist.length - revisados;
  const [sucio, setSucio] = useState(false);
  // Lo que el cliente ya firmó no se cambia.
  const editable = personal && !firmado(o, 'checklist');
  const completar = async () => {
    if (await confirmar('Marcar el resto', `Se pondrá “Buen estado” en los ${faltan} puntos que faltan. Hazlo solo si ya los revisaste.`, 'Marcar')) guardar(() => repo.completarChecklist(o.id));
  };
  return (
    <>
      <Recepcion orden={o} editable={editable} guardar={guardar} onSucio={setSucio} />
      <MapaGolpes orden={o} editable={editable} guardar={guardar} />
      <T v="suave">Cómo recibimos tu carro. {revisados} de {o.checklist.length} puntos revisados.</T>
      {categorias.map((cat) => (
        <Tarjeta key={cat}>
          <T v="seccion">{cat}</T>
          {o.checklist.filter((c) => c.categoria === cat).map((c) => <Item key={c.id} c={c} personal={editable} guardar={guardar} />)}
        </Tarjeta>
      ))}
      {editable && faltan ? <Boton titulo={`Lo demás está en buen estado (${faltan})`} tipo="linea" icono="checkmark-done" onPress={completar} /> : null}
      <Firmas orden={o} documento="checklist" editable={personal} guardar={guardar}
        pendiente={sucio ? 'Guarda los datos de recepción antes de firmar.' : faltan && editable ? `Faltan ${faltan} puntos por revisar.` : undefined} />
    </>
  );
}

function Item({ c, personal, guardar }: { c: ItemChecklist; personal: boolean; guardar: Guardar }) {
  const [nota, setNota] = useState(c.nota);
  // Responde al toque sin esperar al servidor.
  const [estado, setEstado] = useState(c.estado);
  useEffect(() => setEstado(c.estado), [c.estado]);
  const poner = async (e: ItemChecklist['estado']) => {
    setEstado(e);
    if (!(await guardar(() => repo.actualizarItem(c.id, { estado: e, nota: nota.trim() })))) setEstado(c.estado);
  };
  return (
    <View style={{ gap: 8, paddingVertical: 6 }}>
      <View style={{ flexDirection: 'row', gap: 12 }} accessible accessibilityLabel={`${c.nombre}: ${ESTADOS_ITEM.find((e) => e.id === c.estado)?.nombre ?? 'Pendiente'}`}>
        <Ionicons name={ICONO[estado]} size={22} color={COLOR[estado]} />
        <T style={{ flex: 1 }}>{c.nombre}</T>
        {!personal ? <T v="suave">{ESTADOS_ITEM.find((e) => e.id === c.estado)?.nombre ?? 'Pendiente'}</T> : null}
      </View>
      {personal ? (
        <Chips>
          {ESTADOS_ITEM.map((e) => (
            <Chip key={e.id} titulo={e.nombre} activo={estado === e.id} color={e.id === 'ok' ? C.verde : e.id === 'detalle' ? C.ambar : C.suave}
              onPress={() => poner(estado === e.id ? 'pendiente' : e.id)} />
          ))}
        </Chips>
      ) : null}
      {personal && estado === 'detalle' ? (
        <Campo etiqueta="Detalle" placeholder="Qué tiene y dónde" value={nota} onChangeText={setNota}
          onBlur={() => nota !== c.nota && guardar(() => repo.actualizarItem(c.id, { estado, nota: nota.trim() }))} />
      ) : null}
      {!personal && c.nota ? <T v="suave" style={{ paddingLeft: 34 }}>{c.nota}</T> : null}
    </View>
  );
}
