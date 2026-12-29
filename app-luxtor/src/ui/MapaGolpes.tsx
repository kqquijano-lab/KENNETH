import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { GOLPES, zonaGolpe } from '../lib/catalogo';
import { repo } from '../lib/repo';
import type { Golpe, OrdenDetalle, TipoGolpe } from '../lib/tipos';
import { confirmar, type Guardar } from '../lib/util';
import { Campo, Chip, Chips, T, Tarjeta } from './base';
import { C, F } from './tema';

const PUNTO = 24;
const tipoDe = (t: TipoGolpe) => GOLPES.find((g) => g.id === t)!;

/** Dibujo del carro visto por todos lados; el personal toca donde hay un daño. */
export function MapaGolpes({ orden: o, editable, guardar }: { orden: OrdenDetalle; editable: boolean; guardar: Guardar }) {
  const [tipo, setTipo] = useState<TipoGolpe>('rayon');
  const [ancho, setAncho] = useState(0);
  const alto = ancho * 0.8;

  const marcar = (px: number, py: number) => {
    if (!ancho) return;
    const [x, y] = [px / ancho, py / alto].map((n) => Math.min(1, Math.max(0, n)));
    guardar(() => repo.agregarGolpe(o.id, { tipo, x, y, nota: '' }));
  };

  return (
    <Tarjeta>
      <T v="seccion">Golpes y rayones al recibirlo</T>
      {editable ? (
        <>
          <T v="suave">Elige el tipo de daño y toca el dibujo donde está.</T>
          <Chips>
            {GOLPES.map((g) => <Chip key={g.id} titulo={g.nombre} color={g.color} activo={tipo === g.id} onPress={() => setTipo(g.id)} />)}
          </Chips>
        </>
      ) : null}
      <View
        testID="mapa-golpes"
        accessible
        accessibilityLabel={`Dibujo del carro con ${o.golpes.length} ${o.golpes.length === 1 ? 'daño marcado' : 'daños marcados'}`}
        onLayout={(e) => setAncho(e.nativeEvent.layout.width)}
        // Si el dedo se desliza, la pantalla toma el gesto y no se marca nada.
        onStartShouldSetResponder={() => editable}
        onResponderRelease={(e) => marcar(e.nativeEvent.locationX, e.nativeEvent.locationY)}
        style={{ width: '100%', aspectRatio: 1.25 }}
      >
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Image source={require('../../assets/carro-planos.png')} style={StyleSheet.absoluteFill} contentFit="fill" />
          {o.golpes.map((g, i) => (
            <View key={g.id} style={{ position: 'absolute', left: g.x * ancho - PUNTO / 2, top: g.y * alto - PUNTO / 2 }}>
              <Numero n={i + 1} tipo={g.tipo} />
            </View>
          ))}
        </View>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <T v="suave">← Frente</T>
        <T v="suave">Atrás →</T>
      </View>
      {o.golpes.length ? o.golpes.map((g, i) => <Fila key={g.id} g={g} n={i + 1} editable={editable} guardar={guardar} />)
        : <T v="suave">Sin daños marcados.</T>}
    </Tarjeta>
  );
}

function Numero({ n, tipo }: { n: number; tipo: TipoGolpe }) {
  return (
    <View style={{ width: PUNTO, height: PUNTO, borderRadius: PUNTO / 2, backgroundColor: tipoDe(tipo).color, borderWidth: 2, borderColor: C.fondo, alignItems: 'center', justifyContent: 'center' }}>
      <Text allowFontScaling={false} style={{ fontFamily: F.fuerte, fontSize: 11, lineHeight: 15, color: C.fondo }}>{n}</Text>
    </View>
  );
}

function Fila({ g, n, editable, guardar }: { g: Golpe; n: number; editable: boolean; guardar: Guardar }) {
  const [nota, setNota] = useState(g.nota);
  const titulo = `${tipoDe(g.tipo).nombre} · ${zonaGolpe(g.x, g.y)}`;
  const borrar = async () => {
    if (await confirmar('Quitar marca', `${n}. ${titulo}`, 'Quitar')) guardar(() => repo.borrarGolpe(g.id));
  };
  return (
    <View style={{ gap: 8, paddingVertical: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Numero n={n} tipo={g.tipo} />
        <T style={{ flex: 1 }}>{titulo}</T>
        {editable ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`Quitar marca ${n}`} onPress={borrar} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="trash-outline" size={20} color={C.suave} />
          </Pressable>
        ) : null}
      </View>
      {editable ? (
        <Campo etiqueta={`Nota de la marca ${n}`} placeholder="Opcional" value={nota} onChangeText={setNota}
          onBlur={() => nota.trim() !== g.nota && guardar(() => repo.anotarGolpe(g.id, nota.trim()))} />
      ) : g.nota ? <T v="suave" style={{ paddingLeft: PUNTO + 10 }}>{g.nota}</T> : null}
    </View>
  );
}
