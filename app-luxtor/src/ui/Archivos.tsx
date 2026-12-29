import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { MODULOS } from '../lib/catalogo';
import { deCamara, deGaleria, documento } from '../lib/elegir';
import { compartir } from '../lib/imprimir';
import { repo } from '../lib/repo';
import type { Archivo, ArchivoLocal, OrdenDetalle } from '../lib/tipos';
import { abrir, confirmar, fechaHora, useAccion } from '../lib/util';
import { Boton, Campo, T, Tarjeta, Vacio } from './base';
import { C } from './tema';

// Límite por archivo del plan gratuito de Supabase.
const MAX_MB = 50;

export function Archivos({ orden, modulo, editable, recargar }: {
  orden: OrdenDetalle; modulo: (typeof MODULOS)[number]; editable: boolean; recargar: () => Promise<void>;
}) {
  const [nota, setNota] = useState('');
  const [avance, setAvance] = useState('');
  const { ocupado, correr } = useAccion();
  const lista = orden.archivos.filter((a) => a.modulo === modulo.id);

  const subir = (elegir: () => Promise<ArchivoLocal[]>) =>
    correr(async () => {
      const elegidos = await elegir();
      if (!elegidos.length) return;
      const pesado = elegidos.find((a) => (a.peso ?? 0) > MAX_MB * 1024 * 1024);
      if (pesado) throw new Error(`“${pesado.nombre}” pesa más de ${MAX_MB} MB. Usa un video más corto.`);
      try {
        for (const [i, a] of elegidos.entries()) {
          setAvance(`Subiendo ${i + 1} de ${elegidos.length}…`);
          await repo.subirArchivo(orden.id, modulo.id, a, nota.trim());
        }
        setNota('');
      } finally {
        setAvance('');
        await recargar(); // Si falló a la mitad, muestra los que sí subieron.
      }
    });

  const borrar = async (a: Archivo) => {
    if (await confirmar('Borrar archivo', 'El cliente también dejará de verlo.', 'Borrar')) {
      correr(async () => { await repo.borrarArchivo(a.id); await recargar(); });
    }
  };

  return (
    <>
      {editable ? (
        <Tarjeta>
          <Campo etiqueta="Comentario (opcional)" placeholder="Qué se ve en el archivo" value={nota} onChangeText={setNota} />
          {modulo.id === 'documento' ? (
            <Boton titulo="Elegir PDF o imagen" icono="document-attach-outline" onPress={() => subir(documento)} desactivado={ocupado} />
          ) : null}
          <Boton titulo="Tomar foto" icono="camera-outline" tipo={modulo.id === 'documento' ? 'linea' : 'lleno'} onPress={() => subir(() => deCamara('foto'))} desactivado={ocupado} />
          {modulo.id !== 'documento' ? (
            <>
              <Boton titulo="Grabar video" tipo="linea" icono="videocam-outline" onPress={() => subir(() => deCamara('video'))} desactivado={ocupado} />
              <Boton titulo="Elegir de la galería" tipo="linea" icono="images-outline" onPress={() => subir(() => deGaleria({ videos: true, varias: true }))} desactivado={ocupado} />
            </>
          ) : null}
          {avance ? <T v="suave" accessibilityLiveRegion="polite">{avance}</T> : null}
        </Tarjeta>
      ) : null}
      {!lista.length ? <Vacio icono={modulo.id === 'documento' ? 'document-text-outline' : 'images-outline'} titulo={modulo.vacio} /> : null}
      {lista.map((a) => (
        <Tarjeta key={a.id} style={{ padding: 0, gap: 0, overflow: 'hidden' }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Abrir ${a.tipo}${a.nota ? `: ${a.nota}` : ''}`}
            onPress={() => a.tipo === 'documento' ? abrir(a.url) : router.push({ pathname: '/visor', params: { url: a.url, tipo: a.tipo, nota: a.nota } })}
          >
            {a.tipo === 'foto' ? (
              <Image source={{ uri: a.url, cacheKey: a.id }} style={{ height: 230, backgroundColor: C.campo }} contentFit="cover" />
            ) : a.tipo === 'video' ? (
              <View style={e.video}><Ionicons name="play-circle" size={64} color={C.ambar} /><T>Ver video</T></View>
            ) : (
              <View style={e.doc}><Ionicons name="document-text" size={28} color={C.acentoClaro} /><T v="fuerte" style={{ flex: 1 }}>{a.nombre}</T></View>
            )}
          </Pressable>
          <View style={{ padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ flex: 1 }}>
              {a.nota ? <T>{a.nota}</T> : null}
              <T v="suave">{fechaHora(a.creado)}</T>
            </View>
            {editable ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Mandar al cliente" hitSlop={12} disabled={ocupado} onPress={() => correr(() => compartir(a))} style={{ marginRight: 14 }}>
                <Ionicons name="share-social-outline" size={22} color={C.verde} />
              </Pressable>
            ) : null}
            {editable ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Borrar archivo" hitSlop={12} disabled={ocupado} onPress={() => borrar(a)}>
                <Ionicons name="trash-outline" size={21} color={C.rojo} />
              </Pressable>
            ) : null}
          </View>
        </Tarjeta>
      ))}
    </>
  );
}
const e = StyleSheet.create({
  video: { height: 170, backgroundColor: C.campo, alignItems: 'center', justifyContent: 'center' },
  doc: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, backgroundColor: C.campo },
});
