import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { repo } from '../../lib/repo';
import { esOficina, esPersonal, useSesion } from '../../lib/sesion';
import { confirmar, useAccion, useCarga, whatsapp } from '../../lib/util';
import { Boton, Cargando, FotoCarro, nombreCarro, Pantalla, Placa, T, Tarjeta, Vacio } from '../../ui/base';
import { C } from '../../ui/tema';
import { TarjetaOrden } from '../../ui/TarjetaOrden';

export default function Vehiculo() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { perfil } = useSesion();
  const personal = esPersonal(perfil);
  const oficina = esOficina(perfil);
  const { datos, error, cargando, recargar } = useCarga(async () => {
    const [v, ordenes] = await Promise.all([repo.vehiculo(id), repo.ordenes(id)]);
    return { v, ordenes };
  }, id);
  const { ocupado, correr } = useAccion();
  const v = datos?.v;

  const renovar = async () => {
    const si = !v?.clienteId || (await confirmar(
      'Pasar a otro cliente',
      'Quien use el código nuevo verá todo el historial de este carro y el cliente actual dejará de verlo.',
      'Generar código',
    ));
    if (si) correr(async () => { await repo.renovarCodigo(id); await recargar(); });
  };

  return (
    <Pantalla error={error} cargando={cargando} onRecargar={recargar}>
      {!v && !error ? <Cargando /> : null}
      {v ? (
        <>
          <FotoCarro url={v.foto} alto={210} style={{ borderRadius: 18 }} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <T v="titulo" style={{ flexShrink: 1 }}>{v.marca} {v.linea}</T>
            <Placa>{v.placa}</Placa>
          </View>
          <Tarjeta>
            {[['Marca', v.marca], ['Línea', v.linea], ['Modelo', String(v.modelo)], ['Color', v.color],
              ...(personal ? [['Cliente', v.clienteNombre], ['Teléfono', v.clienteTelefono]] : [])].map(([k, x]) => (
              <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 16 }}>
                <T v="suave">{k}</T>
                <T style={{ flexShrink: 1, textAlign: 'right' }}>{x || 'Sin dato'}</T>
              </View>
            ))}
          </Tarjeta>

          {oficina ? (
            <>
              <Boton titulo="Nueva orden de trabajo" icono="add" onPress={() => router.push({ pathname: '/nueva-orden', params: { vehiculo: id } })} />
              <Boton titulo="Editar datos" tipo="linea" icono="create-outline" onPress={() => router.push({ pathname: '/editar-vehiculo', params: { id } })} />
              <Tarjeta>
                <T v="seccion">Acceso del cliente</T>
                {v.codigo ? (
                  <>
                    <T v="suave">El cliente crea su cuenta en la app, toca “Agregar mi carro” y escribe la placa y este código. Sirve una sola vez.</T>
                    <T selectable style={{ fontSize: 26, lineHeight: 36, letterSpacing: 4, color: C.ambar }}>{v.codigo}</T>
                    {v.clienteTelefono ? (
                      <Boton titulo="Enviar por WhatsApp" icono="logo-whatsapp" onPress={() => whatsapp(v.clienteTelefono,
                        `Hola${v.clienteNombre ? ` ${v.clienteNombre}` : ''}, ya puedes seguir tu ${nombreCarro(v)} en la app de Luxtor. En “Agregar mi carro” escribe la placa ${v.placa} y el código ${v.codigo}.`)} />
                    ) : null}
                  </>
                ) : (
                  <>
                    <T v="suave">{v.clienteId ? 'El cliente ya tiene este carro en su cuenta.' : 'Este carro no está en la cuenta de ningún cliente.'}</T>
                    <Boton titulo={v.clienteId ? 'Pasar a otro cliente' : 'Generar código'} tipo="linea" onPress={renovar} ocupado={ocupado} />
                  </>
                )}
              </Tarjeta>
            </>
          ) : null}

          <T v="seccion">Órdenes de trabajo</T>
          {datos.ordenes.length ? datos.ordenes.map((o) => <TarjetaOrden key={o.id} orden={o} />)
            : <Vacio icono="clipboard-outline" titulo="Todavía no hay órdenes" />}
        </>
      ) : null}
    </Pantalla>
  );
}
