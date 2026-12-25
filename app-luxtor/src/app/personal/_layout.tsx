import { Pestanas } from '../../ui/Pestanas';

export default function TabsPersonal() {
  return (
    <Pestanas
      pestanas={[
        { ruta: 'index', titulo: 'Órdenes', icono: 'clipboard' },
        { ruta: 'vehiculos', titulo: 'Vehículos', icono: 'car-sport' },
        { ruta: 'fototeca', titulo: 'Fototeca', icono: 'images' },
        { ruta: 'cuenta', titulo: 'Cuenta', icono: 'person' },
      ]}
    />
  );
}
