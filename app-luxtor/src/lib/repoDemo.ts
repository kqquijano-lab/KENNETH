import AsyncStorage from '@react-native-async-storage/async-storage';
import { CHECKLIST_BASE, SUCURSALES } from './catalogo';
import type { Archivo, Evento, Firma, FotoGaleria, GananciaTecnico, Garantia, Golpe, Insumo, ItemChecklist, Orden, Perfil, Repo, Trabajo, Vehiculo } from './tipos';
import { enDias, enMeses, normalizar } from './util';
import { semillaVentas, ventasDemo, type BDVentas } from './ventasDemo';

// Datos de ejemplo guardados solo en este teléfono. Se usan mientras no haya servidor conectado.
type DeOrden<T> = T & { ordenId: string };
type BD = {
  sesion: string | null;
  perfiles: Perfil[];
  vehiculos: Vehiculo[];
  ordenes: Omit<Orden, 'vehiculo'>[];
  trabajos: DeOrden<Trabajo>[];
  checklist: DeOrden<ItemChecklist>[];
  golpes: DeOrden<Golpe>[];
  archivos: DeOrden<Archivo>[];
  eventos: DeOrden<Evento>[];
  firmas: DeOrden<Firma>[];
  garantias: DeOrden<Garantia>[];
  insumos: Insumo[];
  /** Se copia al terminar cada orden. */
  comisiones: Record<string, { terminada: string; comision: number }>;
  comision: number;
  fototeca: FotoGaleria[];
} & BDVentas;

export const DEMO_CLIENTE = 'cliente@demo';
export const DEMO_PERSONAL = 'personal@demo';
export const DEMO_TECNICO = 'tecnico@demo';
const CLAVE = 'luxtor.demo.v5';
let contador = 0;
const id = () => `${Date.now().toString(36)}${(contador++).toString(36)}`;
const hace = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();
const codigo = () => {
  const l = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 8 }, () => l[Math.floor(Math.random() * l.length)]).join('');
};
const EN_BLANCO = {
  kilometraje: null, proximaFecha: null, proximaKm: null, proximaNota: '', calificacion: null, calificacionNota: '', calificacionOrigen: null,
  instaladorId: null, instalador2Id: null, tecnico: '', tecnico2: '', vendedor: '',
  cono: '', combustible: null, observaciones: '', pertenencias: '',
};
const enBlanco = () => ({ ...EN_BLANCO, codigoPublico: id() });
const listaBase = (ordenId: string, estado: ItemChecklist['estado']) =>
  CHECKLIST_BASE.map((c) => ({ ...c, id: id(), ordenId, estado, nota: '' }));

