import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import type { ComponentProps, ReactNode } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text,
  TextInput, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { nombreEstado } from '../lib/catalogo';
import type { Estado, Vehiculo } from '../lib/tipos';
import { C, F, colorEstado } from './tema';

export type Icono = ComponentProps<typeof Ionicons>['name'];

const tipos = StyleSheet.create({
  titulo: { fontFamily: F.fuerte, fontSize: 26, lineHeight: 34, color: C.texto },
  seccion: { fontFamily: F.fuerte, fontSize: 17, lineHeight: 24, color: C.texto },
  fuerte: { fontFamily: F.fuerte, fontSize: 15, lineHeight: 22, color: C.texto },
  normal: { fontFamily: F.normal, fontSize: 15, lineHeight: 22, color: C.texto },
  suave: { fontFamily: F.normal, fontSize: 14, lineHeight: 20, color: C.suave },
});
export function T({ v = 'normal', style, ...p }: TextProps & { v?: keyof typeof tipos }) {
  return (
    <Text
      accessibilityRole={v === 'titulo' || v === 'seccion' ? 'header' : undefined}
      {...p}
      style={[tipos[v], style]}
    />
  );
}

export function Pantalla({
  children, titulo, cargando, onRecargar, conTabs, error,
}: {
  children: ReactNode;
  titulo?: string;
  cargando?: boolean;
  onRecargar?: () => void;
  /** Pantalla dentro de las pestañas: no tiene encabezado propio. */
  conTabs?: boolean;
  error?: string;
}) {
  const margen = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: C.fondo }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={conTabs ? 0 : 90}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        refreshControl={
          onRecargar ? <RefreshControl refreshing={!!cargando} onRefresh={onRecargar} tintColor={C.naranja} /> : undefined
        }
        contentContainerStyle={{
          padding: 20, gap: 16, width: '100%', maxWidth: 720, alignSelf: 'center',
          paddingTop: conTabs ? margen.top + 20 : 20, paddingBottom: conTabs ? 32 : margen.bottom + 32,
        }}
      >
        {titulo ? <T v="titulo">{titulo}</T> : null}
        {error ? (
          <Tarjeta style={{ borderColor: C.rojo }}>
            <T>{error}</T>
            {onRecargar ? <Boton tipo="linea" titulo="Reintentar" onPress={onRecargar} /> : null}
          </Tarjeta>
        ) : null}
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function Tarjeta({ children, style, onPress, etiqueta }: {
  children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; etiqueta?: string;
}) {
  if (!onPress) return <View style={[s.tarjeta, style]}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      onPress={onPress}
      style={({ pressed }) => [s.tarjeta, style, pressed && { opacity: 0.75 }]}
    >
      {children}
    </Pressable>
  );
}

export function Boton({ titulo, onPress, tipo = 'lleno', icono, ocupado, desactivado, style }: {
  titulo: string; onPress: () => void; tipo?: 'lleno' | 'linea' | 'peligro'; icono?: Icono;
  ocupado?: boolean; desactivado?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const color = tipo === 'peligro' ? C.rojo : C.texto;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={titulo}
      accessibilityState={{ disabled: !!(ocupado || desactivado), busy: !!ocupado }}
      disabled={ocupado || desactivado}
      onPress={onPress}
      style={({ pressed }) => [
        s.boton,
        tipo === 'lleno' ? { backgroundColor: C.morado } : { borderWidth: 1, borderColor: tipo === 'peligro' ? C.rojo : C.borde },
        (pressed || desactivado) && { opacity: 0.55 },
        style,
      ]}
    >
      {ocupado ? <ActivityIndicator color={color} /> : icono ? <Ionicons name={icono} size={19} color={color} /> : null}
      <Text style={{ fontFamily: F.fuerte, fontSize: 15, color, flexShrink: 1, textAlign: 'center' }}>{titulo}</Text>
    </Pressable>
  );
}

