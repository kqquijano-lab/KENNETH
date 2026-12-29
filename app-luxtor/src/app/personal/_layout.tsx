import { esOficina, useSesion } from '../../lib/sesion';
import { Pestanas } from '../../ui/Pestanas';

export default function TabsPersonal() {
  const { perfil } = useSesion();
  const oculta = !esOficina(perfil);
  const admin = perfil?.rol === 'admin';
  return (
    <Pestanas
      pestanas={[
        { ruta: 'index', titulo: oculta ? 'Mis órdenes' : 'Órdenes', icono: 'clipboard' },
        { ruta: 'ventas', titulo: 'Ventas', icono: 'cash', oculta },
        { ruta: 'panel', titulo: 'Panel', icono: 'stats-chart', oculta },
        { ruta: 'tecnicos', titulo: admin ? 'Técnicos' : 'Mis ganancias', icono: 'wallet', soloAncha: admin, oculta: perfil?.rol === 'vendedor' },
        { ruta: 'vehiculos', titulo: 'Vehículos', icono: 'car-sport', oculta },
        { ruta: 'productos', titulo: 'Productos', icono: 'pricetags', oculta },
        { ruta: 'fototeca', titulo: 'Fototeca', icono: 'images', soloAncha: true, oculta },
        { ruta: 'cuenta', titulo: 'Cuenta', icono: 'person' },
      ]}
    />
  );
}