function semilla(): BD {
  const carro = (v: Partial<Vehiculo>): Vehiculo => ({
    id: id(), clienteId: null, clienteNombre: '', clienteTelefono: '', clienteNit: '', clienteDireccion: '', placa: '', marca: '', linea: '',
    modelo: 2020, color: '', codigo: null, foto: null, ...v,
  });
  const checklist = [...listaBase('o1', 'ok'), ...listaBase('o2', 'ok'), ...listaBase('o3', 'pendiente')];
  Object.assign(checklist[0], { estado: 'detalle', nota: 'Rayón leve en la puerta trasera derecha.' });
  return {
    sesion: null,
    perfiles: [
      { id: 'c1', nombre: 'Cliente de ejemplo', email: DEMO_CLIENTE, telefono: '', rol: 'cliente' },
      { id: 't1', nombre: 'Personal de ejemplo', email: DEMO_PERSONAL, telefono: '', rol: 'admin' },
      { id: 't2', nombre: 'Técnico de ejemplo', email: DEMO_TECNICO, telefono: '', rol: 'tecnico' },
      { id: 't3', nombre: 'Otro técnico', email: 'tecnico2@demo', telefono: '', rol: 'tecnico' },
    ],
    vehiculos: [
      carro({ id: 'v1', clienteId: 'c1', clienteNombre: 'Cliente de ejemplo', placa: 'P123ABC', marca: 'Toyota', linea: 'Hilux', modelo: 2022, color: 'Gris' }),
      carro({ id: 'v2', clienteNombre: 'Otro cliente', placa: 'P456DEF', marca: 'Kia', linea: 'Picanto', modelo: 2026, color: 'Rojo', codigo: 'LUXTR234' }),
      carro({ id: 'v3', clienteNombre: 'Cliente frecuente', clienteTelefono: '55550000', placa: 'P789GHI', marca: 'Honda', linea: 'Civic', modelo: 2019, color: 'Negro' }),
    ],
    ordenes: [
      { id: 'o1', numero: 3, vehiculoId: 'v1', sucursalId: 'amatitlan', titulo: 'Iluminación y barra LED', descripcion: 'Neblineras tricolor, barra LED en el techo y luces bajas LED.', estado: 'en_proceso', entregaEstimada: enDias(2), creado: hace(28), ...enBlanco(), kilometraje: 85000, tecnico: 'Técnico de ejemplo', instaladorId: 't2' },
      { id: 'o2', numero: 2, vehiculoId: 'v1', sucursalId: 'escuintla', titulo: 'Polarizado completo', descripcion: '', estado: 'entregado', entregaEstimada: null, creado: hace(24 * 90), ...enBlanco() },
      { id: 'o3', numero: 4, vehiculoId: 'v2', sucursalId: 'amatitlan', titulo: 'Pantalla y car audio', descripcion: '', estado: 'recibido', entregaEstimada: enDias(3), creado: hace(2), ...enBlanco() },
      { id: 'o4', numero: 1, vehiculoId: 'v3', sucursalId: 'amatitlan', titulo: 'Silvines', descripcion: '', estado: 'entregado', entregaEstimada: null, creado: hace(24 * 200), ...enBlanco(), proximaFecha: enMeses(-1), proximaNota: 'Alinear luces' },
    ],
    trabajos: [
      { id: 'w1', ordenId: 'o1', nombre: 'Neblineras', hecho: true },
      { id: 'w2', ordenId: 'o1', nombre: 'Iluminación LED', hecho: true },
      { id: 'w3', ordenId: 'o1', nombre: 'Barra LED', hecho: false },
      { id: 'w4', ordenId: 'o2', nombre: 'Polarizado', hecho: true },
      { id: 'w5', ordenId: 'o3', nombre: 'Pantalla', hecho: false },
      { id: 'w6', ordenId: 'o3', nombre: 'Car audio', hecho: false },
    ],
    checklist,
    golpes: [
      { id: 'g1', ordenId: 'o1', tipo: 'rayon', x: 0.6, y: 0.11, nota: 'Rayón leve en la puerta trasera.' },
      { id: 'g2', ordenId: 'o1', tipo: 'golpe', x: 0.05, y: 0.62, nota: '' },
    ],
    archivos: [],
    eventos: [
      { id: 'e1', ordenId: 'o1', estado: 'recibido', creado: hace(28) },
      { id: 'e2', ordenId: 'o1', estado: 'diagnostico', creado: hace(26) },
      { id: 'e3', ordenId: 'o1', estado: 'en_proceso', creado: hace(20) },
      { id: 'e4', ordenId: 'o2', estado: 'recibido', creado: hace(24 * 90) },
      { id: 'e5', ordenId: 'o2', estado: 'entregado', creado: hace(24 * 89) },
      { id: 'e7', ordenId: 'o4', estado: 'entregado', creado: hace(24 * 199) },
      { id: 'e6', ordenId: 'o3', estado: 'recibido', creado: hace(2) },
    ],
    firmas: [],
    garantias: [],
    insumos: [],
    comisiones: {},
    comision: 40,
    fototeca: [],
    ...semillaVentas(hace),
  };
}

