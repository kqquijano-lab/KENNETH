export type Rol = 'cliente' | 'tecnico' | 'vendedor' | 'admin';
export type Estado = 'recibido' | 'diagnostico' | 'en_proceso' | 'control' | 'listo' | 'entregado';
export type Modulo = 'recepcion' | 'avance' | 'documento' | 'resultado';
export type EstadoItem = 'pendiente' | 'ok' | 'detalle' | 'na';
export type TipoArchivo = 'foto' | 'video' | 'documento';
export type TipoGolpe = 'rayon' | 'golpe' | 'quebrado' | 'falta';

export type Perfil = { id: string; nombre: string; email: string; telefono: string; rol: Rol };

export type Vehiculo = {
  id: string;
  clienteId: string | null;
  clienteNombre: string;
  clienteTelefono: string;
  clienteNit: string;
  clienteDireccion: string;
  placa: string;
  marca: string;
  linea: string;
  modelo: number;
  color: string;
  codigo: string | null;
  /** URL lista para mostrar. */
  foto: string | null;
};

export type DatosVehiculo = Omit<Vehiculo, 'id' | 'clienteId' | 'codigo' | 'foto'>;

export type Orden = {
  id: string;
  numero: number;
  vehiculoId: string;
  sucursalId: string | null;
  titulo: string;
  descripcion: string;
  estado: Estado;
  entregaEstimada: string | null;
  creado: string;
  kilometraje: number | null;
  proximaFecha: string | null;
  proximaKm: number | null;
  proximaNota: string;
  calificacion: Calificacion | null;
  calificacionNota: string;
  /** Quién la puso: el cliente, o el taller por él. */
  calificacionOrigen: 'cliente' | 'taller' | null;
  /** Para el enlace con el que el cliente califica sin cuenta. */
  codigoPublico: string;
  vehiculo: Vehiculo;
} & Responsables & Recepcion;
/** Los nombres salen en los documentos. El id es la cuenta del técnico: sin ella no ve la orden ni su ganancia. */
export type Responsables = { tecnico: string; tecnico2: string; vendedor: string; instaladorId: string | null; instalador2Id: string | null };
export type Recepcion = {
  cono: string;
  /** Cuartos de tanque: 0 vacío, 4 lleno. */
  combustible: number | null;
  observaciones: string;
  pertenencias: string;
};
export type EnlaceClave = { acceso: string; refresco: string };
export type TrabajoPorCalificar = { titulo: string; carro: string; tecnico: string; lista: boolean; calificada: boolean };
/** `costo` es lo que vale cada unidad. */
export type Insumo = { id: string; ordenId: string; tecnicoId: string | null; nombre: string; cantidad: number; costo: number; creado: string };
/** Un renglón por técnico y cobro de una orden terminada. */
export type GananciaTecnico = {
  tecnicoId: string; tecnico: string; ordenId: string; numero: number; titulo: string; carro: string; fecha: string; cobrada: boolean;
  instalacion: number; comision: number; tecnicos: number; ganado: number;
  calificacion: Calificacion | null; calificacionNota: string; calificacionOrigen: 'cliente' | 'taller' | null;
};
export type Calificacion = 'muy_buena' | 'buena' | 'regular' | 'mala';
export type Revision = Pick<Orden, 'proximaFecha' | 'proximaKm' | 'proximaNota'>;

export type Trabajo = { id: string; nombre: string; hecho: boolean };
export type ItemChecklist = { id: string; categoria: string; nombre: string; estado: EstadoItem; nota: string };
export type Archivo = {
  id: string;
  modulo: Modulo;
  tipo: TipoArchivo;
  /** URL lista para mostrar (firmada y temporal en producción). */
  url: string;
  nombre: string;
  nota: string;
  creado: string;
};
/** Daño marcado sobre el dibujo del carro. `x` e `y` van de 0 a 1. */
export type Golpe = { id: string; tipo: TipoGolpe; x: number; y: number; nota: string };
/** Los tres formularios que se firman. */
export type Documento = 'checklist' | 'orden' | 'garantia';
export type Papel = 'supervisor' | 'tecnico' | 'encargado' | 'cliente';
/** `trazo` es un dibujo SVG en un cuadro de 300 x 150. */
export type Firma = { id: string; documento: Documento; papel: Papel; nombre: string; trazo: string; creado: string };
export type NuevaFirma = Omit<Firma, 'id' | 'creado'>;

