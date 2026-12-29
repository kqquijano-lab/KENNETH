import { Pestanas } from '../../ui/Pestanas';

export default function TabsPersonal() {
  return (
    <Pestanas
      pestanas={[
        { ruta: 'index', titulo: 'Órdenes', icono: 'clipboard' },
        { ruta: 'ventas', titulo: 'Ventas', icono: 'cash' },
        { ruta: 'panel', titulo: 'Panel', icono: 'stats-chart' },
        { ruta: 'vehiculos', titulo: 'Vehículos', icono: 'car-sport' },
        { ruta: 'productos', titulo: 'Productos', icono: 'pricetags' },
        { ruta: 'fototeca', titulo: 'Fototeca', icono: 'images', soloAncha: true },
        { ruta: 'cuenta', titulo: 'Cuenta', icono: 'person' },
      ]}
    />
  );
}
