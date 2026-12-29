import { useState } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { crearDocumento } from '../lib/documentos';
import { ANTES_DE_FIRMAR, FIRMANTES } from '../lib/formularios';
import { imagen, imprimir } from '../lib/imprimir';
import { repo } from '../lib/repo';
import { esPersonal, useSesion } from '../lib/sesion';
import type { Documento, OrdenDetalle, Papel } from '../lib/tipos';
import { avisar, confirmar, fechaHora, useAccion, type Guardar } from '../lib/util';
import { Boton, Campo, T, Tarjeta } from './base';
import { C } from './tema';

const NOMBRE: Record<Documento, string> = { checklist: 'checklist', orden: 'orden de trabajo', garantia: 'garantía' };
const ANCHO = 300;
const ALTO = 150;

export const firmado = (o: OrdenDetalle, d: Documento) => o.firmas.some((f) => f.documento === d && f.papel === 'cliente');

/** Firmas de un documento y el botón para imprimirlo o mandarlo en PDF. `pendiente` explica por qué todavía no se puede firmar. */
export function Firmas({ orden: o, documento, editable, guardar, pendiente }: {
  orden: OrdenDetalle; documento: Documento; editable: boolean; guardar: Guardar; pendiente?: string;
}) {
  const { perfil } = useSesion();
  const [firmando, setFirmando] = useState<Papel | null>(null);
  const { ocupado, correr } = useAccion();
  const sugerido: Record<Papel, string> = {
    cliente: o.vehiculo.clienteNombre, tecnico: o.tecnico, supervisor: perfil?.nombre ?? '', encargado: perfil?.nombre ?? '',
  };

  const documentar = () => correr(async () => {
    const personal = esPersonal(perfil);
    const [sucursales, ventas, logo, carro] = await Promise.all([
      repo.sucursales(), personal ? repo.ventas({ ordenId: o.id }) : [], imagen(require('../../assets/logo.png')), imagen(require('../../assets/carro-planos.png')),
    ]);
    const vigentes = ventas.filter((v) => !v.anulada);
    await imprimir(crearDocumento(documento, {
      orden: o, logo, carro, ventas: vigentes, sucursal: sucursales.find((s) => s.id === o.sucursalId) ?? null,
      productos: documento === 'orden' && vigentes.length ? await repo.productos() : [],
    }));
  });
  const quitar = async (id: string) => {
    if (await confirmar('Quitar firma', 'Habrá que firmar otra vez.', 'Quitar')) guardar(() => repo.quitarFirma(id));
  };

  return (
    <Tarjeta>
      <T v="seccion">Firmas</T>
      <T v="suave">{ANTES_DE_FIRMAR[documento]}</T>
      {editable && pendiente ? <T style={{ color: C.ambar }}>{pendiente}</T> : null}
      {FIRMANTES[documento].map(({ papel, nombre }) => {
        const f = o.firmas.find((x) => x.documento === documento && x.papel === papel);
        if (!f) {
          return editable
            ? <Boton key={papel} titulo={`Firma: ${nombre}`} tipo="linea" icono="create-outline" desactivado={!!pendiente} onPress={() => setFirmando(papel)} />
            : <T key={papel} v="suave">{nombre}: sin firmar</T>;
        }
        return (
          <View key={papel} style={{ gap: 6 }}>
            <Trazo d={f.trazo} etiqueta={`Firma de ${f.nombre}`} alto={90} />
            <T v="suave">{nombre}: {f.nombre}, {fechaHora(f.creado)}</T>
            {editable && perfil?.rol === 'admin' ? <Boton titulo={`Quitar firma: ${nombre}`} tipo="linea" onPress={() => quitar(f.id)} /> : null}
          </View>
        );
      })}
      {editable && documento !== 'orden' && firmado(o, documento) ? <T v="suave">El cliente ya firmó. Para corregir algo, un administrador debe quitar la firma.</T> : null}
      <Boton titulo={`Imprimir o guardar PDF: ${NOMBRE[documento]}`} icono="print-outline" ocupado={ocupado} onPress={documentar} />
      {firmando ? (
        <Firmar
          titulo={FIRMANTES[documento].find((x) => x.papel === firmando)!.nombre}
          texto={ANTES_DE_FIRMAR[documento]}
          inicial={sugerido[firmando]}
          onCerrar={() => setFirmando(null)}
          onListo={(nombre, trazo) => guardar(() => repo.firmar(o.id, { documento, papel: firmando, nombre, trazo }))}
        />
      ) : null}
    </Tarjeta>
  );
}

