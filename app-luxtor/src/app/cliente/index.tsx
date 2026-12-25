import { router } from 'expo-router';
import { View } from 'react-native';
import { repo } from '../../lib/repo';
import { useCarga } from '../../lib/util';
import { Boton, Cargando, Etiqueta, FotoCarro, nombreCarro, Pantalla, Placa, T, Tarjeta, Vacio } from '../../ui/base';
import { RutaCorta } from '../../ui/Ruta';

export default function MisCarros() {
  const { datos, error, cargando, recargar } = useCarga(async () => {
    const [carros, ordenes] = await Promise.all([repo.vehiculos(), repo.ordenes()]);
    return carros.map((v) => {
      const suyas = ordenes.filter((o) => o.vehiculoId === v.id);
      return { v, activas: suyas.filter((o) => o.estado !== 'entregado'), total: suyas.length };
    });
  });
  return (
    <Pantalla conTabs titulo="Mis carros" error={error} cargando={cargando} onRecargar={recargar}>
      {!datos && !error ? <Cargando /> : null}
      {datos?.length === 0 ? (
        <Vacio icono="car-sport-outline" titulo="Aún no tienes carros aquí" texto="Agrégalo con la placa y el código que te da el técnico al recibirlo." />
      ) : null}
      {datos?.map(({ v, activas, total }) => (
        <Tarjeta key={v.id} style={{ padding: 0, gap: 0, overflow: 'hidden' }} onPress={() => router.push(activas.length === 1 ? `/orden/${activas[0].id}` : `/vehiculo/${v.id}`)}>
          <FotoCarro url={v.foto} alto={170} />
          <View style={{ padding: 16, gap: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <T v="seccion" style={{ flexShrink: 1 }}>{nombreCarro(v)}</T>
              <Placa>{v.placa}</Placa>
            </View>
            {activas.map((o) => (
              <View key={o.id} style={{ gap: 8 }}>
                <T>{o.titulo}</T>
                <RutaCorta estado={o.estado} />
                <Etiqueta estado={o.estado} />
              </View>
            ))}
            {!activas.length ? <T v="suave">Sin trabajos en curso. {total ? 'Toca para ver el historial.' : ''}</T> : null}
          </View>
        </Tarjeta>
      ))}
      {datos ? <Boton titulo="Agregar mi carro" icono="add" tipo={datos.length ? 'linea' : 'lleno'} onPress={() => router.push('/agregar-carro')} /> : null}
    </Pantalla>
  );
}
