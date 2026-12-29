import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { ganancia, numeroVenta, PERIODOS, porForma, quetzales, rango, saldo, suma, type Periodo } from '../../lib/dinero';
import { repo } from '../../lib/repo';
import { useSesion } from '../../lib/sesion';
import type { Venta } from '../../lib/tipos';
import { fechaHora, useCarga } from '../../lib/util';
import { Boton, Cargando, Chip, Chips, Pantalla, T, Tarjeta, Vacio } from '../../ui/base';
import { C } from '../../ui/tema';

type Vista = Periodo | 'deben';

export default function Ventas() {
  const admin = useSesion().perfil?.rol === 'admin';
  const [vista, setVista] = useState<Vista>('hoy');
  const { datos, error, cargando, recargar } = useCarga(async () => {
    if (vista === 'deben') return { vista, ventas: await repo.ventas({ conSaldo: true }), cobros: [] };
    const { desde, hasta } = rango(vista);
    const [ventas, cobros] = await Promise.all([repo.ventas({ desde, hasta }), repo.cobros(desde, hasta)]);
    return { vista, ventas, cobros };
  }, vista);
  const d = datos?.vista === vista ? datos : null;
  const validas = d?.ventas.filter((v) => !v.anulada) ?? [];
  const g = ganancia(validas);

  return (
    <Pantalla conTabs titulo="Ventas" error={error} cargando={cargando} onRecargar={recargar}>
      <Boton titulo="Nueva venta" icono="add" onPress={() => router.push('/nueva-venta')} />
      <Chips>
        {[...PERIODOS, { id: 'deben' as const, nombre: 'Por cobrar' }].map((p) => <Chip key={p.id} titulo={p.nombre} activo={vista === p.id} onPress={() => setVista(p.id)} />)}
      </Chips>
      {!d && !error ? <Cargando /> : null}
      {d ? (
        <Tarjeta>
          <Linea a={vista === 'deben' ? 'Total por cobrar' : `Vendido (${validas.length})`} b={quetzales(suma(validas.map((v) => (vista === 'deben' ? saldo(v) : v.total))))} grande />
          {vista !== 'deben' ? (
            <>
              {admin ? <Linea a="Ganancia estimada" b={quetzales(g.total)} /> : null}
              {admin && g.sinCosto ? <T v="suave">No incluye {g.sinCosto} {g.sinCosto === 1 ? 'pieza que no tiene' : 'piezas que no tienen'} costo guardado.</T> : null}
              <T v="fuerte" style={{ paddingTop: 6 }}>Dinero recibido</T>
              {porForma(d.cobros).map((m) => <Linea key={m.nombre} a={m.nombre} b={quetzales(m.total)} />)}
              {d.cobros.length ? <Linea a="Total recibido" b={quetzales(suma(d.cobros.map((c) => c.monto)))} /> : <T v="suave">Nada todavía.</T>}
            </>
          ) : null}
        </Tarjeta>
      ) : null}
      {d?.ventas.length === 0 ? <Vacio icono="cash-outline" titulo={vista === 'deben' ? 'Nadie debe' : 'No hay ventas en este periodo'} /> : null}
      {d?.ventas.map((v) => <TarjetaVenta key={v.id} v={v} />)}
    </Pantalla>
  );
}

function TarjetaVenta({ v }: { v: Venta }) {
  return (
    <Tarjeta etiqueta={`Venta ${numeroVenta(v.numero)}`} onPress={() => router.push(`/venta/${v.id}`)}>
      <Linea a={v.clienteNombre || 'Consumidor final'} b={quetzales(v.total)} tachado={!!v.anulada} />
      <T v="suave" numberOfLines={2}>{v.items.map((i) => (i.cantidad > 1 ? `${i.cantidad} ${i.nombre}` : i.nombre)).join(', ')}</T>
      <T v="suave">{numeroVenta(v.numero)} · {fechaHora(v.creado)}{v.anulada ? ' · Anulada' : ''}</T>
      {saldo(v) > 0 ? <T style={{ color: C.ambar }}>Debe {quetzales(saldo(v))}</T> : null}
    </Tarjeta>
  );
}

const Linea = ({ a, b, grande, tachado }: { a: string; b: string; grande?: boolean; tachado?: boolean }) => (
  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
    <T v={grande ? 'seccion' : 'normal'} style={{ flexShrink: 1 }}>{a}</T>
    <T v={grande ? 'titulo' : 'fuerte'} style={tachado ? { textDecorationLine: 'line-through', color: C.suave } : undefined}>{b}</T>
  </View>
);