function Trazo({ d, etiqueta, alto }: { d: string; etiqueta: string; alto?: number }) {
  return (
    <View accessible accessibilityLabel={etiqueta} style={[{ backgroundColor: '#fff', borderRadius: 12 }, alto ? { height: alto } : { width: '100%', aspectRatio: ANCHO / ALTO }]}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${ANCHO} ${ALTO}`} pointerEvents="none">
        <Path d={d || 'M0 0'} stroke="#111" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </Svg>
    </View>
  );
}

function Firmar({ titulo, texto, inicial, onCerrar, onListo }: {
  titulo: string; texto: string; inicial: string; onCerrar: () => void; onListo: (nombre: string, trazo: string) => Promise<boolean>;
}) {
  const margen = useSafeAreaInsets();
  const [nombre, setNombre] = useState(inicial);
  const [trazo, setTrazo] = useState('');
  const [ancho, setAncho] = useState(0);
  const { ocupado, correr } = useAccion();
  const punto = (letra: 'M' | 'L') => (e: { nativeEvent: { locationX: number; locationY: number } }) => {
    if (!ancho) return;
    // Se lee ahora: el evento cambia antes de que React actualice.
    const [x, y] = [e.nativeEvent.locationX, e.nativeEvent.locationY].map((n) => (n * ANCHO) / ancho);
    if (x < 0 || y < 0 || x > ANCHO || y > ALTO) return;
    setTrazo((t) => (t.length > 39_000 ? t : `${t}${t ? letra : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`));
  };
  const listo = () => {
    if (!nombre.trim()) return avisar('Falta el nombre', 'Escribe el nombre de quien firma.');
    if (trazo.split('L').length < 6) return avisar('Falta la firma', 'Firma con el dedo dentro del cuadro blanco.');
    correr(async () => {
      if (await onListo(nombre.trim(), trazo)) onCerrar();
    });
  };
  return (
    <Modal animationType="slide" onRequestClose={onCerrar}>
      <View style={{ flex: 1, backgroundColor: C.fondo, paddingTop: margen.top, paddingBottom: margen.bottom }}>
        {/* Sin desplazamiento mientras se firma: el dedo dibuja, no mueve la pantalla. */}
        <ScrollView scrollEnabled={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, gap: 14, width: '100%', maxWidth: 720, alignSelf: 'center' }}>
          <T v="titulo">Firma: {titulo}</T>
          <T v="suave">{texto}</T>
          <Campo etiqueta="Nombre de quien firma" value={nombre} onChangeText={setNombre} />
          <View
            testID="cuadro-firma"
            onLayout={(e) => setAncho(e.nativeEvent.layout.width)}
            onStartShouldSetResponder={() => true}
            onMoveShouldSetResponder={() => true}
            onResponderTerminationRequest={() => false}
            onResponderGrant={punto('M')}
            onResponderMove={punto('L')}
          >
            <View pointerEvents="none"><Trazo d={trazo} etiqueta="Cuadro para firmar" /></View>
          </View>
          <Boton titulo="Guardar firma" icono="checkmark" onPress={listo} ocupado={ocupado} />
          <Boton titulo="Borrar y repetir" tipo="linea" onPress={() => setTrazo('')} desactivado={!trazo || ocupado} />
          <Boton titulo="Cancelar" tipo="linea" onPress={onCerrar} desactivado={ocupado} />
        </ScrollView>
      </View>
    </Modal>
  );
}
