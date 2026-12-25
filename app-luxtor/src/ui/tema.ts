import type { Estado } from '../lib/tipos';

// Colores tomados del ícono de LUXTOR. Cambia la marca aquí y cambia en toda la app.
export const C = {
  fondo: '#07030f',
  tarjeta: '#140c24',
  campo: '#1d1333',
  borde: '#2e2149',
  morado: '#6b3df0',
  moradoClaro: '#b9a2ff',
  naranja: '#ff7a3c',
  texto: '#ffffff',
  suave: '#b3a8c9',
  verde: '#4ade95',
  rojo: '#ff6b7a',
};

export const colorEstado: Record<Estado, string> = {
  recibido: '#8fc7ff',
  diagnostico: '#ffd166',
  en_proceso: C.naranja,
  control: C.moradoClaro,
  listo: C.verde,
  entregado: C.suave,
};

export const F = {
  normal: 'Poppins_400Regular',
  medio: 'Poppins_500Medium',
  fuerte: 'Poppins_600SemiBold',
  marca: 'Poppins_900Black',
};
