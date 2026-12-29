import { useState } from 'react';
import { View } from 'react-native';
import { monto, quetzales, suma } from '../lib/dinero';
import { repo } from '../lib/repo';
import { useSesion } from '../lib/sesion';
import type { OrdenDetalle } from '../lib/tipos';
import { avisar, confirmar, entero, useCarga, type Guardar } from '../lib/util';
import { Boton, Campo, Chip, Chips, T, Tarjeta } from './base';

/** Lo que gastó el técnico en este trabajo. Solo lo ve el equipo. */
export function Insumos({ orden: o, guardar }: { orden: OrdenDetalle; guardar: Guardar }) {
  const yo = useSesion().perfil!.id;
  const { datos, error, recargar } = useCarga(() => repo.insumos({ ordenId: o.id }), o.id);
  const [abierto, setAbierto] = useState(false);
  const [d, setD] = useState({ nombre: '', cantidad: '1', costo: '' });
  const tecnicos = [{ id: o.instaladorId, nombre: o.tecnico }, { id: o.instalador2Id, nombre: o.tecnico2 }].filter((t) => t.id);
  const [elegido, setElegido] = useState<string | null>(null);
  const tecnicoId = elegido ?? tecnicos.find((t) => t.id === yo)?.id ?? tecnicos[0]?.id ?? null;

  const anotar = async () => {
    const costo = monto(d.costo);
    const cantidad = entero(d.cantidad);
    if (!d.nombre.trim() || costo === null || !cantidad) return avisar('Faltan datos', 'Escribe qué se usó, cuánto y lo que vale cada uno.');
    if (await guardar(() => repo.anotarInsumo(o.id, { tecnicoId, nombre: d.nombre.trim(), cantidad, costo }))) {
      setD({ nombre: '', cantidad: '1', costo: '' });
      recargar();
    }
  };
  const quitar = async (id: string, nombre: string) => {
    if (await confirmar('Quitar insumo', nombre, 'Quitar') && await guardar(() => repo.quitarInsumo(id))) recargar();
  };
  return (
    <Tarjeta>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <T v="seccion">Insumos usados</T>
        <T v="fuerte">{quetzales(suma(datos?.map((i) => i.cantidad * i.costo) ?? []))}</T>
      </View>
      {error ? <T>{error}</T> : null}
      {datos?.map((i) => (
        <View key={i.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <T style={{ flex: 1 }}>{i.cantidad} × {i.nombre}: {quetzales(i.cantidad * i.costo)}</T>
          <Boton titulo="Quitar" tipo="linea" style={{ minHeight: 40, paddingVertical: 6 }} onPress={() => quitar(i.id, i.nombre)} />
        </View>
      ))}
      {abierto ? (
        <>
          <Campo etiqueta="Qué se usó" placeholder="Cinta, cable, terminales" value={d.nombre} onChangeText={(nombre) => setD({ ...d, nombre })} />
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}><Campo etiqueta="Cantidad usada" value={d.cantidad} onChangeText={(cantidad) => setD({ ...d, cantidad })} keyboardType="number-pad" maxLength={4} /></View>
            <View style={{ flex: 1 }}><Campo etiqueta="Vale cada uno (Q)" value={d.costo} onChangeText={(costo) => setD({ ...d, costo })} keyboardType="decimal-pad" /></View>
          </View>
          {tecnicos.length > 1 ? <Chips>{tecnicos.map((t) => <Chip key={t.id} titulo={t.nombre} activo={tecnicoId === t.id} onPress={() => setElegido(t.id)} />)}</Chips> : null}
          <Boton titulo="Guardar insumo" onPress={anotar} />
        </>
      ) : <Boton titulo="Anotar insumo" tipo="linea" icono="add" onPress={() => setAbierto(true)} />}
    </Tarjeta>
  );
}
