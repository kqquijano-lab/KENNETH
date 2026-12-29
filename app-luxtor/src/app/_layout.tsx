import {
  Poppins_400Regular, Poppins_500Medium, Poppins_600SemiBold, useFonts,
} from '@expo-google-fonts/poppins';
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { ProveedorSesion, esOficina, esPersonal, useSesion } from '../lib/sesion';
import { Cargando } from '../ui/base';
import { C, F } from '../ui/tema';

// Evita destellos claros al cambiar de pantalla.
const TEMA = { ...DarkTheme, colors: { ...DarkTheme.colors, background: C.fondo, card: C.fondo, primary: C.acento } };

export default function Raiz() {
  const [listas, falla] = useFonts({ Poppins_400Regular, Poppins_500Medium, Poppins_600SemiBold });
  return (
    <ProveedorSesion>
      <StatusBar style="light" />
      {listas || falla ? <ThemeProvider value={TEMA}><Navegacion /></ThemeProvider> : <View style={{ flex: 1, backgroundColor: C.fondo }} />}
    </ProveedorSesion>
  );
}

function Navegacion() {
  const { perfil, cargando } = useSesion();
  if (cargando) return <View style={{ flex: 1, backgroundColor: C.fondo, justifyContent: 'center' }}><Cargando /></View>;
  const personal = esPersonal(perfil);
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: C.fondo },
        headerTintColor: C.texto,
        headerTitleStyle: { fontFamily: F.fuerte },
        headerShadowVisible: false,
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: C.fondo },
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="calificar" options={{ title: 'Calificar', headerBackVisible: false }} />
      <Stack.Screen name="clave" options={{ title: 'Contraseña nueva', headerBackVisible: false }} />
      <Stack.Protected guard={!perfil}>
        <Stack.Screen name="entrar" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={!!perfil && !personal}>
        <Stack.Screen name="cliente" options={{ headerShown: false }} />
        <Stack.Screen name="agregar-carro" options={{ title: 'Agregar mi carro' }} />
      </Stack.Protected>
      <Stack.Protected guard={personal}>
        <Stack.Screen name="personal" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={esOficina(perfil)}>
        <Stack.Screen name="editar-vehiculo" options={{ title: 'Vehículo' }} />
        <Stack.Screen name="nueva-orden" options={{ title: 'Nueva orden de trabajo' }} />
        <Stack.Screen name="nueva-venta" options={{ title: 'Nueva venta' }} />
        <Stack.Screen name="venta/[id]" options={{ title: 'Venta' }} />
        <Stack.Screen name="producto" options={{ title: 'Producto' }} />
        <Stack.Screen name="revisiones" options={{ title: 'Próximas revisiones' }} />
      </Stack.Protected>
      <Stack.Protected guard={perfil?.rol === 'admin'}>
        <Stack.Screen name="equipo" options={{ title: 'Equipo' }} />
      </Stack.Protected>
      <Stack.Protected guard={!!perfil}>
        <Stack.Screen name="vehiculo/[id]" options={{ title: 'Vehículo' }} />
        <Stack.Screen name="orden/[id]" options={{ title: 'Orden de trabajo' }} />
        <Stack.Screen name="visor" options={{ title: '', presentation: 'fullScreenModal' }} />
      </Stack.Protected>
    </Stack>
  );
}
