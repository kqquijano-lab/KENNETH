import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { ganancia, inicioDia, quetzales, rango, saldo, suma, vendeEnQuetzales } from '../../lib/dinero';
import { useSesion } from '../../lib/sesion';
import { ESTADOS } from '../../lib/catalogo';
import { revisionesPendientes, textoProxima } from '../../lib/mensajes';
import { repo } from '../../lib/repo';
import type { Orden, Venta } from '../../lib/tipos';
import { enDias, fecha, useCarga } from '../../lib/util';
import { Boton, Cargando, Etiqueta, nombreCarro, Pantalla, Placa, T, Tarjeta } from '../../ui/base';
import { C, colorEstado } from '../../ui/tema';

const MAXIMO = 6;

/** Resumen del negocio para jefatura: cómo va el taller hoy. */
export default function Panel() {
  const { datos, error, cargando, recargar } = useCarga(async () => {
    const [ordenes, vehiculos, sucursales, ventas, deben] = await Promise.all([
      repo.ordenes(), repo.vehiculos(), repo.sucursales(), repo.ventas(rango('mes')), repo.ventas({ conSaldo: true }),
    ]);
    return { ordenes, vehiculos, sucursales, ventas: ventas.filter((v) => !v.anulada), deben };
  });
  return (
    <Pantalla conTabs ancha titulo="Panel" error={error} cargando={cargando} onRecargar={recargar}>
      {datos ? <Contenido {...datos} /> : !error ? <Cargando /> : null}
    </Pantalla>
  );
}

function Contenido({ ordenes, vehiculos, sucursales, ventas, deben }: {
  ventas: Venta[]; deben: Venta[];
  ordenes: Orden[]; vehiculos: { id: string }[]; sucursales: { id: string; nombre: string }[];
}) {
  const admin = useSesion().perfil?.rol === 'admin';
  const vendido = (l: Venta[]) => suma(l.map((v) => v.total));
  const vendidoMes = vendido(ventas);
  const inicioHoy = inicioDia().toISOString();
  const hoy = enDias(0);
  const enTaller = ordenes.filter((o) => o.estado !== 'entregado');
  const listas = enTaller.filter((o) => o.estado === 'listo');
  const atrasadas = enTaller
    .filter((o) => o.estado !== 'listo' && o.entregaEstimada && o.entregaEstimada < hoy)
    .sort((a, b) => a.entregaEstimada!.localeCompare(b.entregaEstimada!));
  const mes = new Date();
  const delMes = ordenes.filter((o) => {
    const d = new Date(o.creado);
    return d.getMonth() === mes.getMonth() && d.getFullYear() === mes.getFullYear();
  });
  const revisiones = revisionesPendientes(ordenes);

  return (
    <>
      {admin ? <Boton titulo="Técnicos: instalaciones y ganancias" tipo="linea" icono="wallet-outline" onPress={() => router.push('/personal/tecnicos')} /> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        <Cifra n={quetzales(vendido(ventas.filter((v) => new Date(v.creado).toISOString() >= inicioHoy)))} texto="Vendido hoy" color={C.ambar} />
        <Cifra n={quetzales(vendidoMes)} texto="Vendido este mes" />
        {admin ? <Cifra n={quetzales(ganancia(ventas).total)} texto="Ganancia estimada del mes" color={C.verde} /> : null}
        <Cifra n={quetzales(suma(deben.map(saldo)))} texto="Por cobrar" />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        <Cifra n={enTaller.length} texto="Carros en taller" />
        <Cifra n={listas.length} texto="Listos para entregar" color={C.verde} />
        <Cifra n={atrasadas.length} texto="Con entrega atrasada" color={atrasadas.length ? C.rojo : C.texto} />
        <Cifra n={delMes.length} texto="Órdenes este mes" />
        <Cifra n={vehiculos.length} texto="Vehículos registrados" />
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
        <Seccion titulo="En qué etapa están">
          {ESTADOS.filter((e) => e.id !== 'entregado').map((e) => (
            <Barra key={e.id} nombre={e.nombre} n={enTaller.filter((o) => o.estado === e.id).length} total={enTaller.length} color={colorEstado[e.id]} />
          ))}
        </Seccion>
        <Seccion titulo="Carros en taller por sucursal">
          {sucursales.map((s) => (
            <Barra key={s.id} nombre={s.nombre} n={enTaller.filter((o) => o.sucursalId === s.id).length} total={enTaller.length} color={C.ambar} />
          ))}
        </Seccion>
        <Seccion titulo="Ventas del mes por sucursal">
          {sucursales.filter(vendeEnQuetzales).map((s) => {
            const n = vendido(ventas.filter((v) => v.sucursalId === s.id));
            return <Barra key={s.id} nombre={s.nombre} n={n} etiqueta={quetzales(n)} total={vendidoMes} color={C.acentoClaro} />;
          })}
        </Seccion>
        <Seccion titulo="Entregas atrasadas">
          {atrasadas.length ? atrasadas.slice(0, MAXIMO).map((o) => <Fila key={o.id} o={o} detalle={`Era para el ${fecha(o.entregaEstimada!)}`} />)
            : <T v="suave">Ninguna. Todo va a tiempo.</T>}
          {atrasadas.length > MAXIMO ? <T v="suave">Y {atrasadas.length - MAXIMO} más.</T> : null}
        </Seccion>
        <Seccion titulo="Próximas revisiones">
          {revisiones.length ? revisiones.slice(0, MAXIMO).map((o) => <Fila key={o.id} o={o} detalle={textoProxima(o)} />)
            : <T v="suave">No hay revisiones programadas.</T>}
          {revisiones.length ? <Boton titulo={`Ver todas (${revisiones.length})`} tipo="linea" onPress={() => router.push('/revisiones')} /> : null}
        </Seccion>
      </View>
    </>
  );
}

function Cifra({ n, texto, color = C.texto }: { n: number | string; texto: string; color?: string }) {
  return (
    <Tarjeta style={{ flexGrow: 1, flexBasis: typeof n === 'string' ? 170 : 140, gap: 2 }}>
      <T style={{ fontSize: typeof n === 'string' ? 24 : 32, lineHeight: 42, color }} v="titulo">{n}</T>
      <T v="suave">{texto}</T>
    </Tarjeta>
  );
}

const Seccion = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
  <Tarjeta style={{ flexGrow: 1, flexBasis: 300, gap: 12 }}>
    <T v="seccion">{titulo}</T>
    {children}
  </Tarjeta>
);

function Barra({ nombre, n, total, color, etiqueta = String(n) }: { etiqueta?: string; nombre: string; n: number; total: number; color: string }) {
  return (
    <View style={{ gap: 5 }} accessible accessibilityLabel={`${nombre}: ${etiqueta}`}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <T>{nombre}</T>
        <T v="fuerte">{etiqueta}</T>
      </View>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: C.campo }}>
        <View style={{ height: 8, borderRadius: 4, backgroundColor: color, width: `${total ? (n / total) * 100 : 0}%` }} />
      </View>
    </View>
  );
}

function Fila({ o, detalle }: { o: Orden; detalle: string }) {
  return (
    <Tarjeta etiqueta={`${nombreCarro(o.vehiculo)}, ${detalle}`} style={{ backgroundColor: C.campo, padding: 12, gap: 4 }} onPress={() => router.push(`/orden/${o.id}`)}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <T v="fuerte" style={{ flexShrink: 1 }}>{nombreCarro(o.vehiculo)}</T>
        <Placa>{o.vehiculo.placa}</Placa>
      </View>
      <T v="suave">{detalle}</T>
      <Etiqueta estado={o.estado} />
    </Tarjeta>
  );
}
