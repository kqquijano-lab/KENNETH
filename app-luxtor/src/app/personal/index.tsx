import { router } from 'expo-router';
import { useState } from 'react';
import { ESTADOS } from '../../lib/catalogo';
import { revisionesPendientes } from '../../lib/mensajes';
import { repo } from '../../lib/repo';
import type { Estado } from '../../lib/tipos';
import { useCarga } from '../../lib/util';
import { Boton, Cargando, Chip, Chips, Pantalla, Vacio } from '../../ui/base';
import { TarjetaOrden } from '../../ui/TarjetaOrden';

export default function Ordenes() {
  const { datos, error, cargando, recargar } = useCarga(() => repo.ordenes());
  const [filtro, setFiltro] = useState<Estado | 'activas'>('activas');
  const cumple = (e: Estado, f: Estado | 'activas') => (f === 'activas' ? e !== 'entregado' : e === f);
  const lista = datos?.filter((o) => cumple(o.estado, filtro));
  const revisiones = datos ? revisionesPendientes(datos).length : 0;
  return (
    <Pantalla conTabs titulo="Órdenes de trabajo" error={error} cargando={cargando} onRecargar={recargar}>
      <Boton titulo="Recibir un carro" icono="add" onPress={() => router.push('/editar-vehiculo')} />
      <Boton titulo={revisiones ? `Próximas revisiones (${revisiones})` : 'Próximas revisiones'} tipo="linea" icono="calendar-outline" onPress={() => router.push('/revisiones')} />
      <Chips>
        {[{ id: 'activas' as const, nombre: 'En taller' }, ...ESTADOS].map((e) => {
          const n = datos?.filter((o) => cumple(o.estado, e.id)).length ?? 0;
          return n || e.id === filtro || e.id === 'activas' ? (
            <Chip key={e.id} titulo={`${e.nombre} ${n}`} activo={filtro === e.id} onPress={() => setFiltro(e.id)} />
          ) : null;
        })}
      </Chips>
      {!datos && !error ? <Cargando /> : null}
      {lista?.length === 0 ? <Vacio icono="clipboard-outline" titulo="No hay órdenes aquí" texto="Recibe un carro para crear la primera." /> : null}
      {lista?.map((o) => <TarjetaOrden key={o.id} orden={o} conCarro />)}
    </Pantalla>
  );
}
