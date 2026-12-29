import { useState } from 'react';
import { CALIFICACIONES, COMBUSTIBLE } from '../lib/formularios';
import { repo } from '../lib/repo';
import type { OrdenDetalle, Responsables } from '../lib/tipos';
import { entero, km, useCarga, type Guardar } from '../lib/util';
import { Boton, Campo, Chip, Chips, T, Tarjeta } from './base';

/** Cómo entró el carro. `onSucio` avisa si hay cambios sin guardar. */
export function Recepcion({ orden: o, editable, guardar, onSucio }: { orden: OrdenDetalle; editable: boolean; guardar: Guardar; onSucio: (s: boolean) => void }) {
  const inicial = { cono: o.cono, combustible: o.combustible, observaciones: o.observaciones, pertenencias: o.pertenencias, kilometraje: o.kilometraje === null ? '' : String(o.kilometraje) };
  const [d, setD] = useState(inicial);
  const [sucio, setSucio] = useState(false);
  const pon = (x: Partial<typeof d>) => { setD((y) => ({ ...y, ...x })); setSucio(true); onSucio(true); };

  if (!editable) {
    const filas = [
      ['No. de cono', o.cono], ['Combustible', o.combustible === null ? '' : COMBUSTIBLE[o.combustible]], ['Kilometraje', o.kilometraje === null ? '' : km(o.kilometraje)],
      ['Documentos y pertenencias', o.pertenencias], ['Observaciones del vehículo', o.observaciones],
    ].filter(([, v]) => v);
    return filas.length ? <Tarjeta><T v="seccion">Al recibirlo</T>{filas.map(([k, v]) => <T key={k}>{k}: {v}</T>)}</Tarjeta> : null;
  }
  const enviar = async () => {
    if (await guardar(() => repo.guardarOrden(o.id, { ...d, cono: d.cono.trim(), observaciones: d.observaciones.trim(), pertenencias: d.pertenencias.trim(), kilometraje: entero(d.kilometraje) }))) {
      setSucio(false);
      onSucio(false);
    }
  };
  return (
    <Tarjeta>
      <T v="seccion">Al recibirlo</T>
      <Campo etiqueta="No. de cono" value={d.cono} onChangeText={(cono) => pon({ cono })} />
      <Campo etiqueta="Kilometraje al ingresar" placeholder="85000" value={d.kilometraje} onChangeText={(kilometraje) => pon({ kilometraje })} keyboardType="number-pad" maxLength={7} />
      <T>Combustible</T>
      <Chips>{COMBUSTIBLE.map((n, i) => <Chip key={n} titulo={n} activo={d.combustible === i} onPress={() => pon({ combustible: d.combustible === i ? null : i })} />)}</Chips>
      <Campo etiqueta="Documentos y pertenencias dentro del vehículo" placeholder="Tarjeta de circulación, llanta de repuesto, lentes" value={d.pertenencias} onChangeText={(pertenencias) => pon({ pertenencias })} multiline />
      <Campo etiqueta="Observaciones del vehículo" value={d.observaciones} onChangeText={(observaciones) => pon({ observaciones })} multiline />
      {sucio ? <Boton titulo="Guardar datos de recepción" onPress={enviar} /> : null}
    </Tarjeta>
  );
}

const PUESTOS: { id: keyof Responsables; nombre: string }[] = [
  { id: 'tecnico', nombre: 'Técnico asignado 1' },
  { id: 'tecnico2', nombre: 'Técnico asignado 2' },
  { id: 'vendedor', nombre: 'Vendedor asignado' },
];

export function QuienTrabaja({ orden: o, guardar }: { orden: OrdenDetalle; guardar: Guardar }) {
  const { datos: equipo } = useCarga(() => repo.equipo());
  const [d, setD] = useState<Responsables>({ tecnico: o.tecnico, tecnico2: o.tecnico2, vendedor: o.vendedor });
  const cambio = PUESTOS.some((p) => d[p.id].trim() !== o[p.id]);
  const nombres = [...new Set(equipo?.map((e) => e.nombre).filter(Boolean))];
  return (
    <Tarjeta>
      <T v="seccion">Quién trabaja este carro</T>
      {PUESTOS.map((p) => (
        <Tarjeta key={p.id} style={{ padding: 0, borderWidth: 0 }}>
          <Campo etiqueta={p.nombre} value={d[p.id]} onChangeText={(x) => setD((y) => ({ ...y, [p.id]: x }))} />
          <Chips>{nombres.map((n) => <Chip key={n} titulo={n} activo={d[p.id] === n} onPress={() => setD((y) => ({ ...y, [p.id]: y[p.id] === n ? '' : n }))} />)}</Chips>
        </Tarjeta>
      ))}
      {cambio ? <Boton titulo="Guardar responsables" onPress={() => guardar(() => repo.guardarOrden(o.id, { tecnico: d.tecnico.trim(), tecnico2: d.tecnico2.trim(), vendedor: d.vendedor.trim() }))} /> : null}
    </Tarjeta>
  );
}

/** Aparece cuando el carro está listo, para el cliente o en el mostrador. */
export function Calificar({ orden: o, guardar }: { orden: OrdenDetalle; guardar: Guardar }) {
  if (!['listo', 'entregado'].includes(o.estado)) return null;
  return (
    <Tarjeta>
      <T v="seccion">Calificación del cliente</T>
      <Chips>{CALIFICACIONES.map((c) => <Chip key={c.id} titulo={c.nombre} activo={o.calificacion === c.id} onPress={() => guardar(() => repo.calificar(o.id, c.id))} />)}</Chips>
    </Tarjeta>
  );
}
