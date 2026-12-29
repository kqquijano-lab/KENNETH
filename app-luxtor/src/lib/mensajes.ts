import { ESTADOS, WEB } from './catalogo';
import type { Orden, OrdenDetalle } from './tipos';
import { fecha, km, numeroOrden } from './util';

const saludo = (o: Orden) => `Hola${o.vehiculo.clienteNombre ? ` ${o.vehiculo.clienteNombre}` : ''}`;
const carro = (o: Orden) => `${o.vehiculo.marca} ${o.vehiculo.linea} (${o.vehiculo.placa})`;

export const textoProxima = (o: Orden) =>
  [o.proximaFecha && fecha(o.proximaFecha), o.proximaKm !== null && km(o.proximaKm)].filter(Boolean).join(' o a los ');

/** Resumen del trabajo para WhatsApp. No requiere que el cliente tenga la app. */
export function mensajeAvance(o: OrdenDetalle) {
  const e = ESTADOS.find((x) => x.id === o.estado)!;
  const cuantos = (t: string) => o.archivos.filter((a) => a.tipo === t).length;
  const n = (c: number, uno: string, varios: string) => c > 0 && `${c} ${c === 1 ? uno : varios}`;
  const media = [n(cuantos('foto'), 'foto', 'fotos'), n(cuantos('video'), 'video', 'videos')].filter(Boolean).join(' y ');
  return [
    `${saludo(o)}, te escribimos de Luxtor sobre tu ${carro(o)}.`,
    `*${e.nombre}:* ${e.detalle}`,
    o.trabajos.map((t) => `${t.hecho ? '✅' : '⏳'} ${t.nombre}`).join('\n'),
    o.entregaEstimada && !['listo', 'entregado'].includes(o.estado) && `Entrega estimada: ${fecha(o.entregaEstimada)}`,
    textoProxima(o) && `Próxima revisión: ${textoProxima(o)}${o.proximaNota ? ` (${o.proximaNota})` : ''}`,
    media && `Tienes ${media} en la app de Luxtor.`,
    `Orden ${numeroOrden(o.numero)}`,
  ].filter(Boolean).join('\n\n');
}

export const mensajeCalificar = (o: Orden) =>
  `${saludo(o)}, gracias por confiar en Luxtor. ¿Cómo te atendimos con tu ${carro(o)}? Califícanos aquí, toma un minuto: ${WEB}/calificar?c=${o.codigoPublico}`;

export const mensajeRevision = (o: Orden) =>
  `${saludo(o)}, te escribimos de Luxtor. A tu ${carro(o)} le toca revisión${textoProxima(o) ? `: ${textoProxima(o)}` : ''}${
    o.proximaNota ? ` (${o.proximaNota})` : ''}. ¿Qué día te queda bien traerlo?`;

/** Revisiones con fecha de carros que no han vuelto al taller desde entonces; la más próxima primero. */
export function revisionesPendientes(ordenes: Orden[]) {
  const ultima = new Map<string, Orden>();
  for (const o of ordenes) {
    const u = ultima.get(o.vehiculoId);
    if (!u || o.creado > u.creado) ultima.set(o.vehiculoId, o);
  }
  return [...ultima.values()]
    .filter((o) => o.estado === 'entregado' && o.proximaFecha)
    .sort((a, b) => a.proximaFecha!.localeCompare(b.proximaFecha!));
}