export function Campo({ etiqueta, ayuda, style, ...p }: ComponentProps<typeof TextInput> & { etiqueta: string; ayuda?: string }) {
  return (
    <View style={{ gap: 6 }}>
      <T style={{ fontFamily: F.medio, fontSize: 14 }}>{etiqueta}</T>
      <TextInput
        accessibilityLabel={etiqueta}
        placeholderTextColor="#8a7fa3"
        {...p}
        style={[s.campo, p.multiline && { minHeight: 90, textAlignVertical: 'top' }, style as StyleProp<TextStyle>]}
      />
      {ayuda ? <T v="suave">{ayuda}</T> : null}
    </View>
  );
}

export function Chip({ titulo, activo, onPress, color = C.morado }: {
  titulo: string; activo: boolean; onPress: () => void; color?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: activo }}
      onPress={onPress}
      hitSlop={4}
      style={[s.chip, activo && { backgroundColor: color, borderColor: color }]}
    >
      <Text style={{ fontFamily: F.medio, fontSize: 14, color: activo && color !== C.morado ? C.fondo : C.texto }}>{titulo}</Text>
    </Pressable>
  );
}
export const Chips = ({ children }: { children: ReactNode }) => (
  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>
);

export function Etiqueta({ estado }: { estado: Estado }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
      <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: colorEstado[estado] }} />
      <Text style={{ fontFamily: F.medio, fontSize: 14, color: colorEstado[estado] }}>{nombreEstado(estado)}</Text>
    </View>
  );
}

export function Vacio({ icono, titulo, texto, children }: { icono: Icono; titulo: string; texto?: string; children?: ReactNode }) {
  return (
    <Tarjeta style={{ alignItems: 'center', paddingVertical: 28, gap: 8 }}>
      <Ionicons name={icono} size={34} color={C.moradoClaro} />
      <T v="fuerte" style={{ textAlign: 'center' }}>{titulo}</T>
      {texto ? <T v="suave" style={{ textAlign: 'center' }}>{texto}</T> : null}
      {children}
    </Tarjeta>
  );
}

export const Cargando = () => (
  <View style={{ paddingVertical: 48 }}>
    <ActivityIndicator color={C.naranja} size="large" accessibilityLabel="Cargando" />
  </View>
);

export const Placa = ({ children }: { children: string }) => (
  <View style={s.placa}>
    <Text style={{ fontFamily: F.fuerte, fontSize: 14, letterSpacing: 1, color: '#12101a' }}>{children}</Text>
  </View>
);

export const nombreCarro = (v: Vehiculo) => `${v.marca} ${v.linea} ${v.modelo}`;

export function FotoCarro({ url, alto, style }: { url: string | null; alto: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ height: alto, backgroundColor: C.campo, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }, style]}>
      {url ? (
        <Image source={url} style={StyleSheet.absoluteFill} contentFit="cover" accessibilityLabel="Foto del vehículo" />
      ) : (
        <Ionicons name="car-sport" size={Math.min(alto * 0.5, 72)} color={C.borde} />
      )}
    </View>
  );
}

export const Marca = ({ tamano = 28 }: { tamano?: number }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: tamano * 0.35 }} accessible accessibilityLabel="Luxtor">
    <View style={{ width: tamano * 0.34, height: tamano * 0.34, borderRadius: tamano, backgroundColor: C.naranja }} />
    <Text style={{ fontFamily: F.marca, fontSize: tamano, letterSpacing: tamano * 0.16, color: C.texto }}>LUXTOR</Text>
  </View>
);

const s = StyleSheet.create({
  tarjeta: { backgroundColor: C.tarjeta, borderRadius: 18, borderWidth: 1, borderColor: C.borde, padding: 16, gap: 10 },
  boton: { minHeight: 50, borderRadius: 14, paddingHorizontal: 18, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 },
  campo: { minHeight: 50, borderRadius: 14, borderWidth: 1, borderColor: C.borde, backgroundColor: C.campo, color: C.texto, paddingHorizontal: 14, paddingVertical: 12, fontFamily: F.normal, fontSize: 16 },
  chip: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 20, borderWidth: 1, borderColor: C.borde, backgroundColor: C.campo },
  placa: { backgroundColor: '#f4f1fa', borderRadius: 6, paddingHorizontal: 9, paddingVertical: 2, alignSelf: 'flex-start' },
});
