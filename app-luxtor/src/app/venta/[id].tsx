import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { EFECTIVO, faltaEnPago, monto, nombrePago, numeroVenta, quetzales, saldo } from '../../lib/dinero';
import { repo } from '../../lib/repo';
import { useSesion } from '../../lib/sesion';
import type { Venta } from '../../lib/tipos';
import { avisar, confirmar, fechaHora, useAccion, useCarga, whatsapp, type Guardar } from '../../lib/util';
import { Boton, Campo, Cargando, Pantalla, T, Tarjeta } from '../../ui/base';
import { ElegirPago } from '../../ui/ElegirPago';
import { C } from '../../ui/tema';

const comprobante = (v: Venta) => [
  `*Luxtor* · Comprobante ${numeroVenta(v.numero)}`,
  v.items.map((i) => `${i.cantidad} x ${i.nombre}: ${quetzales(i.cantidad * i.precio)}`).join('\n'),
  [v.descuento ? `Descuento: ${quetzales(v.descuento)}` : '', `*Total: ${quetzales(v.total)}*`,
    ...v.pagos.map((p) => `${nombrePago(p)}: ${quetzales(p.monto)}`), saldo(v) > 0 ? `Saldo pendiente: ${quetzales(saldo(v))}` : ''].filter(Boolean).join('\n'),
  'Este comprobante no es una factura.',
].join('\n\n');

export default function PantallaVenta() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { datos: v, error, cargando, recargar } = useCarga(() => repo.venta(id), id);
  const { ocupado, correr } = useAccion();
  const guardar: Guardar = (f) => correr(async () => { await f(); await recargar(); });
  return (
    <Pantalla error={error} cargando={cargando} onRecargar={recargar}>
      <Stack.Screen options={{ title: v ? numeroVenta(v.numero) : 'Venta' }} />
      {!v && !error ? <Cargando /> : null}
      {v ? <Detalle v={v} ocupado={ocupado} guardar={guardar} /> : null}
    </Pantalla>
  );
}

function Detalle({ v, ocupado, guardar }: { v: Venta; ocupado: boolean; guardar: Guardar }) {
  const admin = useSesion().perfil?.rol === 'admin';
  const [factura, setFactura] = useState(v.factura);
  const [abono, setAbono] = useState('');
  const [forma, setForma] = useState(EFECTIVO);
  const [referencia, setReferencia] = useState('');
  const debe = saldo(v);

  const abonar = async () => {
    const m = monto(abono);
    if (!m) return avisar('Revisa el abono', 'Escribe solo el número.');
    if (m > debe) return avisar('Revisa el abono', `El saldo es de ${quetzales(debe)}.`);
    const falta = faltaEnPago(forma);
    if (falta) return avisar('Falta un dato del pago', falta);
    if (await guardar(() => repo.abonarVenta(v.id, { ...forma, monto: m, referencia: referencia.trim() }))) { setAbono(''); setReferencia(''); }
  };
  const anular = async () => {
    if (await confirmar('Anular venta', 'Las piezas regresan al inventario y la venta deja de contar. No se puede deshacer. Si ya tiene factura, anúlala también en SES4.', 'Anular')) {
      guardar(() => repo.anularVenta(v.id));
    }
  };

  return (
    <>
      <Tarjeta style={v.anulada ? { borderColor: C.rojo } : undefined}>
        {v.anulada ? <T v="fuerte" style={{ color: C.rojo }}>Anulada el {fechaHora(v.anulada)}</T> : null}
        <T v="titulo">{quetzales(v.total)}</T>
        <T v="suave">{fechaHora(v.creado)} · {v.condicion === 'contado' ? 'Contado' : 'Crédito'}{v.vendedor ? ` · ${v.vendedor}` : ''}</T>
        <T>{v.clienteNombre || 'Consumidor final'} · NIT {v.clienteNit}</T>
        {v.entrega || v.medio ? <T v="suave">{[v.entrega && `Entrega: ${v.entrega}`, v.medio && `Pedido por: ${v.medio}`].filter(Boolean).join(' · ')}</T> : null}
        {v.nota ? <T>{v.nota}</T> : null}
        {debe > 0 ? <T v="fuerte" style={{ color: C.ambar }}>Saldo pendiente: {quetzales(debe)}</T> : null}
      </Tarjeta>
      <Tarjeta>
        <T v="seccion">Productos y servicios</T>
        {v.items.map((i, n) => <Renglon key={n} a={`${i.cantidad} x ${i.nombre}`} b={quetzales(i.cantidad * i.precio)} />)}
        {v.descuento ? <Renglon a="Descuento" b={`-${quetzales(v.descuento)}`} /> : null}
      </Tarjeta>
      <Tarjeta>
        <T v="seccion">Pagos</T>
        {v.pagos.map((p, n) => <Renglon key={n} a={nombrePago(p)} b={quetzales(p.monto)} nota={[fechaHora(p.creado), p.referencia].filter(Boolean).join(' · ')} />)}
        {!v.pagos.length ? <T v="suave">Todavía no hay pagos.</T> : null}
      </Tarjeta>
      {debe > 0 ? (
        <Tarjeta>
          <T v="seccion">Recibir abono</T>
          <ElegirPago valor={forma} onCambio={setForma} />
          <Campo etiqueta="Monto del abono (Q)" value={abono} onChangeText={setAbono} keyboardType="decimal-pad" />
          {forma.metodo !== 'efectivo' ? <Campo etiqueta="Referencia del abono" value={referencia} onChangeText={setReferencia} ayuda="Nunca escribas el número de la tarjeta." /> : null}
          <Boton titulo="Guardar abono" onPress={abonar} ocupado={ocupado} />
        </Tarjeta>
      ) : null}
      {!v.anulada ? (
        <>
          {v.clienteTelefono ? <Boton titulo="Enviar comprobante por WhatsApp" icono="logo-whatsapp" tipo="linea" onPress={() => whatsapp(v.clienteTelefono, comprobante(v))} /> : null}
          <Tarjeta>
            <Campo etiqueta="Número de factura" ayuda="La factura FEL se hace en SES4. Anota aquí su número." value={factura} onChangeText={setFactura} />
            <Boton titulo="Guardar número" tipo="linea" desactivado={factura.trim() === v.factura} ocupado={ocupado} onPress={() => guardar(() => repo.anotarFactura(v.id, factura.trim()))} />
          </Tarjeta>
        </>
      ) : null}
      {v.ordenId ? <Boton titulo="Ver orden de trabajo" tipo="linea" icono="clipboard-outline" onPress={() => router.push(`/orden/${v.ordenId}`)} /> : null}
      <Boton titulo="Nueva venta" tipo="linea" icono="add" onPress={() => router.replace('/nueva-venta')} />
      {admin && !v.anulada ? <Boton titulo="Anular venta" tipo="peligro" onPress={anular} ocupado={ocupado} /> : null}
    </>
  );
}

const Renglon = ({ a, b, nota }: { a: string; b: string; nota?: string }) => (
  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
    <View style={{ flex: 1 }}><T>{a}</T>{nota ? <T v="suave">{nota}</T> : null}</View>
    <T v="fuerte">{b}</T>
  </View>
);
