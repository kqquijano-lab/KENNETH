import { Image } from 'expo-image';
import { useState } from 'react';
import { View } from 'react-native';
import { TIENDA } from '../../lib/catalogo';
import { abrir, useCarga } from '../../lib/util';
import { Boton, Cargando, Chip, Chips, Pantalla, T, Tarjeta } from '../../ui/base';
import { C } from '../../ui/tema';

// Secciones que existen en luxtor.gt/collections. Los productos y precios se leen de la tienda en vivo.
const COLECCIONES = [
  { id: 'iluminacion', nombre: 'Iluminación' },
  { id: 'neblineras-led', nombre: 'Neblineras LED' },
  { id: 'exploradoras', nombre: 'Exploradoras' },
  { id: 'aes', nombre: 'AES' },
];
type Producto = { id: number; title: string; handle: string; images: { src: string }[]; variants: { price: string }[] };

async function pedir(coleccion: string): Promise<Producto[]> {
  const r = await fetch(`${TIENDA}/collections/${coleccion}/products.json?limit=30`);
  if (!r.ok) throw new Error(`La tienda respondió ${r.status}`);
  return (await r.json()).products;
}

export default function Productos() {
  const [col, setCol] = useState(COLECCIONES[0].id);
  const { datos, error, cargando, recargar } = useCarga(async () => ({ col, lista: await pedir(col) }), col);
  const lista = datos?.col === col ? datos.lista : null;
  return (
    <Pantalla conTabs titulo="Productos" cargando={cargando} onRecargar={recargar}>
      <Chips>
        {COLECCIONES.map((c) => <Chip key={c.id} titulo={c.nombre} activo={col === c.id} onPress={() => setCol(c.id)} />)}
      </Chips>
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
            <Image source={p.images[0]?.src} style={{ height: 150, backgroundColor: '#fff' }} contentFit="contain" />
            <View style={{ padding: 12, gap: 4 }}>
              <T numberOfLines={2}>{p.title}</T>
              {p.variants[0] ? <T v="fuerte" style={{ color: C.naranja }}>Q{p.variants[0].price}</T> : null}
            </View>
          </Tarjeta>
        ))}
      </View>
      {!error && lista ? <Boton titulo="Ver todo en luxtor.gt" tipo="linea" icono="open-outline" onPress={() => abrir(`${TIENDA}/collections/${col}`)} /> : null}
    </Pantalla>
  );
}
