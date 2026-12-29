import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { repo } from './repo';
import type { Perfil } from './tipos';
import { mensajeError } from './util';

type Ctx = {
  perfil: Perfil | null;
  /** Error al recuperar la sesión guardada (por ejemplo, sin internet). */
  error: string;
  cargando: boolean;
  setPerfil: (p: Perfil | null) => void;
  refrescar: () => Promise<void>;
};
const Contexto = createContext<Ctx>(null!);
export const useSesion = () => useContext(Contexto);
/** Todo el equipo, técnicos incluidos. */
export const esPersonal = (p: Perfil | null) => !!p && p.rol !== 'cliente';
/** Ve todo el taller y vende. Un técnico solo ve sus órdenes. */
export const esOficina = (p: Perfil | null) => p?.rol === 'vendedor' || p?.rol === 'admin';

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  const refrescar = async () => {
    try {
      setPerfil(await repo.sesion());
      setError('');
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setCargando(false);
    }
  };
  useEffect(() => {
    refrescar();
  }, []);

  return (
    <Contexto.Provider value={{ perfil, error, cargando, setPerfil, refrescar }}>{children}</Contexto.Provider>
  );
}
