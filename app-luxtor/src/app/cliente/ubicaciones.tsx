import { repo } from '../../lib/repo';
import { abrir, useCarga, whatsapp } from '../../lib/util';
import { Boton, Cargando, Pantalla, T, Tarjeta } from '../../ui/base';

export default function Ubicaciones() {
  const { datos, error, cargando, recargar } = useCarga(repo.sucursales);
  return (
    <Pantalla conTabs titulo="Ubicaciones" error={error} cargando={cargando} onRecargar={recargar}>
      {!datos && !error ? <Cargando /> : null}
      {datos?.map((x) => (
        <Tarjeta key={x.id}>
          <T v="seccion">{x.nombre}</T>
          <T>{x.direccion}</T>
          <T v="suave">{x.horario}</T>
          <Boton titulo="Cómo llegar" icono="navigate-outline" onPress={() => abrir(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(x.mapa)}`)} />
          <Boton titulo="Escribir por WhatsApp" tipo="linea" icono="logo-whatsapp" onPress={() => whatsapp(x.telefono, `Hola, escribo por la sucursal ${x.nombre}.`)} />
        </Tarjeta>
      ))}
    </Pantalla>
  );
}
