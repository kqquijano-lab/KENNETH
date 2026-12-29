import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { quetzales, vendeEnQuetzales } from '../../lib/dinero';
import { repo } from '../../lib/repo';
import { useSesion } from '../../lib/sesion';
import { catalogoTienda, miniatura } from '../../lib/tienda';
import type { Producto } from '../../lib/tipos';
import { avisar, confirmar, normalizar, useAccion, useCarga } from '../../lib/util';
import { Boton, Campo, Cargando, Chip, Chips, Pantalla, T, Tarjeta, Vacio } from '../../ui/base';
import { C } from '../../ui/tema';

const PASO = 40;

export default function Inventario() {
  const admin = useSesion().perfil?.rol === 'admin';
  const { datos, error, cargando, recargar } = useCarga(async () => {
    const [productos, sucursales] = await Promise.all([repo.productos(), repo.sucursales()]);
    return { productos, sucursales: sucursales.filter(vendeEnQuetzales) };
  });
  const [q, setQ] = useState('');
  const [categoria, setCategoria] = useState('');
  const [tope, setTope] = useState(PASO);
  const { ocupado, correr } = useAccion();

  const categorias = [...new Set(datos?.productos.map((p) => p.categoria).filter(Boolean))].sort();
  const lista = datos?.productos.filter(
    (p) => (!categoria || p.categoria === categoria) && normalizar(`${p.codigo} ${p.nombre}`).includes(normalizar(q)),
  );
  const importar = async () => {
    const si = await confirmar('Copiar de luxtor.gt', 'OJO: en luxtor.gt los precios suelen ser por par, y aquí son por unidad. Los productos copiados de SES4 quedarían repetidos. Agrega los productos que falten y actualiza nombre, precio y foto de los que ya se copiaron. No cambia códigos, costos ni existencias.', 'Copiar');
    if (si) correr(async () => {
      const l = await catalogoTienda();
      await repo.importarProductos(l);
      await recargar();
      avisar('Listo', `Se copiaron ${l.length} productos de la tienda.`);
    });
  };

  return (
    <Pantalla conTabs ancha titulo="Productos" error={error} cargando={cargando} onRecargar={recargar}>
      <Campo etiqueta="Buscar" placeholder="Nombre o código" value={q} onChangeText={(t) => { setQ(t); setTope(PASO); }} autoCorrect={false} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        <Boton titulo="Nuevo producto" icono="add" onPress={() => router.push('/producto')} style={{ flexGrow: 1 }} />
        {admin ? <Boton titulo="Copiar de luxtor.gt" tipo="linea" icono="cloud-download-outline" ocupado={ocupado} onPress={importar} style={{ flexGrow: 1 }} /> : null}
      </View>
      {categorias.length > 1 ? (
        <Chips>
          <Chip titulo="Todos" activo={!categoria} onPress={() => setCategoria('')} />
          {categorias.map((c) => <Chip key={c} titulo={c} activo={categoria === c} onPress={() => setCategoria(c)} />)}
        </Chips>
      ) : null}
      {!datos && !error ? <Cargando /> : null}
      {lista?.length === 0 ? <Vacio icono="pricetags-outline" titulo={datos?.productos.length ? 'Ningún producto coincide' : 'Aún no hay productos'} texto={datos?.productos.length ? undefined : 'Copia los de la tienda o crea uno nuevo.'} /> : null}
      {lista?.slice(0, tope).map((p) => (
        <Tarjeta key={p.id} etiqueta={p.nombre} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12 }} onPress={() => router.push({ pathname: '/producto', params: { id: p.id } })}>
          <Image source={miniatura(p.foto, 160)} style={{ width: 60, height: 60, borderRadius: 10, backgroundColor: p.foto ? '#fff' : C.campo }} contentFit="contain" />
          <View style={{ flex: 1, gap: 2 }}>
            <T v="fuerte" numberOfLines={2}>{p.nombre}</T>
            <T v="suave">{[p.codigo, p.activo ? '' : 'No se vende'].filter(Boolean).join(' · ') || p.categoria}</T>
            {p.esServicio ? <T v="suave">Servicio</T> : <Existencias p={p} sucursales={datos!.sucursales} />}
          </View>
          <T v="fuerte" style={{ color: C.ambar }}>{quetzales(p.precio)}</T>
        </Tarjeta>
      ))}
      {lista && lista.length > tope ? <Boton titulo={`Ver más (${lista.length - tope})`} tipo="linea" onPress={() => setTope(tope + PASO)} /> : null}
    </Pantalla>
  );
}

function Existencias({ p, sucursales }: { p: Producto; sucursales: { id: string; nombre: string }[] }) {
  const con = sucursales.filter((s) => p.existencias[s.id] !== undefined);
  if (!con.length) return <T v="suave">Existencia sin contar</T>;
  return (
    <T v="suave">
      {con.map((s, i) => (
        <T key={s.id} v="suave" style={p.existencias[s.id] <= 0 ? { color: C.rojo } : undefined}>{i ? ' · ' : ''}{s.nombre.split(' · ')[0]}: {p.existencias[s.id]}</T>
      ))}
    </T>
  );
}
