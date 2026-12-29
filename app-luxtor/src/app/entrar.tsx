import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ES_DEMO, repo } from '../lib/repo';
import { DEMO_CLIENTE, DEMO_PERSONAL, DEMO_TECNICO } from '../lib/repoDemo';
import { useSesion } from '../lib/sesion';
import type { Perfil } from '../lib/tipos';
import { avisar, useAccion } from '../lib/util';
import { Boton, Campo, Marca, Pantalla, T, Tarjeta } from '../ui/base';
import { C } from '../ui/tema';

export default function Entrar() {
  const { setPerfil } = useSesion();
  const [nueva, setNueva] = useState(false);
  const [f, setF] = useState({ nombre: '', telefono: '', email: '', clave: '' });
  const { ocupado, correr } = useAccion();

  const listo = (p: Perfil) => {
    setPerfil(p);
    router.replace('/');
  };
  const enviar = () => {
    if (!f.email.includes('@')) return avisar('Revisa tu correo', 'Escribe un correo válido.');
    if (nueva && !f.nombre.trim()) return avisar('Falta tu nombre');
    if (f.clave.length < 8 && nueva) return avisar('Contraseña muy corta', 'Usa al menos 8 caracteres.');
    correr(async () => {
      if (!nueva) return listo(await repo.entrar(f.email, f.clave));
      const p = await repo.registrar(f);
      if (p) return listo(p);
      setNueva(false);
      avisar('Revisa tu correo', 'Te enviamos un enlace para confirmar tu cuenta. Después inicia sesión aquí.');
    });
  };

  const olvide = () => {
    if (!f.email.includes('@')) return avisar('Escribe tu correo', 'Ponlo arriba y toca otra vez “Olvidé mi contraseña”.');
    correr(async () => {
      await repo.pedirClave(f.email);
      avisar('Revisa tu correo', `Si ${f.email.trim()} tiene cuenta, te llegará un enlace para poner una contraseña nueva. Vence en una hora. Mira también en spam.`);
    });
  };

  return (
    <View style={{ flex: 1 }}>
      <Pantalla conTabs>
        <LinearGradient
          colors={['#070607', '#3a0508', '#b80b0b']}
          locations={[0, 0.65, 1]}
          style={est.portada}
        >
          <Marca ancho={250} />
          <T style={{ textAlign: 'center' }}>Sigue tu carro desde que entra al taller hasta que te lo entregamos.</T>
        </LinearGradient>

        {ES_DEMO ? (
          <Tarjeta style={{ borderColor: C.ambar }}>
            <T v="seccion">Modo demostración</T>
            <T v="suave">Datos de ejemplo guardados solo en este teléfono.</T>
            <Boton titulo="Entrar como cliente" icono="person-outline" onPress={() => correr(async () => listo(await repo.entrar(DEMO_CLIENTE, '')))} />
            <Boton titulo="Entrar como personal" tipo="linea" icono="construct-outline" onPress={() => correr(async () => listo(await repo.entrar(DEMO_PERSONAL, '')))} />
            <Boton titulo="Entrar como técnico" tipo="linea" icono="build-outline" onPress={() => correr(async () => listo(await repo.entrar(DEMO_TECNICO, '')))} />
          </Tarjeta>
        ) : null}

        <Tarjeta>
          <T v="seccion">{nueva ? 'Crear cuenta' : 'Iniciar sesión'}</T>
          {nueva ? (
            <>
              <Campo etiqueta="Nombre" value={f.nombre} onChangeText={(nombre) => setF({ ...f, nombre })} autoComplete="name" />
              <Campo etiqueta="Teléfono" value={f.telefono} onChangeText={(telefono) => setF({ ...f, telefono })} keyboardType="phone-pad" autoComplete="tel" />
            </>
          ) : null}
          <Campo etiqueta="Correo" value={f.email} onChangeText={(email) => setF({ ...f, email })} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" />
          <Campo etiqueta="Contraseña" value={f.clave} onChangeText={(clave) => setF({ ...f, clave })} secureTextEntry autoCapitalize="none" autoComplete={nueva ? 'new-password' : 'current-password'} onSubmitEditing={enviar} />
          <Boton titulo={nueva ? 'Crear cuenta' : 'Entrar'} onPress={enviar} ocupado={ocupado} />
          {nueva ? null : <Boton titulo="Olvidé mi contraseña" tipo="linea" onPress={olvide} desactivado={ocupado} />}
          <Boton titulo={nueva ? 'Ya tengo cuenta' : 'Crear una cuenta'} tipo="linea" onPress={() => setNueva(!nueva)} desactivado={ocupado} />
        </Tarjeta>
      </Pantalla>
    </View>
  );
}
const est = StyleSheet.create({
  portada: { borderRadius: 22, padding: 22, gap: 14, alignItems: 'center' },
});
