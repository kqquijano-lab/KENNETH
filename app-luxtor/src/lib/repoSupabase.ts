import { createClient } from '@supabase/supabase-js';
import { File, UploadType } from 'expo-file-system';
import { AppState, Platform } from 'react-native';
import { almacenSesion } from './almacen';
import { CHECKLIST_BASE, WEB } from './catalogo';
import type { ArchivoLocal, Orden, Perfil, Repo, Vehiculo } from './tipos';
import { normalizar } from './util';
import { ventasSupabase } from './ventasSupabase';

const HORA = 3600;

const TRADUCCIONES: [RegExp, string][] = [
  [/invalid login credentials/i, 'El correo o la contraseña no son correctos.'],
  [/email not confirmed/i, 'Primero confirma tu correo con el enlace que te enviamos.'],
  [/already registered/i, 'Ya existe una cuenta con ese correo. Inicia sesión.'],
  [/different from the old password/i, 'Esa ya es tu contraseña. Escribe una distinta, o inicia sesión con ella.'],
  [/session.*(missing|not found)|refresh token|invalid jwt|token.*expired|expired.*token/i, 'El enlace venció o ya se usó. Pide uno nuevo.'],
  [/password should be/i, 'La contraseña es muy corta o muy fácil de adivinar.'],
  [/vehiculos_placa_key/i, 'Ya hay un vehículo registrado con esa placa.'],
  [/orden_firmas_orden_id/i, 'Ya hay una firma ahí. Desliza hacia abajo para actualizar.'],
  [/instaladores_distintos/i, 'El técnico 1 y el técnico 2 deben ser personas distintas.'],
  [/productos_codigo_key/i, 'Ya hay un producto con ese código.'],
  [/vehiculos_placa_check/i, 'La placa debe tener de 3 a 10 letras y números.'],
  [/network request failed|failed to fetch/i, 'No hay conexión. Revisa tu internet e intenta otra vez.'],
  [/cannot coerce/i, 'No se encontró, o esta cuenta no tiene acceso.'],
  [/not authorized/i, 'Todavía no podemos enviar correos a esa dirección. Escríbenos por WhatsApp.'],
  [/for security purposes|rate limit/i, 'Demasiados intentos. Espera unos minutos.'],
];
function fallar(e: { message: string }): never {
  throw new Error(TRADUCCIONES.find(([r]) => r.test(e.message))?.[1] ?? e.message);
}
function dato<T>(r: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (r.error) fallar(r.error);
  return r.data as NonNullable<T>;
}

