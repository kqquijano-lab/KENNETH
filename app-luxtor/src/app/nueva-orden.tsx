import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { SERVICIOS } from '../lib/catalogo';
import { repo } from '../lib/repo';
import { avisar, enDias, entero, useAccion, useCarga } from '../lib/util';
import { Boton, Campo, Chip, Chips, nombreCarro, Pantalla, Placa, T, Tarjeta } from '../ui/base';

const PLAZOS = [
  { dias: 0, nombre: 'Hoy' },
  { dias: 1, nombre: 'Mañana' },
  { dias: 2, nombre: '2 días' },
  { dias: 3, nombre: '3 días' },
  { dias: 7, nombre: '1 semana' },
  { dias: 14, nombre: '2 semanas' },
];

export default function NuevaOrden() {
  const { vehiculo } = useLocalSearchParams<{ vehiculo: string }>();
  const { datos, error, recargar } = useCarga(async () => {
    const [v, sucursales] = await Promise.all([repo.vehiculo(vehiculo), repo.sucursales()]);
    return { v, sucursales };
  }, vehiculo);
  const [trabajos, setTrabajos] = useState<string[]>([]);
  const [otro, setOtro] = useState('');
  const [sucursal, setSucursal] = useState('');
  const [kilometros, setKilometros] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [dias, setDias] = useState<number | null>(null);
  const { ocupado, correr } = useAccion();

  const crear = () => {
    const todos = [...trabajos, ...otro.split(',').map((t) => t.trim()).filter(Boolean)];
    if (!todos.length) return avisar('Falta el trabajo', 'Elige al menos un servicio o escribe la modificación.');
    if (!sucursal) return avisar('Falta la sucursal', 'Elige dónde está el carro.');
    correr(async () => {
      const id = await repo.crearOrden({
        vehiculoId: vehiculo,
        sucursalId: sucursal,
        titulo: todos.length > 3 ? `${todos.slice(0, 2).join(', ')} y ${todos.length - 2} más` : todos.join(', '),
        descripcion: descripcion.trim(),
        entregaEstimada: dias === null ? null : enDias(dias),
        kilometraje: entero(kilometros),
        trabajos: todos,
      });
      router.replace(`/orden/${id}`);
    });
  };

  return (
    <Pantalla error={error} onRecargar={recargar}>
      {datos ? (
        <Tarjeta style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <T v="fuerte" style={{ flexShrink: 1 }}>{nombreCarro(datos.v)}</T>
          <Placa>{datos.v.placa}</Placa>
        </Tarjeta>
      ) : null}
      <T v="seccion">Modificaciones</T>
      <Chips>
        {SERVICIOS.map((s) => (
          <Chip key={s} titulo={s} activo={trabajos.includes(s)} onPress={() => setTrabajos((t) => (t.includes(s) ? t.filter((x) => x !== s) : [...t, s]))} />
        ))}
      </Chips>
      <Campo etiqueta="Otras modificaciones" placeholder="Separadas por coma" value={otro} onChangeText={setOtro} />
      <Campo etiqueta="Notas para el cliente" value={descripcion} onChangeText={setDescripcion} multiline ayuda="El cliente puede leer esto." />
      <Campo etiqueta="Kilometraje (opcional)" placeholder="85000" value={kilometros} onChangeText={setKilometros} keyboardType="number-pad" maxLength={7} />
      <T v="seccion">Sucursal</T>
      <Chips>
        {datos?.sucursales.map((s) => <Chip key={s.id} titulo={s.nombre} activo={sucursal === s.id} onPress={() => setSucursal(s.id)} />)}
      </Chips>
      <T v="seccion">Entrega estimada</T>
      <Chips>
        {PLAZOS.map((p) => <Chip key={p.dias} titulo={p.nombre} activo={dias === p.dias} onPress={() => setDias(dias === p.dias ? null : p.dias)} />)}
      </Chips>
      <Boton titulo="Crear orden" onPress={crear} ocupado={ocupado} desactivado={!datos} />
    </Pantalla>
  );
}
