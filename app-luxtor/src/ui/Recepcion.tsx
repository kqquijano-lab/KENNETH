import { useState } from 'react';
import { View } from 'react-native';
import { CALIFICACIONES, COMBUSTIBLE } from '../lib/formularios';
import { repo } from '../lib/repo';
import { esOficina, useSesion } from '../lib/sesion';
import type { Calificacion, OrdenDetalle, Responsables } from '../lib/tipos';
import { avisar, entero, km, useCarga, type Guardar } from '../lib/util';
import { Boton, Campo, Chip, Chips, T, Tarjeta } from './base';
import { C } from './tema';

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

/** Un técnico elegido de la lista ve la orden y su ganancia en su cuenta; un nombre escrito a mano solo sale en el papel. */
export function QuienTrabaja({ orden: o, guardar }: { orden: OrdenDetalle; guardar: Guardar }) {
  const { datos: equipo, error } = useCarga(() => repo.equipo());
  const inicial: Responsables = { tecnico: o.tecnico, tecnico2: o.tecnico2, vendedor: o.vendedor, instaladorId: o.instaladorId, instalador2Id: o.instalador2Id };
  const [d, setD] = useState(inicial);
  const cambio = (Object.keys(inicial) as (keyof Responsables)[]).some((k) => (d[k] ?? '').trim() !== (inicial[k] ?? ''));
  const tecnico = (etiqueta: string, nombre: 'tecnico' | 'tecnico2', cuenta: 'instaladorId' | 'instalador2Id') => (
    <View style={{ gap: 8 }}>
      <Campo etiqueta={etiqueta} value={d[nombre]} onChangeText={(x) => setD((y) => ({ ...y, [nombre]: x, [cuenta]: null }))} />
      <Chips>
        {equipo?.filter((e) => e.rol === 'tecnico' || e.id === d[cuenta]).map((e) => (
          <Chip key={e.id} titulo={e.nombre || e.email} activo={d[cuenta] === e.id}
            onPress={() => setD((y) => (y[cuenta] === e.id ? { ...y, [nombre]: '', [cuenta]: null } : { ...y, [nombre]: e.nombre || e.email, [cuenta]: e.id }))} />
        ))}
      </Chips>
      {d[nombre].trim() && !d[cuenta] ? <T v="suave" style={{ color: C.ambar }}>Elige su nombre de la lista para que vea esta orden y su ganancia.</T> : null}
    </View>
  );
  const enviar = () => {
    if (d.instaladorId && d.instaladorId === d.instalador2Id) return avisar('Revisa los técnicos', 'El técnico 1 y el técnico 2 deben ser personas distintas.');
    guardar(() => repo.guardarOrden(o.id, { ...d, tecnico: d.tecnico.trim(), tecnico2: d.tecnico2.trim(), vendedor: d.vendedor.trim() }));
  };
  return (
    <Tarjeta>
      <T v="seccion">Quién trabaja este carro</T>
      {error ? <T>{error}</T> : null}
      {equipo && !equipo.some((e) => e.rol === 'tecnico') ? <T v="suave">Todavía no hay técnicos con cuenta. Se agregan en Cuenta, Administrar equipo.</T> : null}
      {tecnico('Técnico asignado 1', 'tecnico', 'instaladorId')}
      {tecnico('Técnico asignado 2', 'tecnico2', 'instalador2Id')}
      <Campo etiqueta="Vendedor asignado" value={d.vendedor} onChangeText={(vendedor) => setD((y) => ({ ...y, vendedor }))} />
      <Chips>
        {equipo?.filter((e) => e.rol !== 'tecnico' && e.nombre).map((e) => <Chip key={e.id} titulo={e.nombre} activo={d.vendedor === e.nombre} onPress={() => setD((y) => ({ ...y, vendedor: y.vendedor === e.nombre ? '' : e.nombre }))} />)}
      </Chips>
      {cambio ? <Boton titulo="Guardar responsables" onPress={enviar} /> : null}
    </Tarjeta>
  );
}

export const nombreCalificacion = (c: Calificacion) => CALIFICACIONES.find((x) => x.id === c)!.nombre;

/** Elegir una calificación y escribir un comentario. */
export function FormularioCalificacion({ inicial, nota: notaInicial, onEnviar, ocupado }: {
  inicial: Calificacion | null; nota: string; onEnviar: (c: Calificacion, nota: string) => void; ocupado?: boolean;
}) {
  const [c, setC] = useState(inicial);
  const [nota, setNota] = useState(notaInicial);
  return (
    <>
      <Chips>{CALIFICACIONES.map((x) => <Chip key={x.id} titulo={x.nombre} activo={c === x.id} onPress={() => setC(x.id)} />)}</Chips>
      <Campo etiqueta="Observaciones" placeholder="Opcional" value={nota} onChangeText={setNota} multiline maxLength={500} />
      <Boton titulo="Guardar calificación" ocupado={ocupado} desactivado={!c || (c === inicial && nota.trim() === notaInicial)} onPress={() => onEnviar(c!, nota.trim())} />
    </>
  );
}

/** Aparece cuando el carro está listo, para el cliente o en el mostrador. */
export function Calificar({ orden: o, guardar }: { orden: OrdenDetalle; guardar: Guardar }) {
  const { perfil } = useSesion();
  if (!['listo', 'entregado'].includes(o.estado)) return null;
  const puede = perfil?.rol === 'cliente' || (esOficina(perfil) && o.calificacionOrigen !== 'cliente' && ![o.instaladorId, o.instalador2Id].includes(perfil!.id));
  if (!puede && !o.calificacion) return null;
  return (
    <Tarjeta>
      <T v="seccion">Calificación del cliente</T>
      {puede ? <FormularioCalificacion key={o.calificacion} inicial={o.calificacion} nota={o.calificacionNota} onEnviar={(c, nota) => guardar(() => repo.calificar(o.id, c, nota))} /> : (
        <>
          <T v="fuerte">{nombreCalificacion(o.calificacion!)}</T>
          {o.calificacionNota ? <T>{o.calificacionNota}</T> : null}
          <T v="suave">{o.calificacionOrigen === 'cliente' ? 'La puso el cliente.' : 'La anotó el taller.'}</T>
        </>
      )}
    </Tarjeta>
  );
}
