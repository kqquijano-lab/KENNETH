import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { monto, quetzales, quincena, suma } from '../../lib/dinero';
import { CALIFICACIONES } from '../../lib/formularios';
import { repo } from '../../lib/repo';
import { useSesion } from '../../lib/sesion';
import type { GananciaTecnico, Insumo } from '../../lib/tipos';
import { avisar, fecha, numeroOrden, useAccion, useCarga } from '../../lib/util';
import { Boton, Campo, Cargando, Chip, Chips, Pantalla, T, Tarjeta, Vacio } from '../../ui/base';
import { nombreCalificacion } from '../../ui/Recepcion';
import { C } from '../../ui/tema';

const QUINCENAS = ['Esta quincena', 'Quincena pasada', 'La anterior'];
const PUNTOS = { muy_buena: 4, buena: 3, regular: 2, mala: 1 };
/** Una orden con dos cobros trae dos renglones, pero es una sola instalación. */
const porOrden = (l: GananciaTecnico[]) => [...new Map(l.map((g) => [g.ordenId, g])).values()];
const promedio = (l: GananciaTecnico[]) => {
  const p = porOrden(l).flatMap((g) => (g.calificacion ? [PUNTOS[g.calificacion]] : []));
  return p.length ? p.reduce((a, b) => a + b, 0) / p.length : 0;
};

/** El técnico ve lo suyo; el administrador, a todos. */
export default function Tecnicos() {
  const perfil = useSesion().perfil!;
  const admin = perfil.rol === 'admin';
  const [n, setN] = useState(0);
  const [abierto, setAbierto] = useState<string | null>(null);
  const { desde, hasta, ultimo } = quincena(n);
  const { datos, error, cargando, recargar } = useCarga(async () => {
    const [filas, insumos, equipo] = await Promise.all([
      repo.gananciasTecnicos(desde, hasta), repo.insumos({ desde, hasta }), admin ? repo.equipo() : [perfil],
    ]);
    // Los técnicos sin trabajos también salen, en cero.
    const ids = new Map([...equipo.filter((e) => e.rol === 'tecnico').map((e) => [e.id, e.nombre || e.email] as const), ...filas.map((f) => [f.tecnicoId, f.tecnico] as const)]);
    const gente = [...ids].map(([id, nombre]) => ({ id, nombre, filas: filas.filter((f) => f.tecnicoId === id), insumos: insumos.filter((i) => i.tecnicoId === id) }));
    return { desde, gente: gente.sort((a, b) => suma(b.filas.map((f) => f.ganado)) - suma(a.filas.map((f) => f.ganado))) };
  }, desde);
  const gente = datos?.desde === desde ? datos.gente : null;
  const mejor = Math.max(0, ...(gente?.map((g) => promedio(g.filas)) ?? []));

  return (
    <Pantalla conTabs titulo={admin ? 'Técnicos' : 'Mis ganancias'} error={error} cargando={cargando} onRecargar={recargar}>
      <Chips>{QUINCENAS.map((q, i) => <Chip key={q} titulo={q} activo={n === i} onPress={() => setN(i)} />)}</Chips>
      <T v="suave">Del {fecha(desde)} al {fecha(ultimo)}</T>
      {!gente && !error ? <Cargando /> : null}
      {gente?.length === 0 ? <Vacio icono="people-outline" titulo="Todavía no hay técnicos" texto="Agrégalos en Cuenta, Administrar equipo." /> : null}
      {admin && gente && gente.length > 1 ? (
        <Tarjeta>
          <Linea a="Total para técnicos" b={quetzales(suma(gente.flatMap((g) => g.filas.map((f) => f.ganado))))} />
        </Tarjeta>
      ) : null}
      {gente?.map((g) => (
        <Tecnico key={g.id} {...g} admin={admin} mejor={admin && mejor > 0 && promedio(g.filas) === mejor}
          abierto={!admin || abierto === g.id} onAbrir={() => setAbierto(abierto === g.id ? null : g.id)} />
      ))}
      {admin ? <Porcentaje /> : null}
    </Pantalla>
  );
}

