import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Icono } from './base';
import { C, F } from './tema';

export function Pestanas({ pestanas }: { pestanas: { ruta: string; titulo: string; icono: Icono; /** En el teléfono no cabe: se abre desde Cuenta. */ soloAncha?: boolean; /** No la ve este rol. */ oculta?: boolean }[] }) {
  const { bottom } = useSafeAreaInsets();
  // En computadora y tablet el menú va a la izquierda.
  const lateral = useWindowDimensions().width >= 900;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: C.fondo },
        tabBarActiveTintColor: C.ambar,
        tabBarInactiveTintColor: C.suave,
        tabBarPosition: lateral ? 'left' : 'bottom',
        tabBarStyle: lateral
          ? { backgroundColor: C.tarjeta, borderRightColor: C.borde, minWidth: 220, paddingTop: 12 }
          : { backgroundColor: C.tarjeta, borderTopColor: C.borde, height: 62 + bottom, paddingTop: 4 },
        tabBarLabelStyle: lateral ? { fontFamily: F.medio, fontSize: 15, lineHeight: 22 } : { fontFamily: F.medio, fontSize: 10, lineHeight: 15 },
        tabBarItemStyle: { paddingHorizontal: 0 },
        tabBarActiveBackgroundColor: lateral ? C.campo : undefined,
        tabBarLabelPosition: lateral ? 'beside-icon' : 'below-icon',
      }}
    >
      {pestanas.map((p) => (
        <Tabs.Protected key={p.ruta} guard={!p.oculta}>
          <Tabs.Screen
            name={p.ruta}
            options={{ title: p.titulo, tabBarItemStyle: p.soloAncha && !lateral ? { display: 'none' } : undefined, tabBarIcon: ({ color }) => <Ionicons name={p.icono} size={22} color={color as string} /> }}
          />
        </Tabs.Protected>
      ))}
    </Tabs>
  );
}
