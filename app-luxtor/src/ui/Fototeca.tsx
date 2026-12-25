import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { SERVICIOS } from '../lib/catalogo';
import { deGaleria } from '../lib/elegir';
import { repo } from '../lib/repo';
import type { ArchivoLocal } from '../lib/tipos';
import { avisar, useAccion, useCarga } from '../lib/util';
import { Boton, Campo, Cargando, Chip, Chips, FotoCarro, Pantalla, T, Tarjeta, Vacio } from './base';

export function Fototeca({ editable }: { editable?: boolean }) {
  const { datos, error, cargando, recargar } = useCarga(repo.fototeca);
  const [filtro, setFiltro] = useState('');
  const [foto, setFoto] = useState<ArchivoLocal | null>(null);
  const [f, setF] = useState({ titulo: '', vehiculo: '', categoria: SERVICIOS[0] });
  const { ocupado, correr } = useAccion();
  const categorias = [...new Set(datos?.map((x) => x.categoria))];
  const activa = categorias.includes(filtro) ? filtro : '';
  const lista = datos?.filter((x) => !activa || x.categoria === activa);

  const publicar = () => {
    if (!f.titulo.trim()) return avisar('Falta el título', 'Escribe qué trabajo se ve en la foto.');
    correr(async () => {
      await repo.agregarFototeca({ ...f, titulo: f.titulo.trim(), vehiculo: f.vehiculo.trim() }, foto!);
      setFoto(null);
      setF({ titulo: '', vehiculo: '', categoria: SERVICIOS[0] });
      await recargar();
    });
  };

  return (
    <Pantalla conTabs titulo="Fototeca" error={error} cargando={cargando} onRecargar={recargar}>
      <T v="suave">Modificaciones hechas por Luxtor.</T>
      {editable && !foto ? (
        <Boton titulo="Agregar foto" icono="add" onPress={() => correr(async () => setFoto((await deGaleria())[0] ?? null))} />
      ) : null}
      {editable && foto ? (
        <Tarjeta>
          <FotoCarro url={foto.uri} alto={200} style={{ borderRadius: 12 }} />
          <Campo etiqueta="Título" placeholder="Barra LED en techo" value={f.titulo} onChangeText={(titulo) => setF({ ...f, titulo })} />
          <Campo etiqueta="Vehículo" placeholder="Toyota Hilux 2022" value={f.vehiculo} onChangeText={(vehiculo) => setF({ ...f, vehiculo })} />
          <Chips>
            {SERVICIOS.map((c) => <Chip key={c} titulo={c} activo={f.categoria === c} onPress={() => setF({ ...f, categoria: c })} />)}
          </Chips>
          <T v="suave">Todos los clientes verán esta foto. Revisa que no se lea la placa.</T>
          <Boton titulo="Publicar" onPress={publicar} ocupado={ocupado} />
          <Boton titulo="Cancelar" tipo="linea" onPress={() => setFoto(null)} desactivado={ocupado} />
        </Tarjeta>
      ) : null}
      {categorias.length > 1 ? (
        <Chips>
          <Chip titulo="Todas" activo={!activa} onPress={() => setFiltro('')} />
          {categorias.map((c) => <Chip key={c} titulo={c} activo={activa === c} onPress={() => setFiltro(c)} />)}
        </Chips>
      ) : null}
      {!datos && !error ? <Cargando /> : null}
      {lista?.length === 0 ? <Vacio icono="images-outline" titulo="Todavía no hay fotos" /> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {lista?.map((x) => (
          <Tarjeta
            key={x.id}
            etiqueta={x.titulo}
            style={{ padding: 0, gap: 0, overflow: 'hidden', flexBasis: 150, flexGrow: 1 }}
            onPress={x.url ? () => router.push({ pathname: '/visor', params: { url: x.url, tipo: 'foto', nota: x.titulo } }) : undefined}
          >
            <FotoCarro url={x.url || null} alto={130} />
            <View style={{ padding: 12 }}>
              <T v="fuerte">{x.titulo}</T>
              <T v="suave">{x.vehiculo}</T>
            </View>
          </Tarjeta>
        ))}
      </View>
    </Pantalla>
  );
}
