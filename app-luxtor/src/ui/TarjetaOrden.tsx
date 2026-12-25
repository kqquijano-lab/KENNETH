import { router } from 'expo-router';
import { View } from 'react-native';
import type { Orden } from '../lib/tipos';
import { fecha, numeroOrden } from '../lib/util';
import { Etiqueta, nombreCarro, Placa, T, Tarjeta } from './base';
import { RutaCorta } from './Ruta';

export function TarjetaOrden({ orden: o, conCarro }: { orden: Orden; conCarro?: boolean }) {
  return (
    <Tarjeta onPress={() => router.push(`/orden/${o.id}`)}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
        <Etiqueta estado={o.estado} />
        <T v="suave">{numeroOrden(o.numero)}</T>
      </View>
      <T v="seccion">{o.titulo}</T>
      {conCarro ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <Placa>{o.vehiculo.placa}</Placa>
          <T v="suave">{nombreCarro(o.vehiculo)}</T>
        </View>
      ) : null}
      <RutaCorta estado={o.estado} />
      <T v="suave">
        {o.entregaEstimada && o.estado !== 'entregado'
          ? `Entrega estimada: ${fecha(o.entregaEstimada)}`
          : `Ingresó el ${fecha(o.creado)}`}
      </T>
    </Tarjeta>
  );
}
