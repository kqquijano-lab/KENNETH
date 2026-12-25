import { View } from 'react-native';
import { ESTADOS } from '../lib/catalogo';
import type { Estado, Evento } from '../lib/tipos';
import { fechaHora } from '../lib/util';
import { T } from './base';
import { C } from './tema';

const indice = (e: Estado) => ESTADOS.findIndex((x) => x.id === e);

/** Camino que recorre el carro en el taller: el punto naranja es dónde va ahora. */
export function RutaCorta({ estado }: { estado: Estado }) {
  const i = indice(estado);
  return (
    <View
      style={{ flexDirection: 'row', alignItems: 'center', height: 16 }}
      accessible
      accessibilityLabel={`Paso ${i + 1} de ${ESTADOS.length}: ${ESTADOS[i].nombre}`}
    >
      {ESTADOS.map((e, n) => (
        <View key={e.id} style={{ flexDirection: 'row', alignItems: 'center', flexGrow: n ? 1 : 0, flexBasis: n ? 0 : 'auto' }}>
          {n ? <View style={{ flex: 1, height: 3, backgroundColor: n <= i ? C.morado : C.borde }} /> : null}
          <View
            style={
              n === i
                ? { width: 16, height: 16, borderRadius: 8, backgroundColor: C.naranja }
                : { width: 8, height: 8, borderRadius: 4, backgroundColor: n < i ? C.morado : C.borde }
            }
          />
        </View>
      ))}
    </View>
  );
}

export function RutaCompleta({ estado, eventos }: { estado: Estado; eventos: Evento[] }) {
  const i = indice(estado);
  return (
    <View>
      {ESTADOS.map((e, n) => {
        const cuando = n <= i ? eventos.filter((x) => x.estado === e.id).at(-1)?.creado : undefined;
        return (
          <View key={e.id} style={{ flexDirection: 'row', gap: 14, minHeight: n < ESTADOS.length - 1 ? 46 : 24 }}>
            <View style={{ width: 16, alignItems: 'center' }}>
              <View
                style={{
                  width: n === i ? 16 : 10, height: n === i ? 16 : 10, borderRadius: 8, marginTop: n === i ? 3 : 6,
                  backgroundColor: n === i ? C.naranja : n < i ? C.morado : C.borde,
                }}
              />
              {n < ESTADOS.length - 1 ? (
                <View style={{ flex: 1, width: 3, marginTop: 3, backgroundColor: n < i ? C.morado : C.borde }} />
              ) : null}
            </View>
            <View style={{ flex: 1, paddingBottom: 12 }}>
              <T v={n === i ? 'fuerte' : 'normal'} style={n > i && { color: C.suave }}>{e.nombre}</T>
              {n === i ? <T v="suave">{e.detalle}</T> : null}
              {cuando ? <T v="suave" style={{ fontSize: 13 }}>{fechaHora(cuando)}</T> : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}
