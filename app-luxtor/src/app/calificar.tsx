import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { repo } from '../lib/repo';
import { useAccion, useCarga } from '../lib/util';
import { Cargando, Marca, Pantalla, T, Tarjeta, Vacio } from '../ui/base';
import { FormularioCalificacion } from '../ui/Recepcion';

/** Se abre con el enlace que recibe el cliente por WhatsApp. No pide cuenta. */
export default function PantallaCalificar() {
  const { c = '' } = useLocalSearchParams<{ c: string }>();
  const { datos, error, recargar } = useCarga(async () => ({ t: await repo.verCalificacion(c) }), c);
  const [gracias, setGracias] = useState(false);
  const { ocupado, correr } = useAccion();
  const t = datos?.t;
  return (
    <Pantalla error={error} onRecargar={recargar}>
      <View style={{ alignItems: 'center' }}><Marca ancho={200} /></View>
      {!datos && !error ? <Cargando /> : null}
      {datos && !t ? <Vacio icono="help-circle-outline" titulo="Este enlace no es válido" /> : null}
      {gracias || t?.calificada ? <Vacio icono="heart-outline" titulo="¡Gracias por tu calificación!" texto="Nos ayuda a atenderte mejor." />
        : t && !t.lista ? <Vacio icono="time-outline" titulo="Todavía estamos trabajando en tu carro" texto="Podrás calificar cuando esté listo." />
          : t ? (
            <Tarjeta>
              <T v="seccion">¿Cómo te atendimos?</T>
              <T>{t.carro}: {t.titulo}</T>
              {t.tecnico ? <T v="suave">Técnico: {t.tecnico}</T> : null}
              <FormularioCalificacion inicial={null} nota="" ocupado={ocupado} onEnviar={(x, nota) => correr(async () => { await repo.calificarConCodigo(c, x, nota); setGracias(true); })} />
            </Tarjeta>
          ) : null}
    </Pantalla>
  );
}
