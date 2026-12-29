import { Image } from 'expo-image';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { TIENDA } from '../../lib/catalogo';
import { abrir, useCarga } from '../../lib/util';
import { Boton, Cargando, Chip, Pantalla, T, Tarjeta } from '../../ui/base';
import { C } from '../../ui/tema';

// Secciones que existen en luxtor.gt/collections. Los productos y precios se leen de la tienda en vivo.
const COLECCIONES = [
  { id: 'neblineras-luxtor', nombre: 'Neblineras' },
  { id: 'barras-led', nombre: 'Barras LED' },
  { id: 'bombillas-led', nombre: 'Bombillas LED' },
  { id: 'exploradoras-gama-alta', nombre: 'Exploradoras' },
  { id: 'car-audio', nombre: 'Car audio' },
  { id: 'pantallas', nombre: 'Pantallas' },
  { id: 'iluminacion', nombre: 'Toda la iluminación' },
];
type Producto = { id: number; title: string; handle: string; images: { src: string }[]; variants: { price: string; available: boolean }[] };

async function pedir(coleccion: string): Promise<Producto[]> {
  const r = await fetch(`${TIENDA}/collections/${coleccion}/products.json?limit=50`);
  if (!r.ok) throw new Error(`La tienda respondió ${r.status}`);
  return (await r.json()).products;
}

// La tienda entrega las fotos en tamaño original; se pide una versión liviana.
const miniatura = (src?: string) => (src ? `${src}${src.includes('?') ? '&' : '?'}width=400` : undefined);
const precio = (p: Producto) => {
  const n = Math.min(...p.variants.map((v) => Number(v.price)));
  const [q, c] = n.toFixed(2).split('.');
  const varia = p.variants.some((v) => Number(v.price) !== n);
  return `${varia ? 'Desde ' : ''}Q${q.replace(/\B(?=(\d{3})+$)/g, ',')}.${c}`;
};

export default function Productos() {
  const [col, setCol] = useState(COLECCIONES[0].id);
  const { datos, error, cargando, recargar } = useCarga(async () => ({ col, lista: await pedir(col) }), col);
  const lista = datos?.col === col ? datos.lista : null;
  return (
    <Pantalla conTabs ancha titulo="Productos" cargando={cargando} onRecargar={recargar}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20, flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>
        {COLECCIONES.map((c) => <Chip key={c.id} titulo={c.nombre} activo={col === c.id} onPress={() => setCol(c.id)} />)}
      </ScrollView>
      {error ? (
        <Tarjeta>
          <T v="fuerte">No pudimos cargar los productos</T>
          <T v="suave">Puedes verlos directamente en la tienda en línea.</T>
          <Boton titulo="Abrir la tienda" icono="open-outline" onPress={() => abrir(`${TIENDA}/collections/${col}`)} />
        </Tarjeta>
      ) : !lista ? <Cargando /> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {!error && lista?.map((p) => (
          <Tarjeta key={p.id} etiqueta={p.title} style={{ padding: 0, gap: 0, overflow: 'hidden', flexBasis: 150, flexGrow: 1 }} onPress={() => abrir(`${TIENDA}/products/${p.handle}`)}>
            <Image source={miniatura(p.images[0]?.src)} style={{ height: 150, backgroundColor: '#fff' }} contentFit="contain" />
            <View style={{ padding: 12, gap: 4 }}>
              <T numberOfLines={2}>{p.title}</T>
              <T v="fuerte" style={{ color: C.ambar }}>{precio(p)}</T>
              {p.variants.every((v) => !v.available) ? <T v="suave">Agotado</T> : null}
            </View>
          </Tarjeta>
        ))}
      </View>
      {!error && lista ? <Boton titulo="Ver todo en luxtor.gt" tipo="linea" icono="open-outline" onPress={() => abrir(`${TIENDA}/collections/${col}`)} /> : null}
    </Pantalla>
  );
}
