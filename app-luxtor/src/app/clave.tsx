import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, View } from 'react-native';
import { repo } from '../lib/repo';
import { useSesion } from '../lib/sesion';
import { avisar, useAccion } from '../lib/util';
import { Boton, Campo, Marca, Pantalla, T, Tarjeta, Vacio } from '../ui/base';

// Los datos vienen después de # en el enlace del correo. Se leen al cargar, antes de que la navegación los quite.
const datos = new URLSearchParams(Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.hash.slice(1) : '');
const acceso = datos.get('access_token');
const refresco = datos.get('refresh_token');

/** Se abre con el enlace de “Olvidé mi contraseña”. */
export default function ClaveNueva() {
  const { setPerfil } = useSesion();
  const [clave, setClave] = useState('');
  const [otra, setOtra] = useState('');
  const { ocupado, correr } = useAccion();
  const guardar = () => {
    if (clave.length < 8) return avisar('Contraseña muy corta', 'Usa al menos 8 caracteres.');
    if (clave !== otra) return avisar('No coinciden', 'Escribe la misma contraseña en los dos espacios.');
    correr(async () => {
      setPerfil(await repo.cambiarClave({ acceso: acceso!, refresco: refresco! }, clave));
      avisar('Contraseña guardada', 'Úsala la próxima vez que entres.');
      router.replace('/');
    });
  };
  return (
    <Pantalla>
      <View style={{ alignItems: 'center' }}><Marca ancho={200} /></View>
      {acceso && refresco ? (
        <Tarjeta>
          <T v="seccion">Escribe tu contraseña nueva</T>
          <Campo etiqueta="Contraseña nueva" value={clave} onChangeText={setClave} secureTextEntry autoCapitalize="none" autoComplete="new-password" />
          <Campo etiqueta="Escríbela otra vez" value={otra} onChangeText={setOtra} secureTextEntry autoCapitalize="none" autoComplete="new-password" onSubmitEditing={guardar} />
          <Boton titulo="Guardar contraseña" onPress={guardar} ocupado={ocupado} />
        </Tarjeta>
      ) : (
        <>
          <Vacio icono="time-outline" titulo="Este enlace venció o ya se usó" texto="Pide uno nuevo con “Olvidé mi contraseña”." />
          <Boton titulo="Ir al inicio" onPress={() => router.replace('/')} />
        </>
      )}
    </Pantalla>
  );
}
