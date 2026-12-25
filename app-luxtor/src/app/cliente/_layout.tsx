import { Pestanas } from '../../ui/Pestanas';

export default function TabsCliente() {
  return (
    <Pestanas
      pestanas={[
        { ruta: 'index', titulo: 'Mis carros', icono: 'car-sport' },
        { ruta: 'fototeca', titulo: 'Fototeca', icono: 'images' },
        { ruta: 'productos', titulo: 'Productos', icono: 'pricetags' },
        { ruta: 'ubicaciones', titulo: 'Ubicaciones', icono: 'location' },
        { ruta: 'cuenta', titulo: 'Cuenta', icono: 'person' },
      ]}
    />
  );
}
