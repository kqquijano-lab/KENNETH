import { GOLPES, zonaGolpe } from './catalogo';
import { nombrePago, quetzales } from './dinero';
import {
  AL_VENCER, CALIFICACIONES, COMBUSTIBLE, EMPRESA, FIRMANTES, NO_CUBRE, NOTA_CHECKLIST, NOTA_ORDEN, SIN_CAMBIOS, TELEFONOS, VALIDACION,
} from './formularios';
import type { Documento, OrdenDetalle, Producto, Sucursal, Venta } from './tipos';
import { fecha, fechaHora, km, numeroGarantia, numeroOrden, sumarMeses, tiempo } from './util';

/** Lo que necesita un documento además de la orden. */
export type Datos = {
  orden: OrdenDetalle;
  sucursal: Sucursal | null;
  /** Ventas vigentes de la orden. Vacío si no se ha cobrado o si quien imprime es el cliente. */
  ventas: Venta[];
  productos: Producto[];
  logo: string;
  carro: string;
};

const esc = (x: unknown) => String(x ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const lineas = (x: string) => esc(x).replace(/\n/g, '<br>');
const campos = (l: [string, unknown][]) => `<div class="campos">${l.map(([k, v]) => `<div><b>${k}:</b> ${esc(v)}</div>`).join('')}</div>`;
const cuadro = (titulo: string, texto: string) => `<div class="cuadro"><b>${titulo}</b><br>${lineas(texto) || '&nbsp;'}</div>`;
const tabla = (cabeza: string[], filas: unknown[][]) =>
  `<table><tr>${cabeza.map((c) => `<th>${c}</th>`).join('')}</tr>${filas.map((f) => `<tr>${f.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table>`;
const lista = (l: string[]) => `<ul>${l.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;

const ESTILO = `
@page { size: letter; margin: 11mm }
* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact }
body { font: 10px/1.35 Poppins, Helvetica, Arial, sans-serif; color: #171415; margin: 0 }
header { display: flex; align-items: center; justify-content: space-between; gap: 16px; border-bottom: 2px solid #e60012; padding-bottom: 6px }
header img { height: 58px } header div { text-align: right }
h1 { font-size: 16px; margin: 0 } h2 { font-size: 11px; margin: 9px 0 3px } p { margin: 6px 0 }
.no { color: #e60012; font-size: 14px; font-weight: 700 }
.campos { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 3px 14px; margin: 8px 0 }
.campos div { border-bottom: 1px solid #ccc; min-height: 16px }
.cuadro { border: 1px solid #888; padding: 4px 7px; margin: 7px 0; min-height: 34px }
table { width: 100%; border-collapse: collapse; margin: 4px 0 } th, td { border: 1px solid #888; padding: 2px 6px; text-align: left } th { background: #eee }
.puntos { columns: 2; column-gap: 12px } .puntos div { display: flex; justify-content: space-between; gap: 8px; border-bottom: 1px solid #ddd; padding: 1.5px 2px; break-inside: avoid }
.mal { color: #c00; font-weight: 700 }
.mapa { position: relative; width: 300px; height: 240px; flex: none } .mapa img { width: 100%; height: 100% }
.mapa i { position: absolute; width: 16px; height: 16px; margin: -8px; border-radius: 8px; border: 1px solid #000; font: 700 9px/14px Arial; text-align: center }
.dos { display: flex; gap: 14px; align-items: flex-start } .dos > div:last-child { flex: 1 }
.total { margin-left: auto; width: 200px } .rojo { color: #e60012; font-weight: 700; text-align: center }
ul { margin: 3px 0; padding-left: 14px }
.firmas { display: flex; gap: 24px; justify-content: space-around; margin-top: 10px; break-inside: avoid } .firmas div { flex: 1; max-width: 230px; text-align: center }
.firmas svg { height: 60px; width: 100%; display: block; border-bottom: 1px solid #000 }`;

function firmas(o: OrdenDetalle, d: Documento) {
  return `<div class="firmas">${FIRMANTES[d].map(({ papel, nombre }) => {
    const f = o.firmas.find((x) => x.documento === d && x.papel === papel);
    return `<div><svg viewBox="0 0 300 150">${f ? `<path d="${esc(f.trazo)}" fill="none" stroke="#111" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>` : ''}</svg>
      ${f ? `${esc(f.nombre)}<br>` : ''}<b>Firma ${nombre.toLowerCase()}</b>${f ? `<br>${fechaHora(f.creado)}` : ''}</div>`;
  }).join('')}</div>`;
}

function hoja(d: Datos, titulo: string, numero: string, cuerpo: string) {
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${esc(titulo)} ${numero}</title><style>${ESTILO}</style></head><body>
<header><img src="${d.logo}"><div><h1>${titulo}</h1><span class="no">No. ${numero}</span><br>${EMPRESA}<br>${esc(d.sucursal?.direccion)}<br>${TELEFONOS}</div></header>
${cuerpo}</body></html>`;
}

const hora = (o: OrdenDetalle, estados: string[]) => {
  const e = o.eventos.find((x) => estados.includes(x.estado));
  return e ? fechaHora(e.creado) : '';
};
const delCarro = (o: OrdenDetalle): [string, unknown][] => [
  ['Marca', o.vehiculo.marca], ['Línea', o.vehiculo.linea], ['Año', o.vehiculo.modelo], ['Placa', o.vehiculo.placa],
];

function checklist(d: Datos) {
  const o = d.orden;
  const marca = { pendiente: '', ok: 'Buen estado', detalle: 'Mal estado', na: 'No aplica' };
  return hoja(d, 'Checklist', numeroOrden(o.numero), `
${campos([
    ['Recibido', fechaHora(o.creado)], ['Orden de trabajo', numeroOrden(o.numero)], ['No. de cono', o.cono], ['Técnico', o.tecnico],
    ['Propietario', o.vehiculo.clienteNombre], ['Teléfono', o.vehiculo.clienteTelefono], ...delCarro(o),
    ['Kilometraje', o.kilometraje === null ? '' : km(o.kilometraje)], ['Combustible', o.combustible === null ? '' : COMBUSTIBLE[o.combustible]],
  ])}
<div class="puntos">${o.checklist.map((c, i) => `<div><span>${i + 1}. ${esc(c.nombre)}${c.nota ? ` <i>(${esc(c.nota)})</i>` : ''}</span><span class="${c.estado === 'detalle' ? 'mal' : ''}">${marca[c.estado]}</span></div>`).join('')}</div>
<div class="dos" style="margin-top:8px"><div class="mapa"><img src="${d.carro}">${o.golpes.map((g, i) => `<i style="left:${g.x * 100}%;top:${g.y * 100}%;background:${GOLPES.find((x) => x.id === g.tipo)!.color}">${i + 1}</i>`).join('')}</div>
<div><b>Golpes y rayones al recibirlo</b>${o.golpes.length ? `<ol style="margin:2px 0;padding-left:16px">${o.golpes.map((g) => `<li>${GOLPES.find((x) => x.id === g.tipo)!.nombre}, ${zonaGolpe(g.x, g.y).toLowerCase()}${g.nota ? `: ${esc(g.nota)}` : ''}</li>`).join('')}</ol>` : '<br>Sin daños marcados.'}
${cuadro('Observaciones del vehículo', o.observaciones)}${cuadro('Documentos y/o pertenencias dentro del vehículo', o.pertenencias)}</div></div>
<p><b>Observaciones:</b> ${NOTA_CHECKLIST}</p>${firmas(o, 'checklist')}`);
}

function orden(d: Datos) {
  const o = d.orden;
  const items = d.ventas.flatMap((v) => v.items);
  const de = (id: string | null) => d.productos.find((p) => p.id === id);
  const productos = items.filter((i) => i.productoId && !de(i.productoId)?.esServicio);
  const servicios = items.filter((i) => !productos.includes(i));
  const total = d.ventas.reduce((s, v) => s + v.total, 0);
  const abono = d.ventas.flatMap((v) => v.pagos).reduce((s, p) => s + p.monto, 0);
  const pagos = [...new Set(d.ventas.flatMap((v) => v.pagos).map(nombrePago))].join(', ');
  return hoja(d, 'Orden de trabajo', numeroOrden(o.numero), `
${campos([
    ['Fecha', fecha(o.creado)], ['Hora inicio', hora(o, ['en_proceso'])], ['Hora final', hora(o, ['listo', 'entregado'])],
    ['Nombre', o.vehiculo.clienteNombre], ['NIT', o.vehiculo.clienteNit || 'CF'], ['Teléfono', o.vehiculo.clienteTelefono],
    ['Dirección', o.vehiculo.clienteDireccion], ...delCarro(o),
    ['Técnico 1', o.tecnico], ['Técnico 2', o.tecnico2], ['Vendedor', o.vendedor], ...(pagos ? [['Forma de pago', pagos] as [string, string]] : []),
  ])}
${productos.length ? `<h2>Productos</h2>${tabla(['Cant.', 'Producto', 'Código', 'Precio'], productos.map((i) => [i.cantidad, i.nombre, de(i.productoId)?.codigo, quetzales(i.precio * i.cantidad)]))}` : ''}
${items.length && !servicios.length ? '' : `<h2>Servicios</h2>${items.length
    ? tabla(['Cant.', 'Servicio', 'Precio'], servicios.map((i) => [i.cantidad, i.nombre, quetzales(i.precio * i.cantidad)]))
    : tabla(['Servicio'], o.trabajos.map((t) => [t.nombre]))}`}
${d.ventas.length ? `<table class="total">${[
    ...(d.ventas.some((v) => v.descuento) ? [['Descuento', d.ventas.reduce((s, v) => s + v.descuento, 0)] as const] : []),
    ['Abono', abono] as const, ['Saldo', total - abono] as const, ['Total', total] as const,
  ].map(([k, v]) => `<tr><th>${k}</th><td>${quetzales(v)}</td></tr>`).join('')}</table>` : ''}
<p class="rojo">${SIN_CAMBIOS.toUpperCase()}</p>
${o.descripcion ? cuadro('Notas', o.descripcion) : ''}${cuadro('Observaciones del vehículo', o.observaciones)}
<div class="cuadro"><b>Calificación por el cliente</b><br>${CALIFICACIONES.map((c) => `${o.calificacion === c.id ? '☒' : '☐'} ${c.nombre}`).join(' &nbsp;&nbsp;&nbsp; ')}</div>
<p><b>Fecha de entrega:</b> ${hora(o, ['entregado']) || (o.entregaEstimada ? `${fecha(o.entregaEstimada)} (estimada)` : '')}</p><p>${NOTA_ORDEN}</p>${firmas(o, 'orden')}`);
}

function garantia(d: Datos) {
  const o = d.orden;
  const g = o.garantia!;
  return hoja(d, 'Términos y condiciones de garantía', numeroGarantia(g.numero), `
<p><b>Por este medio la empresa Luxtor Guatemala S.A. otorga la presente garantía:</b></p>
${campos([
    ['Nombre', o.vehiculo.clienteNombre], ['Fecha', fecha(g.fecha)], ['Orden de trabajo', numeroOrden(o.numero)], ...delCarro(o),
    ['No. factura', g.factura], ['No. sticker', g.sticker], ['No. marchamo', g.marchamo], ['Sellos', g.sellos],
  ])}
<h2>Esta garantía tiene validez en lo siguiente:</h2>
${tabla(['Cant.', 'Producto', 'Tiempo', 'Vence'], g.productos.map((p) => [p.cantidad, p.nombre, tiempo(p.meses), fecha(sumarMeses(g.fecha, p.meses))]))}
<h2>La garantía no cubre en las siguientes situaciones:</h2>${lista(NO_CUBRE)}
<h2>Proceso de validación de la garantía:</h2>${lista(VALIDACION)}
<p class="rojo">${AL_VENCER}</p>${firmas(o, 'garantia')}`);
}

export const crearDocumento = (tipo: Documento, d: Datos) => ({ checklist, orden, garantia })[tipo](d);
