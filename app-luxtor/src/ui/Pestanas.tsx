import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Icono } from './base';
import { C, F } from './tema';

export function Pestanas({ pestanas }: { pestanas: { ruta: string; titulo: string; icono: Icono }[] }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: C.fondo },
        tabBarActiveTintColor: C.ambar,
        tabBarInactiveTintColor: C.suave,
        tabBarStyle: { backgroundColor: C.tarjeta, borderTopColor: C.borde, height: 62 + bottom, paddingTop: 4 },
        tabBarLabelStyle: { fontFamily: F.medio, fontSize: 10, lineHeight: 15 },
        tabBarItemStyle: { paddingHorizontal: 0 },
        tabBarLabelPosition: 'below-icon',
      }}
    >
      {pestanas.map((p) => (
        <Tabs.Screen
          key={p.ruta}
          name={p.ruta}
          options={{ title: p.titulo, tabBarIcon: ({ color }) => <Ionicons name={p.icono} size={22} color={color as string} /> }}
        />
      ))}
    </Tabs>
  );
}