export type ProductoGarantia = { cantidad: number; nombre: string; meses: number };
export type DatosGarantia = { factura: string; sticker: string; marchamo: string; sellos: string; productos: ProductoGarantia[] };
export type Garantia = DatosGarantia & { id: string; numero: number; fecha: string };
export type Evento = { id: string; estado: Estado; creado: string };

export type OrdenDetalle = Orden & {
  trabajos: Trabajo[];
  checklist: ItemChecklist[];
  golpes: Golpe[];
  archivos: Archivo[];
  eventos: Evento[];
  firmas: Firma[];
  garantia: Garantia | null;
};

export type NuevaOrden = {
  vehiculoId: string;
  sucursalId: string | null;
  titulo: string;
  descripcion: string;
  entregaEstimada: string | null;
  kilometraje: number | null;
  trabajos: string[];
};

export type Sucursal = {
  id: string;
  nombre: string;
  direccion: string;
  horario: string;
  telefono: string;
  mapa: string;
};

export type FotoGaleria = { id: string; titulo: string; vehiculo: string; categoria: string; url: string };

/** Archivo elegido en el teléfono, todavía sin subir. */
export type ArchivoLocal = { uri: string; nombre: string; mime: string; tipo: TipoArchivo; peso?: number };

/** Todo lo que la app necesita de sus datos. Hay dos versiones: demo (en el teléfono) y Supabase. */
export interface Repo extends RepoVentas {
  sesion(): Promise<Perfil | null>;
  entrar(email: string, clave: string): Promise<Perfil>;
  /** Devuelve null si falta confirmar el correo. */
  registrar(d: { nombre: string; telefono: string; email: string; clave: string }): Promise<Perfil | null>;
  salir(): Promise<void>;
  /** Envía el enlace para poner una contraseña nueva. No dice si la cuenta existe. */
  pedirClave(email: string): Promise<void>;
  /** Con los datos que trae ese enlace. Deja la sesión iniciada. */
  cambiarClave(enlace: EnlaceClave, clave: string): Promise<Perfil>;
  eliminarCuenta(): Promise<void>;
  actualizarPerfil(d: { nombre: string; telefono: string }): Promise<void>;

  vehiculos(): Promise<Vehiculo[]>;
  vehiculo(id: string): Promise<Vehiculo>;
  guardarVehiculo(d: DatosVehiculo, id?: string): Promise<string>;
  ponerFotoVehiculo(id: string, a: ArchivoLocal): Promise<void>;
  reclamarVehiculo(placa: string, codigo: string): Promise<string>;
  renovarCodigo(id: string): Promise<string>;

  ordenes(vehiculoId?: string): Promise<Orden[]>;
  orden(id: string): Promise<OrdenDetalle>;
  crearOrden(d: NuevaOrden): Promise<string>;
  cambiarEstado(id: string, e: Estado): Promise<void>;
  marcarTrabajo(id: string, hecho: boolean): Promise<void>;
  agregarTrabajo(ordenId: string, nombre: string): Promise<void>;
  actualizarItem(id: string, d: { estado: EstadoItem; nota: string }): Promise<void>;
  /** Pone "buen estado" en todo lo que falta revisar. */
  completarChecklist(ordenId: string): Promise<void>;
  guardarOrden(id: string, d: Partial<Responsables & Recepcion & Pick<Orden, 'kilometraje'>>): Promise<void>;
  calificar(ordenId: string, c: Calificacion, nota: string): Promise<void>;
  /** Desde el enlace, sin cuenta. Null si el código no existe. */
  verCalificacion(codigo: string): Promise<TrabajoPorCalificar | null>;
  calificarConCodigo(codigo: string, c: Calificacion, nota: string): Promise<void>;

  insumos(f: { ordenId?: string; desde?: string; hasta?: string }): Promise<Insumo[]>;
  anotarInsumo(ordenId: string, d: Pick<Insumo, 'tecnicoId' | 'nombre' | 'cantidad' | 'costo'>): Promise<void>;
  quitarInsumo(id: string): Promise<void>;
  /** Un técnico recibe solo lo suyo; un administrador, lo de todos. */
  gananciasTecnicos(desde: string, hasta: string): Promise<GananciaTecnico[]>;
  /** Porcentaje de la instalación que le toca al técnico. */
  comision(): Promise<number>;
  cambiarComision(porcentaje: number): Promise<void>;