function Tecnico({ nombre, filas, insumos, admin, mejor, abierto, onAbrir }: {
  nombre: string; filas: GananciaTecnico[]; insumos: Insumo[]; admin: boolean; mejor: boolean; abierto: boolean; onAbrir: () => void;
}) {
  const ordenes = porOrden(filas);
  const instalado = suma(filas.map((f) => f.instalacion / f.tecnicos));
  const ganado = suma(filas.map((f) => f.ganado));
  const gastado = suma(insumos.map((i) => i.cantidad * i.costo));
  const votos = CALIFICACIONES.map((c) => [c.nombre, ordenes.filter((o) => o.calificacion === c.id).length] as const).filter(([, x]) => x);
  return (
    <Tarjeta>
      {admin ? <T v="seccion">{nombre}</T> : null}
      <T v="titulo" style={{ color: C.verde }}>{quetzales(ganado)}</T>
      <T v="suave">{admin ? 'Le toca al técnico' : 'Lo que has ganado'} en {ordenes.length} {ordenes.length === 1 ? 'instalación' : 'instalaciones'}</T>
      <Linea a="Total de instalaciones" b={quetzales(instalado)} />
      <Linea a="Parte de Luxtor" b={quetzales(instalado - ganado)} />
      {gastado ? <Linea a="Insumos anotados" b={quetzales(gastado)} /> : null}
      {votos.length ? <T>Calificaciones: {votos.map(([k, x]) => `${k} ${x}`).join(', ')}</T> : null}
      {mejor ? <T v="fuerte" style={{ color: C.ambar }}>Mejor calificado de la quincena</T> : null}
      {admin && filas.length ? <Boton titulo={abierto ? 'Ocultar trabajos' : `Ver trabajos de ${nombre}`} tipo="linea" onPress={onAbrir} /> : null}
      {abierto ? filas.map((f, i) => (
        <Tarjeta key={i} style={{ backgroundColor: C.campo, padding: 12, gap: 4 }} etiqueta={`Orden ${numeroOrden(f.numero)}`} onPress={() => router.push(`/orden/${f.ordenId}`)}>
          <Linea a={f.carro} b={quetzales(f.ganado)} />
          <T v="suave">{f.titulo} · {numeroOrden(f.numero)} · {fecha(f.fecha)}</T>
          {f.cobrada ? <T v="suave">{f.comision}% de {quetzales(f.instalacion)}{f.tecnicos > 1 ? `, entre ${f.tecnicos} técnicos` : ''}</T>
            : <T v="suave" style={{ color: C.ambar }}>Todavía no se ha cobrado: la ganancia aparece al registrar la venta.</T>}
          {f.cobrada && !f.instalacion ? <T v="suave" style={{ color: C.ambar }}>La venta no tiene precio de instalación.</T> : null}
          {f.calificacion ? <T>{nombreCalificacion(f.calificacion)}{f.calificacionOrigen === 'taller' ? ' (anotada por el taller)' : ''}{f.calificacionNota ? `: ${f.calificacionNota}` : ''}</T> : null}
        </Tarjeta>
      )) : null}
    </Tarjeta>
  );
}

function Porcentaje() {
  const { datos, recargar } = useCarga(repo.comision);
  const [texto, setTexto] = useState<string | null>(null);
  const { ocupado, correr } = useAccion();
  if (datos === null) return null;
  const valor = monto(texto ?? String(datos));
  const guardar = () => {
    if (valor === null || valor > 100) return avisar('Revisa el porcentaje', 'Escribe un número de 0 a 100.');
    correr(async () => { await repo.cambiarComision(valor); await recargar(); setTexto(null); });
  };
  return (
    <Tarjeta>
      <Campo etiqueta="Porcentaje para el técnico" ayuda={`Luxtor se queda con ${100 - (valor ?? 0)}%. El cambio vale para los trabajos que se terminen desde ahora.`}
        value={texto ?? String(datos)} onChangeText={setTexto} keyboardType="decimal-pad" maxLength={5} />
      {texto !== null && valor !== datos ? <Boton titulo="Guardar porcentaje" onPress={guardar} ocupado={ocupado} /> : null}
    </Tarjeta>
  );
}

const Linea = ({ a, b }: { a: string; b: string }) => (
  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
    <T style={{ flexShrink: 1 }}>{a}</T>
    <T v="fuerte">{b}</T>
  </View>
);
