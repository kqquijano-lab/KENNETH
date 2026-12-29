import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { PRIVACIDAD, WHATSAPP } from '../lib/catalogo';
import { ES_DEMO, repo } from '../lib/repo';
import { esOficina, useSesion } from '../lib/sesion';
import { abrir, avisar, confirmar, useAccion, whatsapp } from '../lib/util';
import { Boton, Campo, Marca, Pantalla, T, Tarjeta } from './base';

const ROLES = { cliente: 'Cliente', tecnico: 'Técnico', vendedor: 'Vendedor', admin: 'Administrador' };

export function PantallaPerfil() {
  const { perfil, setPerfil } = useSesion();
  const [nombre, setNombre] = useState(perfil?.nombre ?? '');
  const [telefono, setTelefono] = useState(perfil?.telefono ?? '');
  const { ocupado, correr } = useAccion();
  if (!perfil) return null;
  const cambio = nombre.trim() !== perfil.nombre || telefono.trim() !== perfil.telefono;

  const salir = () => correr(async () => { await repo.salir(); setPerfil(null); });
  const eliminar = async () => {
    const si = await confirmar(
      'Eliminar cuenta',
      'Perderás el acceso a tus carros y no se puede deshacer. El taller conserva sus órdenes de trabajo.',
      'Eliminar',
    );
    if (si) correr(async () => { await repo.eliminarCuenta(); setPerfil(null); });
  };

  return (
    <Pantalla conTabs titulo="Mi cuenta">
      <Tarjeta>
        <T v="suave">{ES_DEMO ? 'Modo demostración' : perfil.email} · {ROLES[perfil.rol]}</T>
        <Campo etiqueta="Nombre" value={nombre} onChangeText={setNombre} />
        <Campo etiqueta="Teléfono" value={telefono} onChangeText={setTelefono} keyboardType="phone-pad" />
        <Boton
          titulo="Guardar cambios"
          desactivado={!cambio || !nombre.trim()}
          ocupado={ocupado}
          onPress={() =>
            correr(async () => {
              const d = { nombre: nombre.trim(), telefono: telefono.trim() };
              await repo.actualizarPerfil(d);
              setPerfil({ ...perfil, ...d });
              avisar('Cambios guardados');
            })
          }
        />
      </Tarjeta>
      {perfil.rol === 'admin' ? <Boton titulo="Administrar equipo" tipo="linea" icono="people-outline" onPress={() => router.push('/equipo')} /> : null}
      {esOficina(perfil) ? <Boton titulo="Fototeca" tipo="linea" icono="images-outline" onPress={() => router.push('/personal/fototeca')} /> : null}
      {perfil.rol === 'cliente' ? <Boton titulo="Escribir a Luxtor" tipo="linea" icono="logo-whatsapp" onPress={() => whatsapp(WHATSAPP)} /> : null}
      <Boton titulo="Política de privacidad" tipo="linea" icono="shield-checkmark-outline" onPress={() => abrir(PRIVACIDAD)} />
      <Boton titulo="Cerrar sesión" tipo="linea" icono="log-out-outline" onPress={salir} />
      <Boton titulo="Eliminar mi cuenta" tipo="peligro" icono="trash-outline" onPress={eliminar} />
      <View style={{ alignItems: 'center', paddingTop: 16 }}><Marca ancho={130} /></View>
    </Pantalla>
  );
}
