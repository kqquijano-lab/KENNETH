import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { repo } from '../../lib/repo';
import { normalizar, useCarga } from '../../lib/util';
import { Boton, Campo, Cargando, FotoCarro, nombreCarro, Pantalla, Placa, T, Tarjeta, Vacio } from '../../ui/base';

export default function Vehiculos() {
  const { datos, error, cargando, recargar } = useCarga(repo.vehiculos);
  const [q, setQ] = useState('');
  const lista = datos?.filter((v) => normalizar(`${v.placa} ${nombreCarro(v)} ${v.clienteNombre}`).includes(normalizar(q)));
  return (
    <Pantalla conTabs titulo="Vehículos" error={error} cargando={cargando} onRecargar={recargar}>
      <Campo etiqueta="Buscar" placeholder="Placa, marca o cliente" value={q} onChangeText={setQ} autoCorrect={false} />
      <Boton titulo="Registrar vehículo" icono="add" onPress={() => router.push('/editar-vehiculo')} />
      {!datos && !error ? <Cargando /> : null}
      {lista?.length === 0 ? <Vacio icono="car-sport-outline" titulo={q ? 'Ningún vehículo coincide' : 'Aún no hay vehículos'} /> : null}
      {lista?.map((v) => (
        <Tarjeta key={v.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }} onPress={() => router.push(`/vehiculo/${v.id}`)}>
          <FotoCarro url={v.foto} alto={64} style={{ width: 84, borderRadius: 12 }} />
          <View style={{ flex: 1, gap: 3 }}>
            <T v="fuerte">{nombreCarro(v)}</T>
            <T v="suave">{v.clienteNombre || 'Sin nombre de cliente'}</T>
            <Placa>{v.placa}</Placa>
          </View>
        </Tarjeta>
      ))}
    </Pantalla>
  );
}
