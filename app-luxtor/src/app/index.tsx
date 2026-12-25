import { Redirect } from 'expo-router';
import { esPersonal, useSesion } from '../lib/sesion';
import { Pantalla } from '../ui/base';

export default function Inicio() {
  const { perfil, error, refrescar } = useSesion();
  // Sin internet al abrir: se conserva la sesión y se ofrece reintentar.
  if (error) return <Pantalla conTabs error={error} onRecargar={refrescar}>{null}</Pantalla>;
  if (!perfil) return <Redirect href="/entrar" />;
  return <Redirect href={esPersonal(perfil) ? '/personal' : '/cliente'} />;
}