export function crearRepoDemo(): Repo {
  let bd: Promise<BD> | null = null;
  const leer = () =>
    (bd ??= AsyncStorage.getItem(CLAVE).then((t) => (t ? (JSON.parse(t) as BD) : semilla())));
  async function cambiar<T>(f: (b: BD) => T): Promise<T> {
    const b = await leer();
    const r = f(b);
    await AsyncStorage.setItem(CLAVE, JSON.stringify(b));
    return r;
  }
  const buscar = <T extends { id: string }>(l: T[], x: string): T => {
    const r = l.find((y) => y.id === x);
    if (!r) throw new Error('No se encontró.');
    return r;
  };
  const firmado = (b: BD, ordenId: string, documento: Firma['documento']) => {
    if (b.firmas.some((f) => f.ordenId === ordenId && f.documento === documento && f.papel === 'cliente')) {
      throw new Error('El cliente ya firmó este documento. Para corregirlo, un administrador debe quitar la firma.');
    }
  };
  const yo = (b: BD) => b.perfiles.find((p) => p.id === b.sesion) ?? null;
  // Copias, para que React note los cambios.
  const copia = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
  /** Un técnico solo ve las órdenes donde está asignado. */
  const misOrdenes = (b: BD) => {
    const p = yo(b);
    return p?.rol === 'tecnico' ? b.ordenes.filter((o) => [o.instaladorId, o.instalador2Id].includes(p.id)) : b.ordenes;
  };
  const misVehiculos = (b: BD) => {
    const p = yo(b);
    if (p?.rol === 'tecnico') return b.vehiculos.filter((v) => misOrdenes(b).some((o) => o.vehiculoId === v.id));
    return p?.rol === 'cliente' ? b.vehiculos.filter((v) => v.clienteId === p.id) : b.vehiculos;
  };

  return {
    ...ventasDemo({ leer, cambiar, copia, buscar, id, quien: (b) => yo(b as BD), vendedores: (b) => (b as BD).perfiles.filter((p) => p.rol !== 'cliente') }),
    sesion: async () => copia(yo(await leer())),
    entrar: (email) =>
      cambiar((b) => {
        const p = b.perfiles.find((x) => x.email === email.trim().toLowerCase());
        if (!p) throw new Error('En el modo demostración usa los botones de ejemplo o crea una cuenta.');
        b.sesion = p.id;
        return copia(p);
      }),
    registrar: (d) =>
      cambiar((b) => {
        const email = d.email.trim().toLowerCase();
        if (b.perfiles.some((x) => x.email === email)) throw new Error('Ya existe una cuenta con ese correo.');
        const p: Perfil = { id: id(), nombre: d.nombre.trim(), email, telefono: d.telefono.trim(), rol: 'cliente' };
        b.perfiles.push(p);
        b.sesion = p.id;
        return copia(p);
      }),
    pedirClave: async () => {},
    cambiarClave: async () => { throw new Error('En la demostración no hay contraseñas.'); },
    salir: () => cambiar((b) => void (b.sesion = null)),
    eliminarCuenta: () =>
      cambiar((b) => {
        const p = yo(b);
        if (p?.email === DEMO_CLIENTE || p?.email === DEMO_PERSONAL) {
          throw new Error('Las cuentas de ejemplo no se pueden eliminar.');
        }
        b.vehiculos.forEach((v) => v.clienteId === p?.id && (v.clienteId = null));
        b.perfiles = b.perfiles.filter((x) => x !== p);
        b.sesion = null;
      }),
    actualizarPerfil: (d) => cambiar((b) => void Object.assign(yo(b)!, d)),

    vehiculos: async () => copia(misVehiculos(await leer())),
    vehiculo: async (x) => copia(buscar(misVehiculos(await leer()), x)),
    guardarVehiculo: (d, x) =>
      cambiar((b) => {
        const placa = normalizar(d.placa);
        if (b.vehiculos.some((v) => v.placa === placa && v.id !== x)) {
          throw new Error('Ya hay un vehículo registrado con esa placa.');
        }
        if (x) {
          Object.assign(buscar(b.vehiculos, x), d, { placa });
          return x;
        }
        const v: Vehiculo = { ...d, placa, id: id(), clienteId: null, codigo: codigo(), foto: null };
        b.vehiculos.unshift(v);
        return v.id;
      }),
    ponerFotoVehiculo: (x, a) => cambiar((b) => void (buscar(b.vehiculos, x).foto = a.uri)),
    reclamarVehiculo: (placa, cod) =>
      cambiar((b) => {
        const v = b.vehiculos.find((x) => x.placa === normalizar(placa) && x.codigo && x.codigo === normalizar(cod));
        if (!v) throw new Error('La placa y el código no coinciden, o el código ya se usó');
        v.clienteId = b.sesion;
        v.codigo = null;
        return v.id;
      }),
    renovarCodigo: (x) => cambiar((b) => (buscar(b.vehiculos, x).codigo = codigo())),

    async ordenes(vehiculoId) {
      const b = await leer();
      const vs = misVehiculos(b);
      return copia(
        misOrdenes(b)
          .filter((o) => (!vehiculoId || o.vehiculoId === vehiculoId) && vs.some((v) => v.id === o.vehiculoId))
          .map((o) => ({ ...o, vehiculo: buscar(vs, o.vehiculoId) }))
          .sort((a, c) => c.creado.localeCompare(a.creado)),
      );
    },
    async orden(x) {
      const b = await leer();
      const o = buscar(misOrdenes(b), x);
      const de = <T extends { ordenId: string }>(l: T[]) => l.filter((y) => y.ordenId === x);
      return copia({
        ...o,
        vehiculo: buscar(misVehiculos(b), o.vehiculoId),
        trabajos: de(b.trabajos),
        checklist: de(b.checklist),
        golpes: de(b.golpes),
        archivos: de(b.archivos).reverse(),
        eventos: de(b.eventos),
        firmas: de(b.firmas),
        garantia: de(b.garantias)[0] ?? null,
      });
    },
    crearOrden: (d) =>
      cambiar((b) => {
        const { trabajos, ...resto } = d;
        const creado = new Date().toISOString();
        const o = { ...enBlanco(), ...resto, id: id(), numero: Math.max(0, ...b.ordenes.map((y) => y.numero)) + 1, estado: 'recibido' as const, creado };
        b.ordenes.push(o);
        b.trabajos.push(...trabajos.map((nombre) => ({ id: id(), ordenId: o.id, nombre, hecho: false })));
        b.checklist.push(...listaBase(o.id, 'pendiente'));
        b.eventos.push({ id: id(), ordenId: o.id, estado: 'recibido', creado });
        return o.id;
      }),
    cambiarEstado: (x, estado) =>
      cambiar((b) => {
        const o = buscar(b.ordenes, x);
        if (o.estado === estado) return;
        o.estado = estado;
        if (['listo', 'entregado'].includes(estado)) b.comisiones[x] ??= { terminada: new Date().toISOString(), comision: b.comision };
        b.eventos.push({ id: id(), ordenId: x, estado, creado: new Date().toISOString() });
      }),
    marcarTrabajo: (x, hecho) => cambiar((b) => void (buscar(b.trabajos, x).hecho = hecho)),
    agregarTrabajo: (ordenId, nombre) => cambiar((b) => void b.trabajos.push({ id: id(), ordenId, nombre, hecho: false })),
    actualizarItem: (x, d) =>
      cambiar((b) => {
        const i = buscar(b.checklist, x);
        firmado(b, i.ordenId, 'checklist');
        Object.assign(i, d);
      }),
    completarChecklist: (x) =>
      cambiar((b) => {
        firmado(b, x, 'checklist');
        b.checklist.forEach((i) => i.ordenId === x && i.estado === 'pendiente' && (i.estado = 'ok'));
      }),
    guardarOrden: (x, d) =>
      cambiar((b) => {
        if ('cono' in d) firmado(b, x, 'checklist');
        Object.assign(buscar(b.ordenes, x), d);
      }),
    verCalificacion: async (c) => {
      const b = await leer();
      const o = b.ordenes.find((y) => y.codigoPublico === c);
      if (!o) return null;
      const v = buscar(b.vehiculos, o.vehiculoId);
      return { titulo: o.titulo, carro: `${v.marca} ${v.linea}`, tecnico: o.tecnico, lista: ['listo', 'entregado'].includes(o.estado), calificada: o.calificacionOrigen === 'cliente' };
    },
    calificarConCodigo: (x, calificacion, calificacionNota) =>
      cambiar((b) => {
        const o = b.ordenes.find((y) => y.codigoPublico === x);
        if (!o || o.calificacionOrigen === 'cliente') throw new Error('Este trabajo ya se calificó o todavía no está listo.');
        Object.assign(o, { calificacion, calificacionNota, calificacionOrigen: 'cliente' });
      }),
    insumos: async (f) =>
      copia((await leer()).insumos.filter((i) => (!f.ordenId || i.ordenId === f.ordenId) && (!f.desde || i.creado >= f.desde) && (!f.hasta || i.creado < f.hasta))),
    anotarInsumo: (ordenId, d) => cambiar((b) => void b.insumos.push({ ...d, id: id(), ordenId, creado: new Date().toISOString() })),
    quitarInsumo: (x) => cambiar((b) => void (b.insumos = b.insumos.filter((i) => i.id !== x))),
    async gananciasTecnicos(desde, hasta) {
      const b = await leer();
      const p = yo(b)!;
      const filas = b.ordenes.flatMap((o): GananciaTecnico[] => {
        const c = b.comisiones[o.id];
        const quienes = [o.instaladorId, o.instalador2Id].filter((x) => x !== null);
        if (!c || !['listo', 'entregado'].includes(o.estado)) return [];
        const v = buscar(b.vehiculos, o.vehiculoId);
        const ventas = b.ventas.filter((y) => y.ordenId === o.id && !y.anulada);
        return (ventas.length ? ventas : [null]).flatMap((venta) => quienes.map((t) => {
          const instalacion = (venta?.items ?? []).filter((i) => !i.esInsumo && (!i.productoId || buscar(b.productos, i.productoId).esServicio)).reduce((n, i) => n + i.cantidad * i.precio, 0);
          return {
            tecnicoId: t, tecnico: buscar(b.perfiles, t).nombre, ordenId: o.id, numero: o.numero, titulo: o.titulo, carro: `${v.marca} ${v.linea} · ${v.placa}`,
            fecha: venta && venta.creado > c.terminada ? venta.creado : c.terminada, cobrada: !!venta, instalacion, comision: c.comision, tecnicos: quienes.length,
            ganado: Math.round((instalacion * c.comision) / quienes.length) / 100,
            calificacion: o.calificacion, calificacionNota: o.calificacionNota, calificacionOrigen: o.calificacionOrigen,
          };
        }));
      });
      return filas.filter((g) => g.fecha >= desde && g.fecha < hasta && (p.rol === 'admin' || g.tecnicoId === p.id)).sort((a, c) => c.fecha.localeCompare(a.fecha));
    },
    comision: async () => (await leer()).comision,
    cambiarComision: (n) => cambiar((b) => void (b.comision = n)),
    calificar: (x, c, nota) =>
      cambiar((b) => {
        const o = buscar(b.ordenes, x);
        if (!['listo', 'entregado'].includes(o.estado)) throw new Error('Se califica cuando el carro está listo.');
        const p = yo(b)!;
        if ([o.instaladorId, o.instalador2Id].includes(p.id)) throw new Error('Quien hizo el trabajo no puede anotar su propia calificación.');
        Object.assign(o, { calificacion: c, calificacionNota: nota, calificacionOrigen: p.rol === 'cliente' ? 'cliente' : 'taller' });
      }),
    guardarGarantia: (ordenId, d, x) =>
      cambiar((b) => {
        firmado(b, ordenId, 'garantia');
        if (x) Object.assign(buscar(b.garantias, x), d);
        else b.garantias.push({ ...d, id: id(), ordenId, numero: b.garantias.length + 1, fecha: enDias(0) });
      }),
    firmar: (ordenId, f) => cambiar((b) => void b.firmas.push({ ...f, id: id(), ordenId, creado: new Date().toISOString() })),
    quitarFirma: (x) => cambiar((b) => void (b.firmas = b.firmas.filter((f) => f.id !== x))),
    guardarRevision: (x, d) => cambiar((b) => void Object.assign(buscar(b.ordenes, x), d)),
    agregarGolpe: (ordenId, g) => cambiar((b) => void b.golpes.push({ ...g, id: id(), ordenId })),
    anotarGolpe: (x, nota) => cambiar((b) => void (buscar(b.golpes, x).nota = nota)),
    borrarGolpe: (x) => cambiar((b) => void (b.golpes = b.golpes.filter((g) => g.id !== x))),
    subirArchivo: (ordenId, modulo, a, nota) =>
      cambiar(
        (b) =>
          void b.archivos.push({ id: id(), ordenId, modulo, tipo: a.tipo, url: a.uri, nombre: a.nombre, nota, creado: new Date().toISOString() }),
      ),
    borrarArchivo: (x) => cambiar((b) => void (b.archivos = b.archivos.filter((a) => a.id !== x))),

    sucursales: async () => SUCURSALES,
    fototeca: async () => copia((await leer()).fototeca),
    agregarFototeca: (d, a) => cambiar((b) => void b.fototeca.unshift({ ...d, id: id(), url: a.uri })),

    equipo: async () => copia((await leer()).perfiles.filter((p) => p.rol !== 'cliente')),
    cambiarRol: (email, rol) =>
      cambiar((b) => {
        const p = b.perfiles.find((x) => x.email === email.trim().toLowerCase());
        if (!p) throw new Error('No hay ninguna cuenta con ese correo. Primero debe registrarse en la app.');
        if (p.id === b.sesion) throw new Error('No puedes cambiar tu propio rol.');
        p.rol = rol;
      }),
  };
}
