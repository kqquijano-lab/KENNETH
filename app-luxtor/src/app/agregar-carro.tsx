import { router } from 'expo-router';
import { useState } from 'react';
import { ES_DEMO, repo } from '../lib/repo';
import { avisar, useAccion } from '../lib/util';
import { Boton, Campo, Pantalla, T } from '../ui/base';

export default function AgregarCarro() {
  const [placa, setPlaca] = useState('');
  const [codigo, setCodigo] = useState('');
  const { ocupado, correr } = useAccion();
  const enviar = () => {
    if (!placa.trim() || !codigo.trim()) return avisar('Faltan datos', 'Escribe la placa y el código.');
    correr(async () => router.replace(`/vehiculo/${await repo.reclamarVehiculo(placa, codigo)}`));
  };
  return (
    <Pantalla>
      <T v="suave">El técnico te da un código cuando recibe tu carro. Así solo tú puedes ver su información.</T>
      <Campo etiqueta="Placa" placeholder="P123ABC" value={placa} onChangeText={setPlaca} autoCapitalize="characters" autoCorrect={false} />
      <Campo
        etiqueta="Código" value={codigo} onChangeText={setCodigo} autoCapitalize="characters" autoCorrect={false}
        ayuda={ES_DEMO ? 'Para probar: placa P456DEF, código LUXTR234.' : undefined}
      />
      <Boton titulo="Agregar carro" onPress={enviar} ocupado={ocupado} />
    </Pantalla>
  );
}