  /** Con `id` corrige la garantía; sin él, la crea. */
  guardarGarantia(ordenId: string, d: DatosGarantia, id?: string): Promise<void>;
  firmar(ordenId: string, f: NuevaFirma): Promise<void>;
  quitarFirma(id: string): Promise<void>;
  guardarRevision(ordenId: string, d: Revision): Promise<void>;
  agregarGolpe(ordenId: string, g: Omit<Golpe, 'id'>): Promise<void>;
  anotarGolpe(id: string, nota: string): Promise<void>;
  borrarGolpe(id: string): Promise<void>;
  subirArchivo(ordenId: string, modulo: Modulo, a: ArchivoLocal, nota: string): Promise<void>;
  borrarArchivo(id: string): Promise<void>;

  sucursales(): Promise<Sucursal[]>;
  fototeca(): Promise<FotoGaleria[]>;
  agregarFototeca(d: { titulo: string; vehiculo: string; categoria: string }, a: ArchivoLocal): Promise<void>;

  equipo(): Promise<Perfil[]>;
  cambiarRol(email: string, rol: Rol): Promise<void>;
}

// ───────────── Ventas e inventario (solo personal) ─────────────
export type Metodo = 'efectivo' | 'tarjeta' | 'cuotas' | 'transferencia' | 'cheque';
export type Condicion = 'contado' | 'credito';

export type Producto = {
  id: string;
  codigo: string;
  nombre: string;
  categoria: string;
  precio: number;
  /** null si no se ha puesto o si quien mira no es administrador. */
  costo: number | null;
  foto: string | null;
  activo: boolean;
  /** Se vende, pero no lleva existencias. */
  esServicio: boolean;
  /** Piezas por sucursal. */
  existencias: Record<string, number>;
};
export type DatosProducto = Pick<Producto, 'codigo' | 'nombre' | 'categoria' | 'precio' | 'activo' | 'esServicio'>;
export type ProductoTienda = { tiendaId: number; nombre: string; categoria: string; precio: number; foto: string | null };
export type Movimiento = { id: string; sucursalId: string; cantidad: number; motivo: 'entrada' | 'salida' | 'venta' | 'anulacion'; nota: string; creado: string };

export type ItemVenta = { productoId: string | null; nombre: string; cantidad: number; precio: number; costo?: number | null; /** Se le cobra al cliente, pero no es mano de obra. */ esInsumo?: boolean };
export type FormaPago = {
  metodo: Metodo;
  /** POS de la tarjeta o banco de la transferencia. Vacío si no aplica. */
  banco: string;
  cuotas: number | null;
};
export type Pago = FormaPago & { monto: number; referencia: string; creado: string };
export type Venta = {
  id: string;
  numero: number;
  sucursalId: string;
  ordenId: string | null;
  vendedor: string;
  clienteNombre: string;
  clienteNit: string;
  clienteTelefono: string;
  condicion: Condicion;
  descuento: number;
  total: number;
  factura: string;
  nota: string;
  entrega: string;
  medio: string;
  anulada: string | null;
  creado: string;
  items: ItemVenta[];
  pagos: Pago[];
};
export type NuevaVenta = Pick<
  Venta,
  'id' | 'sucursalId' | 'ordenId' | 'clienteNombre' | 'clienteNit' | 'clienteTelefono' | 'condicion' | 'descuento' | 'nota' | 'entrega' | 'medio' | 'items'
> & { vendedorId: string; pagos: Omit<Pago, 'creado'>[] };
/** Un pago recibido, con la venta a la que pertenece. */
export type Cobro = Pago & { ventaId: string; sucursalId: string };

/** Cliente guardado de ventas anteriores. No es una cuenta de la app. */
export type ClienteVenta = { id: string; nombre: string; nit: string; telefono: string; direccion: string };

export interface RepoVentas {
  clientesVenta(): Promise<ClienteVenta[]>;
  productos(): Promise<Producto[]>;
  /** `costo` indefinido no lo cambia; null lo borra. Devuelve el id. */
  guardarProducto(d: DatosProducto, costo?: number | null, id?: string): Promise<string>;
  importarProductos(l: ProductoTienda[]): Promise<void>;
  ajustarExistencia(productoId: string, sucursalId: string, cantidad: number, nota: string): Promise<void>;
  movimientos(productoId: string): Promise<Movimiento[]>;
  /** Fechas ISO: desde incluida, hasta excluida. */
  ventas(f: { desde?: string; hasta?: string; ordenId?: string; conSaldo?: boolean }): Promise<Venta[]>;
  cobros(desde: string, hasta: string): Promise<Cobro[]>;
  venta(id: string): Promise<Venta>;
  registrarVenta(v: NuevaVenta): Promise<string>;
  abonarVenta(id: string, p: Omit<Pago, 'creado'>): Promise<void>;
  anotarFactura(id: string, factura: string): Promise<void>;
  anularVenta(id: string): Promise<void>;
}
