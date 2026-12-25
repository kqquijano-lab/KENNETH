import type { Estado } from '../lib/tipos';

// Colores de luxtor.gt. Cambia la marca aquí y cambia en toda la app.
export const C = {
  fondo: '#070607',
  tarjeta: '#171415',
  campo: '#231e20',
  borde: '#3b3336',
  acento: '#e60012',
  acentoClaro: '#ff5a4d',
  ambar: '#ef8027',
  texto: '#ffffff',
  suave: '#b9b2b0',
  verde: '#4ade95',
  rojo: '#ff6b7a',
};

export const colorEstado: Record<Estado, string> = {
  recibido: '#8fc7ff',
  diagnostico: '#ffd166',
  en_proceso: C.ambar,
  control: '#c9a6ff',
  listo: C.verde,
  entregado: C.suave,
};

export const F = {
  normal: 'Poppins_400Regular',
  medio: 'Poppins_500Medium',
  fuerte: 'Poppins_600SemiBold',
};
