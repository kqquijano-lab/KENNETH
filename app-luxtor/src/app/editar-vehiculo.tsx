import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { deCamara, deGaleria } from '../lib/elegir';
import { repo } from '../lib/repo';
import type { ArchivoLocal, ClienteVenta } from '../lib/tipos';
import { avisar, mensajeError, normalizar, useAccion } from '../lib/util';
import { Boton, Campo, Cargando, FotoCarro, Pantalla, T } from '../ui/base';

const VACIO = { placa: '', marca: '', linea: '', modelo: '', color: '', clienteNombre: '', clienteTelefono: '', clienteNit: '', clienteDireccion: '' };

/** Registrar un vehículo nuevo o, con ?id=, editar uno existente. */
export default function EditarVehiculo() {
  const { id: idParam } = useLocalSearchParams<{ id?: string }>();
  // Tras crear el vehículo se recuerda su id: si solo falla la foto, reintentar no lo duplica.
  const [id, setId] = useState(idParam);
  const [f, setF] = useState(VACIO);
  const [fotoActual, setFotoActual] = useState<string | null>(null);
  const [foto, setFoto] = useState<ArchivoLocal | null>(null);
  const [cargando, setCargando] = useState(!!idParam);
  const [clientes, setClientes] = useState<ClienteVenta[]>([]);
  const { ocupado, correr } = useAccion();
  const pon = (k: keyof typeof VACIO) => (v: string) => setF((x) => ({ ...x, [k]: v }));

  useEffect(() => {
    // Solo ayuda a no escribir de nuevo; si falla, se escribe a mano.
    repo.clientesVenta().then(setClientes, () => {});
  }, []);
  useEffect(() => {
    if (!idParam) return;
    repo.vehiculo(idParam).then(
      (v) => {
        setF({ ...v, modelo: String(v.modelo) });
        setFotoActual(v.foto);
        setCargando(false);
      },
      (e) => {
        avisar('No se pudo abrir', mensajeError(e));
        router.back();
      },
    );
  }, [idParam]);

  const guardar = () => {
    const placa = normalizar(f.placa);
    const modelo = Number(f.modelo);
    if (!/^[A-Z0-9]{3,10}$/.test(placa)) return avisar('Revisa la placa', 'Debe tener de 3 a 10 letras y números.');
    if (!f.marca.trim() || !f.linea.trim()) return avisar('Faltan datos', 'Escribe la marca y la línea.');
    if (!Number.isInteger(modelo) || modelo < 1900 || modelo > new Date().getFullYear() + 2) {
      return avisar('Revisa el modelo', 'Escribe el año, por ejemplo 2022.');
    }
    correr(async () => {
      const x = await repo.guardarVehiculo(
        {
          placa, modelo, marca: f.marca.trim(), linea: f.linea.trim(), color: f.color.trim(),
          clienteNombre: f.clienteNombre.trim(), clienteTelefono: f.clienteTelefono.trim(),
          clienteNit: f.clienteNit.trim().toUpperCase(), clienteDireccion: f.clienteDireccion.trim(),
        },
        id,
      );
      setId(x);
      if (foto) await repo.ponerFotoVehiculo(x, foto);
      if (idParam) router.back();
      else router.replace({ pathname: '/nueva-orden', params: { vehiculo: x } });
    });
  };

  const buscado = normalizar(f.clienteNombre);
  const conocidos = buscado.length < 2 ? [] : clientes.filter((c) => c.nombre !== f.clienteNombre && normalizar(c.nombre).includes(buscado)).slice(0, 5);

  if (cargando) return <Pantalla><Cargando /></Pantalla>;
  return (
    <Pantalla>
      <FotoCarro url={foto?.uri ?? fotoActual} alto={190} style={{ borderRadius: 18 }} />
      <Boton titulo="Tomar foto" tipo="linea" icono="camera-outline" desactivado={ocupado} onPress={() => correr(async () => setFoto((await deCamara('foto'))[0] ?? foto))} />
      <Boton titulo="Elegir de la galería" tipo="linea" icono="image-outline" desactivado={ocupado} onPress={() => correr(async () => setFoto((await deGaleria())[0] ?? foto))} />
      <T v="seccion">Datos del vehículo</T>
      <Campo etiqueta="Placa" placeholder="P123ABC" value={f.placa} onChangeText={pon('placa')} autoCapitalize="characters" autoCorrect={false} />
      <Campo etiqueta="Marca" placeholder="Toyota" value={f.marca} onChangeText={pon('marca')} />
      <Campo etiqueta="Línea" placeholder="Hilux" value={f.linea} onChangeText={pon('linea')} />
      <Campo etiqueta="Modelo (año)" placeholder="2022" value={f.modelo} onChangeText={pon('modelo')} keyboardType="number-pad" maxLength={4} />
      <Campo etiqueta="Color" placeholder="Gris" value={f.color} onChangeText={pon('color')} />
      <T v="seccion">Cliente</T>
      <Campo etiqueta="Nombre del cliente" value={f.clienteNombre} onChangeText={pon('clienteNombre')} />
      {conocidos.map((c) => (
        <Boton key={c.id} titulo={`${c.nombre} · ${c.nit}`} tipo="linea" icono="person-outline"
          onPress={() => setF((x) => ({ ...x, clienteNombre: c.nombre, clienteNit: c.nit, clienteTelefono: c.telefono || x.clienteTelefono, clienteDireccion: c.direccion || x.clienteDireccion }))} />
      ))}
      <Campo etiqueta="NIT" placeholder="CF" value={f.clienteNit} onChangeText={pon('clienteNit')} autoCapitalize="characters" autoCorrect={false} />
      <Campo etiqueta="Teléfono del cliente" value={f.clienteTelefono} onChangeText={pon('clienteTelefono')} keyboardType="phone-pad" ayuda="Se usa para avisarle por WhatsApp." />
      <Campo etiqueta="Dirección" value={f.clienteDireccion} onChangeText={pon('clienteDireccion')} />
      <Boton titulo={idParam ? 'Guardar cambios' : 'Guardar y crear orden'} onPress={guardar} ocupado={ocupado} />
    </Pantalla>
  );
}
