import type { Estado, EstadoItem, Modulo, Sucursal, TipoGolpe } from './tipos';

export const ESTADOS: { id: Estado; nombre: string; detalle: string }[] = [
  { id: 'recibido', nombre: 'Recibido', detalle: 'Tu carro ya está en el taller.' },
  { id: 'diagnostico', nombre: 'Diagnóstico', detalle: 'Estamos revisándolo antes de empezar.' },
  { id: 'en_proceso', nombre: 'En proceso', detalle: 'Estamos trabajando en tus modificaciones.' },
  { id: 'control', nombre: 'Control de calidad', detalle: 'Probamos que todo funcione bien.' },
  { id: 'listo', nombre: 'Listo para entrega', detalle: 'Ya puedes pasar por tu carro.' },
  { id: 'entregado', nombre: 'Entregado', detalle: 'Gracias por confiar en Luxtor.' },
];
export const nombreEstado = (e: Estado) => ESTADOS.find((x) => x.id === e)!.nombre;

export const MODULOS: { id: Modulo; nombre: string; vacio: string }[] = [
  { id: 'recepcion', nombre: 'Recepción', vacio: 'Aún no hay fotos de cómo ingresó el carro.' },
  { id: 'avance', nombre: 'Avances', vacio: 'Aún no hay fotos ni videos de avance.' },
  { id: 'documento', nombre: 'Documentos', vacio: 'Aún no hay documentos en esta orden.' },
  { id: 'resultado', nombre: 'Resultado final', vacio: 'Aquí aparecerán las fotos del trabajo terminado.' },
];

export const ESTADOS_ITEM: { id: EstadoItem; nombre: string }[] = [
  { id: 'ok', nombre: 'Buen estado' },
  { id: 'detalle', nombre: 'Mal estado' },
  { id: 'na', nombre: 'No aplica' },
];

/** Daños que se marcan sobre el dibujo del carro al recibirlo. */
export const GOLPES: { id: TipoGolpe; nombre: string; color: string }[] = [
  { id: 'rayon', nombre: 'Rayón', color: '#ffd166' },
  { id: 'golpe', nombre: 'Golpe', color: '#ef8027' },
  { id: 'quebrado', nombre: 'Quebrado', color: '#ff6b7a' },
  { id: 'falta', nombre: 'Falta pieza', color: '#8fc7ff' },
];
/** Parte del dibujo (assets/carro-planos.png) donde cayó una marca. */
export function zonaGolpe(x: number, y: number) {
  if (y < 0.29) return 'Lado derecho';
  if (y > 0.71) return 'Lado izquierdo';
  if (x < 0.175) return 'Frente';
  if (x > 0.83) return 'Atrás';
  return x < 0.38 ? 'Capó' : x > 0.7 ? 'Baúl' : 'Techo';
}

/** Servicios que se ofrecen al crear una orden y como categorías de la fototeca. */
export const SERVICIOS = [
  'Silvines',
  'Iluminación LED',
  'Neblineras',
  'Barra LED',
  'Exploradoras',
  'Car audio',
  'Pantalla',
  'Polarizado',
  'Aire acondicionado',
  'Tratamiento químico',
  'Fibra de carbono',
];

/** Checklist con el que nace cada orden: los 33 puntos del formulario de Luxtor, en su orden. Edita esta lista para cambiarlo. */
export const CHECKLIST_BASE: { categoria: string; nombre: string }[] = Object.entries({
  'Luces y frente': [
    'Luces frontales', 'Pide vías frontales', 'DRL', 'Luz media', 'Luces de emergencia', 'Neblineras', 'Luz de neblinera',
    'Bumper', 'Defensa', 'Tapones o hules de silvines', 'Base graduación de silvines',
  ],
  Carrocería: ['Sobre loderas', 'Guarda fangos', 'Filetes'],
  Interior: [
    'Tablero', 'Luces de interior', 'Kilometraje', 'Vidrios eléctricos/manuales', 'Cinturón de seguridad', 'Retrovisores',
    'Sistema de audio completo', 'Encendedor USB', 'Cámara de retroceso', 'Jalador de capó', 'Freno de mano', 'Bocina/claxon',
    'Cerradura central', 'Sistema de ventilación A/C', 'Sillones y tapicería',
  ],
  Atrás: ['Luces de stop', 'Luz de retroceso', 'Pide vías trasero', 'Antenas'],
}).flatMap(([categoria, nombres]) => nombres.map((nombre) => ({ categoria, nombre })));

export const TIENDA = 'https://luxtor.gt';
/** Donde está publicada la versión web: de aquí sale el enlace para calificar. */
export const WEB = process.env.EXPO_PUBLIC_WEB || 'https://kqquijano-lab.github.io/KENNETH/app';
export const WHATSAPP = '50230916587';
export const PRIVACIDAD = `${TIENDA}/policies/privacy-policy`;

export const SUCURSALES: Sucursal[] = [
  {
    id: 'amatitlan',
    nombre: 'Amatitlán · Fénix',
    direccion: 'C.C. Zona Sur, Km 27.5 carretera al Pacífico, a la par de Dollar City',
    horario: 'Lunes a sábado, 8:00 a 18:00',
    telefono: WHATSAPP,
    mapa: 'Luxtor C.C. Zona Sur Km 27.5 carretera al Pacífico Amatitlán',
  },
  {
    id: 'escuintla',
    nombre: 'Escuintla',
    direccion: 'Avenida Centro América 11-61, Local A, a dos cuadras del IGSS',
    horario: 'Lunes a viernes, 8:00 a 17:00\nSábado, 8:00 a 14:00',
    telefono: WHATSAPP,
    mapa: 'Luxtor Avenida Centro América 11-61 Escuintla Guatemala',
  },
  {
    id: 'chimaltenango',
    nombre: 'Chimaltenango',
    direccion: 'Plaza Vento, aldea San Miguel, El Tejar, Km 49.8 carretera Interamericana',
    horario: 'Lunes a viernes, 8:00 a 18:00\nSábado, 8:00 a 14:00',
    telefono: WHATSAPP,
    mapa: 'Luxtor Plaza Vento El Tejar Chimaltenango',
  },
  {
    id: 'el-salvador',
    nombre: 'El Salvador · Santa Tecla',
    direccion: '10 Avenida Sur, Santa Tecla, La Libertad',
    horario: 'Lunes a sábado, 8:00 a 17:00',
    telefono: '50366780415',
    mapa: 'Luxtor 10 Avenida Sur Santa Tecla El Salvador',
  },
];
