import { useState } from 'react';
import { View } from 'react-native';
import { repo } from '../lib/repo';
import { useSesion } from '../lib/sesion';
import type { Rol } from '../lib/tipos';
import { avisar, confirmar, useAccion, useCarga } from '../lib/util';
import { Boton, Campo, Cargando, Chip, Chips, Pantalla, T, Tarjeta } from '../ui/base';

const EXPLICA: Record<Rol, string> = {
  vendedor: 'Recibe carros, asigna técnicos, vende y ve todas las órdenes. No ve costos ni ganancias.',
  tecnico: 'Ve solo las órdenes donde está asignado y lo que gana en ellas.',
  admin: 'Ve y cambia todo, incluidos costos, ganancias y equipo.',
  cliente: '',
};

export default function Equipo() {
  const { perfil } = useSesion();
  const { datos, error, cargando, recargar } = useCarga(repo.equipo);
  const [email, setEmail] = useState('');
  const [rol, setRol] = useState<Rol>('vendedor');
  const { ocupado, correr } = useAccion();

  const agregar = () =>
    correr(async () => {
      await repo.cambiarRol(email, rol);
      setEmail('');
      await recargar();
      avisar('Listo', 'La próxima vez que abra la app verá la versión del personal.');
    });
  const quitar = async (correo: string) => {
    if (await confirmar('Quitar acceso', `${correo} pasará a ser cliente y ya no verá los carros del taller.`, 'Quitar')) {
      correr(async () => { await repo.cambiarRol(correo, 'cliente'); await recargar(); });
    }
  };

  return (
    <Pantalla error={error} cargando={cargando} onRecargar={recargar}>
      <Tarjeta>
        <T v="seccion">Agregar personal</T>
        <T v="suave">La persona primero crea su cuenta en la app. Después escribe aquí su correo.</T>
        <Campo etiqueta="Correo" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} />
        <Chips>
          <Chip titulo="Vendedor" activo={rol === 'vendedor'} onPress={() => setRol('vendedor')} />
          <Chip titulo="Técnico" activo={rol === 'tecnico'} onPress={() => setRol('tecnico')} />
          <Chip titulo="Administrador" activo={rol === 'admin'} onPress={() => setRol('admin')} />
        </Chips>
        <T v="suave">{EXPLICA[rol]}</T>
        <Boton titulo="Dar acceso" onPress={agregar} ocupado={ocupado} desactivado={!email.includes('@')} />
      </Tarjeta>
      {!datos && !error ? <Cargando /> : null}
      {datos?.map((p) => (
        <Tarjeta key={p.id}>
          <View>
            <T v="fuerte">{p.nombre || p.email}</T>
            <T v="suave">{p.email} · {{ admin: 'Administrador', vendedor: 'Vendedor', tecnico: 'Técnico', cliente: '' }[p.rol]}</T>
          </View>
          {p.id !== perfil?.id ? <Boton titulo="Quitar acceso" tipo="peligro" onPress={() => quitar(p.email)} desactivado={ocupado} /> : null}
        </Tarjeta>
      ))}
    </Pantalla>
  );
}
