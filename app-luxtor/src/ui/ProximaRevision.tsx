import { useState } from 'react';
import { textoProxima } from '../lib/mensajes';
import { repo } from '../lib/repo';
import type { OrdenDetalle } from '../lib/tipos';
import { avisar, enMeses, entero, fecha, type Guardar } from '../lib/util';
import { Boton, Campo, Chip, Chips, T, Tarjeta } from './base';

const PLAZOS = [
  { meses: 1, nombre: '1 mes' },
  { meses: 3, nombre: '3 meses' },
  { meses: 6, nombre: '6 meses' },
  { meses: 12, nombre: '1 año' },
];

export function ProximaRevision({ orden: o, editable, ocupado, guardar }: {
  orden: OrdenDetalle; editable: boolean; ocupado: boolean; guardar: Guardar;
}) {
  const [kilometraje, setKilometraje] = useState(o.kilometraje === null ? '' : String(o.kilometraje));
  const [proximaKm, setProximaKm] = useState(o.proximaKm === null ? '' : String(o.proximaKm));
  const [proximaFecha, setProximaFecha] = useState(o.proximaFecha);
  const [nota, setNota] = useState(o.proximaNota);
  const texto = textoProxima(o);

  if (!editable) {
    return texto ? (
      <Tarjeta>
        <T v="seccion">Próxima revisión</T>
        <T>{texto}</T>
        {o.proximaNota ? <T v="suave">{o.proximaNota}</T> : null}
      </Tarjeta>
    ) : null;
  }

  const enviar = async () => {
    const d = { kilometraje: entero(kilometraje), proximaKm: entero(proximaKm), proximaFecha, proximaNota: nota.trim() };
    if (d.kilometraje !== null && d.proximaKm !== null && d.proximaKm <= d.kilometraje) {
      return avisar('Revisa el kilometraje', 'La próxima revisión debe ser a más kilómetros que los actuales.');
    }
    if (await guardar(() => repo.guardarRevision(o.id, d))) avisar('Guardado', 'El cliente ya puede verlo en la app.');
  };

  return (
    <Tarjeta>
      <T v="seccion">Próxima revisión</T>
      <Chips>
        {PLAZOS.map((p) => {
          const f = enMeses(p.meses);
          return <Chip key={p.meses} titulo={p.nombre} activo={proximaFecha === f} onPress={() => setProximaFecha(proximaFecha === f ? null : f)} />;
        })}
      </Chips>
      <T v="suave">{proximaFecha ? `Fecha: ${fecha(proximaFecha)}` : 'Sin fecha.'}</T>
      <Campo etiqueta="Qué se revisa" placeholder="Alinear luces, garantía" value={nota} onChangeText={setNota} />
      <Campo etiqueta="Kilometraje actual" placeholder="85000" value={kilometraje} onChangeText={setKilometraje} keyboardType="number-pad" maxLength={7} />
      <Campo etiqueta="Próxima a los (km)" placeholder="Opcional" value={proximaKm} onChangeText={setProximaKm} keyboardType="number-pad" maxLength={7} />
      <Boton titulo="Guardar revisión" tipo="linea" onPress={enviar} ocupado={ocupado} />
    </Tarjeta>
  );
}
