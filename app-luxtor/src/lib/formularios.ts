import type { Calificacion, Documento, Papel } from './tipos';

// Los textos de los formularios de papel de Luxtor. Cámbialos aquí y cambian en la app y en el documento impreso.

export const EMPRESA = 'Luxtor Guatemala, Sociedad Anónima';
export const TELEFONOS = 'Teléfono +502 5001-3805 · WhatsApp +502 3091-6587';

export const COMBUSTIBLE = ['Vacío', '1/4', '1/2', '3/4', 'Lleno'];

export const CALIFICACIONES: { id: Calificacion; nombre: string }[] = [
  { id: 'muy_buena', nombre: 'Muy buena' },
  { id: 'buena', nombre: 'Buena' },
  { id: 'regular', nombre: 'Regular' },
  { id: 'mala', nombre: 'Mala' },
];

/** Quién firma cada documento. */
export const FIRMANTES: Record<Documento, { papel: Papel; nombre: string }[]> = {
  checklist: [
    { papel: 'supervisor', nombre: 'Supervisor' },
    { papel: 'tecnico', nombre: 'Técnico' },
    { papel: 'cliente', nombre: 'Propietario' },
  ],
  orden: [{ papel: 'cliente', nombre: 'Cliente' }],
  garantia: [
    { papel: 'encargado', nombre: 'Encargado' },
    { papel: 'cliente', nombre: 'Cliente' },
  ],
};

export const NOTA_CHECKLIST =
  'No nos hacemos responsables por desperfectos existentes antes de la revisión. Si durante la misma encontramos alguna anomalía, le informaremos y con su autorización, realizaremos una inspección adicional con un costo extra.';

export const SIN_CAMBIOS = 'No se aceptan cambios ni devoluciones';
export const NOTA_ORDEN =
  'Todo trabajo autorizado con un % de anticipo, después de 30 días no nos responsabilizamos por el mismo.';

export const NO_CUBRE = [
  'Daños por mal uso: el uso inadecuado del producto, accidentes, negligencia o cualquier otra causa externa no cubierta por esta garantía.',
  'Modificaciones o reparaciones no autorizadas: cualquier modificación, reparación o alteración del producto realizada por personas no autorizadas por nuestra empresa.',
  'Si la instalación se encuentra manipulada, sin marchamos o con conexiones adicionales a la conexión realizada por nuestros técnicos con productos ajenos a Luxtor no se brindará ningún tipo de garantía.',
  'Desgaste natural: el desgaste normal del producto debido al uso continuo.',
  'Daños causados por factores externos: daños causados por fluctuaciones de voltaje, descargas eléctricas, inundaciones u otros eventos fuera de nuestro control.',
  'Productos manipulados o desinstalados: si el producto ha sido manipulado o desinstalado por personas no autorizadas.',
  'Marchamos / stickers de seguridad alterados o faltantes: si los marchamos de seguridad del producto han sido alterados o removidos.',
  'Daños intencionales: daños causados de manera deliberada o intencional.',
];
export const VALIDACION = [
  'Para hacer efectiva la garantía, el cliente deberá presentar físicamente este documento original y la copia de la orden de trabajo proporcionados al momento de la instalación y contactar a nuestro servicio técnico dentro del tiempo estipulado. Un técnico autorizado evaluará el producto y determinará si el daño se debe a un defecto de fábrica.',
  'Una vez efectuada la reposición del producto en virtud de la garantía, la cobertura de la misma se dará por finalizada, sin posibilidad de reclamaciones posteriores.',
  'En caso de que se detecte un defecto de fábrica cubierto por la garantía, procederemos a reparar o reemplazar el producto a nuestra discreción.',
  'La garantía sobre instalación eléctrica consiste en respetar los siguientes puntos: no manipular las conexiones, arnés, cableado instalado por nuestros técnicos.',
  'Una vez vencida la garantía, cualquier reparación o revisión del producto tendrá un costo adicional.',
  'Garantías se cubrirán bajo el término de disponibilidad del producto.',
  'Nuestra responsabilidad se limita a la reparación o reemplazo del producto defectuoso, según lo establecido en estos términos de garantía. No nos hacemos responsables por daños indirectos, consecuenciales o incidentales derivados de cualquier falla del producto.',
  'Conservar este documento de garantía: es fundamental que el cliente conserve el documento de garantía, ya que será requerido para cualquier solicitud de servicio.',
  'De extraviar este documento no se podrá hacer válida ninguna garantía.',
  'El servicio de garantía estará disponible exclusivamente de martes a jueves, con cita previa debidamente agendada. No se atenderán gestiones fuera de este período.',
];
export const AL_VENCER =
  'Una vez transcurrido el periodo de garantía el cliente comprende y acepta que las reparaciones deberán ser costeadas por el mismo.';

/** Lo que se lee en pantalla antes de firmar. */
export const ANTES_DE_FIRMAR: Record<Documento, string> = {
  checklist: NOTA_CHECKLIST,
  orden: `${NOTA_ORDEN} ${SIN_CAMBIOS}.`,
  garantia: AL_VENCER,
};
