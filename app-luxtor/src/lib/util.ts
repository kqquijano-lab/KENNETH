import { useCallback, useRef, useState } from 'react';
import { Alert, Linking, Platform } from 'react-native';
import { useFocusEffect } from 'expo-router';

export const mensajeError = (e: unknown) =>
  e && typeof e === 'object' && 'message' in e && e.message ? String(e.message) : 'Algo salió mal. Intenta otra vez.';

// Alert no existe en la versión web.
export function avisar(titulo: string, texto = '') {
  if (Platform.OS === 'web') window.alert([titulo, texto].filter(Boolean).join('\n\n'));
  else Alert.alert(titulo, texto);
}

export function confirmar(titulo: string, texto: string, accion: string): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${titulo}\n\n${texto}`));
  return new Promise((res) =>
    Alert.alert(
      titulo,
      texto,
      [
        { text: 'Cancelar', style: 'cancel', onPress: () => res(false) },
        { text: accion, style: 'destructive', onPress: () => res(true) },
      ],
      { onDismiss: () => res(false) },
    ),
  );
}

/** Carga datos cada vez que la pantalla se muestra. `clave` cambia cuando cambia qué se pide. */
export function useCarga<T>(pedir: () => Promise<T>, clave = '') {
  const [datos, setDatos] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);
  const pedirRef = useRef(pedir);
  pedirRef.current = pedir;
  const turno = useRef(0);

  const recargar = useCallback(async () => {
    const mio = ++turno.current;
    setCargando(true);
    try {
      const d = await pedirRef.current();
      if (mio !== turno.current) return;
      setDatos(d);
      setError('');
    } catch (e) {
      if (mio === turno.current) setError(mensajeError(e));
    } finally {
      if (mio === turno.current) setCargando(false);
    }
  }, [clave]);

  useFocusEffect(
    useCallback(() => {
      recargar();
    }, [recargar]),
  );
  return { datos, error, cargando, recargar };
}

/** Hace el cambio, vuelve a cargar y dice si salió bien. */
export type Guardar = (f: () => Promise<unknown>) => Promise<boolean>;

/** Ejecuta una acción una sola vez a la vez y muestra el error si falla. */
export function useAccion() {
  const [ocupado, setOcupado] = useState(false);
  const activo = useRef(false);
  const correr = async (f: () => Promise<unknown>) => {
    if (activo.current) return false;
    activo.current = true;
    setOcupado(true);
    try {
      await f();
      return true;
    } catch (e) {
      avisar('No se pudo completar', mensajeError(e));
      return false;
    } finally {
      activo.current = false;
      setOcupado(false);
    }
  };
  return { ocupado, correr };
}

export const normalizar = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
/** Acepta "2026-01-31" (fecha del calendario) o una marca de tiempo completa. */
export function fecha(s: string) {
  const d = s.length === 10 ? new Date(`${s}T12:00:00`) : new Date(s);
  return `${d.getDate()} ${MESES[d.getMonth()]} ${d.getFullYear()}`;
}
export function fechaHora(s: string) {
  const d = new Date(s);
  return `${fecha(s)}, ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
}
export function enDias(n: number) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function enMeses(n: number) {
  const d = new Date();
  const dia = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n + 1, 0); // último día del mes de destino
  d.setDate(Math.min(dia, d.getDate()));
  return enDias(Math.round((d.getTime() - Date.now()) / 86_400_000));
}
/** Lee un número escrito con puntos, comas o espacios. Vacío es null. */
export const entero = (s: string) => (s.replace(/\D/g, '') ? Number(s.replace(/\D/g, '')) : null);
export const km = (n: number) => `${String(n).replace(/\B(?=(\d{3})+$)/g, ',')} km`;
export const numeroOrden = (n: number) => `OT-${String(n).padStart(4, '0')}`;

export async function abrir(url: string) {
  try {
    await Linking.openURL(url);
  } catch {
    avisar('No se pudo abrir', url);
  }
}
/** Los números de 8 dígitos se toman como de Guatemala. */
export function whatsapp(telefono: string, texto = '') {
  const n = telefono.replace(/\D/g, '');
  return abrir(`https://wa.me/${n.length === 8 ? `502${n}` : n}?text=${encodeURIComponent(texto)}`);
}

/** Suma meses a una fecha "2026-01-31" sin pasarse del último día del mes. */
export function sumarMeses(f: string, n: number) {
  const [a, m, d] = f.split('-').map(Number);
  const ultimo = new Date(a, m + n, 0);
  return `${ultimo.getFullYear()}-${String(ultimo.getMonth() + 1).padStart(2, '0')}-${String(Math.min(d, ultimo.getDate())).padStart(2, '0')}`;
}
export const tiempo = (meses: number) =>
  meses % 12 === 0 ? (meses === 12 ? '1 año' : `${meses / 12} años`) : meses === 1 ? '1 mes' : `${meses} meses`;
export const numeroGarantia = (n: number) => `G-${String(n).padStart(4, '0')}`;

/** Guarda los cambios uno tras otro, sin perder toques seguidos, y recarga al terminar todos. */
export function useCola(recargar: () => Promise<unknown>) {
  const [ocupado, setOcupado] = useState(false);
  const cola = useRef<Promise<unknown>>(Promise.resolve());
  const pendientes = useRef(0);
  const guardar: Guardar = (f) => {
    pendientes.current++;
    setOcupado(true);
    const r = cola.current.then(async () => {
      let bien = true;
      try {
        await f();
      } catch (e) {
        bien = false;
        avisar('No se pudo completar', mensajeError(e));
      }
      if (--pendientes.current === 0) {
        await recargar();
        if (!pendientes.current) setOcupado(false);
      }
      return bien;
    });
    cola.current = r;
    return r;
  };
  return { ocupado, guardar };
}
