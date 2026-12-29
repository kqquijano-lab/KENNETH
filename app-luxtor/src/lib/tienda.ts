import { TIENDA } from './catalogo';
import type { ProductoTienda } from './tipos';

const CATEGORIAS: Record<string, string> = {
  'Fog Lights': 'Neblineras', 'LED Light Bars': 'Barras LED', 'LED Bulbs': 'Bombillas LED', 'Search Lights': 'Exploradoras',
  'Car Audio': 'Car audio', 'Led cable': 'Accesorios', 'LED Accessories': 'Accesorios',
};
type Crudo = {
  title: string; product_type: string; images: { src: string }[];
  variants: { id: number; title: string; price: string; featured_image?: { src: string } | null }[];
};

/** Todo el catálogo público de luxtor.gt, una fila por variante. No trae costos ni existencias. */
export async function catalogoTienda(): Promise<ProductoTienda[]> {
  const todos: Crudo[] = [];
  for (let pagina = 1; ; pagina++) {
    const r = await fetch(`${TIENDA}/products.json?limit=250&page=${pagina}`);
    if (!r.ok) throw new Error(`La tienda respondió ${r.status}`);
    const { products } = (await r.json()) as { products: Crudo[] };
    todos.push(...products);
    if (products.length < 250) break;
  }
  return todos.flatMap((p) =>
    p.variants.map((v) => ({
      tiendaId: v.id,
      nombre: v.title === 'Default Title' ? p.title : `${p.title} · ${v.title}`,
      categoria: CATEGORIAS[p.product_type] ?? (p.product_type || 'Otros'),
      precio: Number(v.price),
      foto: v.featured_image?.src ?? p.images[0]?.src ?? null,
    })),
  );
}
export const miniatura = (src?: string | null, ancho = 400) => (src ? `${src}${src.includes('?') ? '&' : '?'}width=${ancho}` : undefined);