export function crearRepoSupabase(url: string, llave: string): Repo {
  const sb = createClient(url, llave, {
    auth: { storage: almacenSesion, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  });
  if (Platform.OS !== 'web') {
    AppState.addEventListener('change', (s) =>
      s === 'active' ? sb.auth.startAutoRefresh() : sb.auth.stopAutoRefresh(),
    );
  }

  async function perfil(id: string): Promise<Perfil> {
    return dato(await sb.from('perfiles').select('id,nombre,email,telefono,rol').eq('id', id).single());
  }

  /** Enlaces temporales para archivos privados. */
  async function firmar(rutas: string[]): Promise<Map<string, string>> {
    if (!rutas.length) return new Map();
    const r = dato(await sb.storage.from('ordenes').createSignedUrls(rutas, HORA));
    return new Map(r.filter((x) => x.path && x.signedUrl).map((x) => [x.path!, x.signedUrl!]));
  }

  type Fila = Record<string, any>;
  const aVehiculo = (f: Fila, urls: Map<string, string>): Vehiculo => ({
    id: f.id,
    clienteId: f.cliente_id,
    clienteNombre: f.cliente_nombre,
    clienteTelefono: f.cliente_telefono,
    clienteNit: f.cliente_nit,
    clienteDireccion: f.cliente_direccion,
    placa: f.placa,
    marca: f.marca,
    linea: f.linea,
    modelo: f.modelo,
    color: f.color,
    codigo: f.codigo,
    foto: f.foto ? (urls.get(f.foto) ?? null) : null,
  });
  const aOrden = (f: Fila, urls: Map<string, string>): Orden => ({
    id: f.id,
    numero: f.numero,
    vehiculoId: f.vehiculo_id,
    sucursalId: f.sucursal_id,
    titulo: f.titulo,
    descripcion: f.descripcion,
    estado: f.estado,
    entregaEstimada: f.entrega_estimada,
    creado: f.creado,
    kilometraje: f.kilometraje,
    proximaFecha: f.proxima_fecha,
    proximaKm: f.proxima_km,
    proximaNota: f.proxima_nota,
    calificacion: f.calificacion,
    calificacionNota: f.calificacion_nota,
    calificacionOrigen: f.calificacion_origen,
    codigoPublico: f.codigo_publico,
    instaladorId: f.instalador_id,
    instalador2Id: f.instalador2_id,
    tecnico: f.tecnico,
    tecnico2: f.tecnico2,
    vendedor: f.vendedor,
    cono: f.cono,
    combustible: f.combustible,
    observaciones: f.observaciones,
    pertenencias: f.pertenencias,
    vehiculo: aVehiculo(f.vehiculos, urls),
  });

  /** Sube desde el disco sin cargar el video completo en memoria. Devuelve la ruta guardada. */
  async function subir(bucket: string, carpeta: string, a: ArchivoLocal): Promise<string> {
    const ext = /\.([a-z0-9]{1,5})$/i.exec(a.nombre)?.[1]?.toLowerCase() ?? (a.tipo === 'video' ? 'mp4' : 'jpg');
    const ruta = `${carpeta}${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    if (Platform.OS === 'web') {
      const blob = await (await fetch(a.uri)).blob();
      dato(await sb.storage.from(bucket).upload(ruta, blob, { contentType: a.mime }));
      return ruta;
    }
    const { signedUrl } = dato(await sb.storage.from(bucket).createSignedUploadUrl(ruta));
    const r = await new File(a.uri).upload(signedUrl, {
      httpMethod: 'PUT',
      uploadType: UploadType.BINARY_CONTENT,
      headers: { 'Content-Type': a.mime },
    });
    if (r.status === 413) throw new Error('El archivo es demasiado pesado. Prueba con un video más corto.');
    if (r.status >= 300) throw new Error(`No se pudo subir el archivo (${r.status}).`);
    return ruta;
  }
  const borrarDeStorage = (bucket: string, ruta: string) => sb.storage.from(bucket).remove([ruta]);

  /** Sube y registra; si el registro falla, no deja el archivo huérfano. */
  async function subirYGuardar(
    bucket: string,
    carpeta: string,
    a: ArchivoLocal,
    guardar: (ruta: string) => PromiseLike<{ error: { message: string } | null }>,
  ) {
    const ruta = await subir(bucket, carpeta, a);
    const { error } = await guardar(ruta);
    if (error) {
      await borrarDeStorage(bucket, ruta);
      fallar(error);
    }
  }

  const ok = (r: { error: { message: string } | null }) => {
    if (r.error) fallar(r.error);
  };

  return {
    ...ventasSupabase(sb, { dato, ok }),
    async sesion() {
      const { data } = await sb.auth.getSession();
      return data.session ? perfil(data.session.user.id) : null;
    },
    async entrar(email, clave) {
      const r = await sb.auth.signInWithPassword({ email: email.trim(), password: clave });
      if (r.error) fallar(r.error);
      return perfil(r.data.user.id);
    },
    async registrar(d) {
      const r = await sb.auth.signUp({
        email: d.email.trim(),
        password: d.clave,
        options: { data: { nombre: d.nombre.trim(), telefono: d.telefono.trim() } },
      });
      if (r.error) fallar(r.error);
      return r.data.session ? perfil(r.data.session.user.id) : null;
    },
    async pedirClave(email) {
      ok(await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${WEB}/clave` }));
    },
    async cambiarClave({ acceso, refresco }, clave) {
      dato(await sb.auth.setSession({ access_token: acceso, refresh_token: refresco }));
      const r = await sb.auth.updateUser({ password: clave });
      if (r.error) {
        await sb.auth.signOut({ scope: 'local' });
        fallar(r.error);
      }
      return perfil(r.data.user.id);
    },
    async salir() {
      ok(await sb.auth.signOut({ scope: 'local' }));
    },
    async eliminarCuenta() {
      ok(await sb.rpc('eliminar_mi_cuenta'));
      await sb.auth.signOut({ scope: 'local' });
    },
    async actualizarPerfil(d) {
      const { data } = await sb.auth.getSession();
      ok(await sb.from('perfiles').update(d).eq('id', data.session!.user.id));
    },

    async vehiculos() {
      const filas = dato(await sb.from('vehiculos').select('*').order('creado', { ascending: false }));
      const urls = await firmar(filas.flatMap((f) => (f.foto ? [f.foto] : [])));
      return filas.map((f) => aVehiculo(f, urls));
    },
    async vehiculo(id) {
      const f = dato(await sb.from('vehiculos').select('*').eq('id', id).single());
      return aVehiculo(f, await firmar(f.foto ? [f.foto] : []));
    },
    async guardarVehiculo(d, id) {
      const fila = {
        cliente_nombre: d.clienteNombre,
        cliente_telefono: d.clienteTelefono,
        cliente_nit: d.clienteNit,
        cliente_direccion: d.clienteDireccion,
        placa: normalizar(d.placa),
        marca: d.marca,
        linea: d.linea,
        modelo: d.modelo,
        color: d.color,
      };
      const t = sb.from('vehiculos');
      const r = dato(await (id ? t.update(fila).eq('id', id) : t.insert(fila)).select('id').single());
      return r.id;
    },
    async ponerFotoVehiculo(id, a) {
      const antes = dato(await sb.from('vehiculos').select('foto').eq('id', id).single());
      await subirYGuardar('ordenes', `vehiculos/${id}/`, a, (foto) =>
        sb.from('vehiculos').update({ foto }).eq('id', id),
      );
      if (antes.foto) await borrarDeStorage('ordenes', antes.foto);
    },
    async reclamarVehiculo(p_placa, p_codigo) {
      return dato(await sb.rpc('reclamar_vehiculo', { p_placa, p_codigo }));
    },
    async renovarCodigo(p_vehiculo) {
      return dato(await sb.rpc('renovar_codigo', { p_vehiculo }));
    },

    async ordenes(vehiculoId) {
      let q = sb.from('ordenes').select('*, vehiculos(*)').order('creado', { ascending: false });
      if (vehiculoId) q = q.eq('vehiculo_id', vehiculoId);
      const filas: Fila[] = dato(await q);
      const urls = await firmar([...new Set(filas.flatMap((f) => (f.vehiculos.foto ? [f.vehiculos.foto] : [])))]);
      return filas.map((f) => aOrden(f, urls));
    },
    async orden(id) {
      const f: Fila = dato(
        await sb
          .from('ordenes')
          .select('*, vehiculos(*), orden_trabajos(*), orden_checklist(*), orden_golpes(*), orden_archivos(*), orden_eventos(*), orden_firmas(*), garantias(*)')
          .eq('id', id)
          .single(),
      );
      const urls = await firmar([
        ...f.orden_archivos.map((a: Fila) => a.ruta),
        ...(f.vehiculos.foto ? [f.vehiculos.foto] : []),
      ]);
      const porPosicion = (a: Fila, b: Fila) => a.posicion - b.posicion;
      return {
        ...aOrden(f, urls),
        trabajos: f.orden_trabajos.sort(porPosicion),
        checklist: f.orden_checklist.sort(porPosicion),
        golpes: f.orden_golpes.sort((a: Fila, b: Fila) => a.creado.localeCompare(b.creado)),
        archivos: f.orden_archivos
          .sort((a: Fila, b: Fila) => b.creado.localeCompare(a.creado))
          .map((a: Fila) => ({ ...a, url: urls.get(a.ruta) ?? '' })),
        eventos: f.orden_eventos.sort((a: Fila, b: Fila) => a.id - b.id),
        firmas: f.orden_firmas,
        // Hay como máximo una por orden, así que llega sola y no en lista.
        garantia: f.garantias,
      } as Awaited<ReturnType<Repo['orden']>>;
    },
    async crearOrden(d) {
      return dato(
        await sb.rpc('crear_orden', {
          p_vehiculo: d.vehiculoId,
          p_sucursal: d.sucursalId,
          p_titulo: d.titulo,
          p_descripcion: d.descripcion,
          p_entrega: d.entregaEstimada,
          p_trabajos: d.trabajos,
          p_checklist: CHECKLIST_BASE,
          p_kilometraje: d.kilometraje,
        }),
      );
    },
    async cambiarEstado(id, estado) {
      ok(await sb.from('ordenes').update({ estado }).eq('id', id));
    },
    async marcarTrabajo(id, hecho) {
      ok(await sb.from('orden_trabajos').update({ hecho }).eq('id', id));
    },
    async agregarTrabajo(orden_id, nombre) {
      ok(await sb.from('orden_trabajos').insert({ orden_id, nombre, posicion: Math.floor(Date.now() / 1000) }));
    },
    async actualizarItem(id, d) {
      ok(await sb.from('orden_checklist').update(d).eq('id', id));
    },
    async completarChecklist(orden) {
      ok(await sb.from('orden_checklist').update({ estado: 'ok' }).eq('orden_id', orden).eq('estado', 'pendiente'));
    },
    async guardarOrden(id, { instaladorId, instalador2Id, ...d }) {
      // Lo que llega sin definir no se envía, así que no cambia.
      ok(await sb.from('ordenes').update({ ...d, instalador_id: instaladorId, instalador2_id: instalador2Id }).eq('id', id));
    },
    async calificar(p_orden, p_calificacion, p_nota) {
      ok(await sb.rpc('calificar_orden', { p_orden, p_calificacion, p_nota }));
    },
    async verCalificacion(p_codigo) {
      return dato(await sb.rpc('ver_calificacion', { p_codigo }));
    },
    async calificarConCodigo(p_codigo, p_calificacion, p_nota) {
      ok(await sb.rpc('calificar_con_codigo', { p_codigo, p_calificacion, p_nota }));
    },
    async insumos(f) {
      let q = sb.from('orden_insumos').select('*').order('creado').limit(1000);
      if (f.ordenId) q = q.eq('orden_id', f.ordenId);
      if (f.desde) q = q.gte('creado', f.desde);
      if (f.hasta) q = q.lt('creado', f.hasta);
      return dato(await q).map((i: Fila) => ({ id: i.id, ordenId: i.orden_id, tecnicoId: i.tecnico_id, nombre: i.nombre, cantidad: i.cantidad, costo: Number(i.costo), creado: i.creado }));
    },
    async anotarInsumo(orden_id, { tecnicoId, nombre, cantidad, costo }) {
      ok(await sb.from('orden_insumos').insert({ orden_id, tecnico_id: tecnicoId, nombre, cantidad, costo }));
    },
    async quitarInsumo(id) {
      const r = dato(await sb.from('orden_insumos').delete().eq('id', id).select('id'));
      if (!r.length) throw new Error('Solo quien lo anotó o un administrador puede quitarlo.');
    },
    async gananciasTecnicos(p_desde, p_hasta) {
      const r: Fila[] = dato(await sb.rpc('ganancias_tecnicos', { p_desde, p_hasta }));
      return r.map((g) => ({
        tecnicoId: g.tecnico_id, tecnico: g.tecnico, ordenId: g.orden_id, numero: g.numero, titulo: g.titulo, carro: g.carro, fecha: g.fecha, cobrada: g.cobrada,
        instalacion: Number(g.instalacion), comision: Number(g.comision), tecnicos: g.tecnicos, ganado: Number(g.ganado),
        calificacion: g.calificacion, calificacionNota: g.calificacion_nota, calificacionOrigen: g.calificacion_origen,
      }));
    },
    async comision() {
      return Number((dato(await sb.from('ajustes').select('comision_tecnico').single()) as Fila).comision_tecnico);
    },
    async cambiarComision(comision_tecnico) {
      ok(await sb.from('ajustes').update({ comision_tecnico }).eq('id', true));
    },
    async guardarGarantia(orden_id, { factura, sticker, marchamo, sellos, productos }, id) {
      const fila = { factura, sticker, marchamo, sellos, productos };
      const t = sb.from('garantias');
      ok(await (id ? t.update(fila).eq('id', id) : t.insert({ ...fila, orden_id })));
    },
    async firmar(orden_id, { documento, papel, nombre, trazo }) {
      ok(await sb.from('orden_firmas').insert({ orden_id, documento, papel, nombre, trazo }));
    },
    async quitarFirma(id) {
      // Sin permiso el servidor no da error: simplemente no borra nada.
      const r = dato(await sb.from('orden_firmas').delete().eq('id', id).select('id'));
      if (!r.length) throw new Error('Solo un administrador puede quitar una firma.');
    },
    async guardarRevision(id, d) {
      ok(
        await sb
          .from('ordenes')
          .update({ proxima_fecha: d.proximaFecha, proxima_km: d.proximaKm, proxima_nota: d.proximaNota })
          .eq('id', id),
      );
    },
    async agregarGolpe(orden_id, g) {
      ok(await sb.from('orden_golpes').insert({ orden_id, ...g }));
    },
    async anotarGolpe(id, nota) {
      ok(await sb.from('orden_golpes').update({ nota }).eq('id', id));
    },
    async borrarGolpe(id) {
      ok(await sb.from('orden_golpes').delete().eq('id', id));
    },
    async subirArchivo(orden_id, modulo, a, nota) {
      await subirYGuardar('ordenes', `${orden_id}/`, a, (ruta) =>
        sb.from('orden_archivos').insert({ orden_id, modulo, tipo: a.tipo, ruta, nombre: a.nombre, nota }),
      );
    },
    async borrarArchivo(id) {
      const f = dato(await sb.from('orden_archivos').delete().eq('id', id).select('ruta').single());
      await borrarDeStorage('ordenes', f.ruta);
    },

    async sucursales() {
      return dato(
        await sb.from('sucursales').select('id,nombre,direccion,horario,telefono,mapa').eq('activa', true).order('orden'),
      );
    },
    async fototeca() {
      const filas = dato(await sb.from('fototeca').select('*').order('creado', { ascending: false }));
      return filas.map((f) => ({ ...f, url: sb.storage.from('fototeca').getPublicUrl(f.ruta).data.publicUrl }));
    },
    async agregarFototeca(d, a) {
      await subirYGuardar('fototeca', '', a, (ruta) => sb.from('fototeca').insert({ ...d, ruta }));
    },

    async equipo() {
      return dato(
        await sb.from('perfiles').select('id,nombre,email,telefono,rol').neq('rol', 'cliente').order('nombre'),
      );
    },
    async cambiarRol(p_email, p_rol) {
      ok(await sb.rpc('cambiar_rol', { p_email, p_rol }));
    },
  };
}
