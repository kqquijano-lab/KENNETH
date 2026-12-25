import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// SecureStore guarda como máximo ~2 KB por entrada y una sesión puede pesar más: se parte en trozos.
const TROZO = 1800;

/** Guarda la sesión en el llavero de iOS / Keystore de Android (en web, almacenamiento del navegador). */
export const almacenSesion =
  Platform.OS === 'web'
    ? AsyncStorage
    : {
        async getItem(k: string) {
          const n = Number(await SecureStore.getItemAsync(`${k}.n`));
          if (!n) return null;
          const partes = await Promise.all(Array.from({ length: n }, (_, i) => SecureStore.getItemAsync(`${k}.${i}`)));
          return partes.some((p) => p === null) ? null : partes.join('');
        },
        async setItem(k: string, v: string) {
          // El contador se escribe al final: si algo falla a medias, no queda una sesión mezclada.
          const antes = Number(await SecureStore.getItemAsync(`${k}.n`));
          await SecureStore.deleteItemAsync(`${k}.n`);
          const n = Math.ceil(v.length / TROZO);
          for (let i = 0; i < n; i++) await SecureStore.setItemAsync(`${k}.${i}`, v.slice(i * TROZO, (i + 1) * TROZO));
          for (let i = n; i < antes; i++) await SecureStore.deleteItemAsync(`${k}.${i}`);
          await SecureStore.setItemAsync(`${k}.n`, String(n));
        },
        async removeItem(k: string) {
          const n = Number(await SecureStore.getItemAsync(`${k}.n`));
          await SecureStore.deleteItemAsync(`${k}.n`);
          for (let i = 0; i < n; i++) await SecureStore.deleteItemAsync(`${k}.${i}`);
        },
      };
