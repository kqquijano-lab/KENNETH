import { router } from 'expo-router';
import { View } from 'react-native';
import { mensajeRevision, revisionesPendientes, textoProxima } from '../lib/mensajes';
import { repo } from '../lib/repo';
import { enDias, useCarga, whatsapp } from '../lib/util';
import { Boton, Cargando, nombreCarro, Pantalla, Placa, T, Tarjeta, Vacio } from '../ui/base';
import { C } from '../ui/tema';

/** Clientes a quienes ya toca (o pronto tocará) volver al taller. */
export default function Revisiones() {
  const { datos, error, cargando, recargar } = useCarga(async () => revisionesPendientes(await repo.ordenes()));
  const hoy = enDias(0);
  return (
    <Pantalla error={error} cargando={cargando} onRecargar={recargar}>
      {!datos && !error ? <Cargando /> : null}
      {datos?.length === 0 ? (
        <Vacio icono="calendar-outline" titulo="No hay revisiones programadas" texto="Al entregar un carro, elige en la orden cuándo debe volver." />
      ) : null}
      {datos?.map((o) => (
        <Tarjeta key={o.id}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <T v="fuerte" style={{ flexShrink: 1 }}>{nombreCarro(o.vehiculo)}</T>
            <Placa>{o.vehiculo.placa}</Placa>
          </View>
          <T style={{ color: o.proximaFecha! <= hoy ? C.ambar : C.texto }}>{o.proximaFecha! <= hoy ? 'Ya le toca' : 'Le toca'}: {textoProxima(o)}</T>
          <T v="suave">{[o.vehiculo.clienteNombre, o.proximaNota || o.titulo].filter(Boolean).join(' · ')}</T>
          {o.vehiculo.clienteTelefono ? <Boton titulo="Recordar por WhatsApp" icono="logo-whatsapp" onPress={() => whatsapp(o.vehiculo.clienteTelefono, mensajeRevision(o))} /> : null}
          <Boton titulo="Ver orden" tipo="linea" onPress={() => router.push(`/orden/${o.id}`)} />
        </Tarjeta>
      ))}
    </Pantalla>
  );
}
