import { BANCOS, CUOTAS, METODOS } from '../lib/dinero';
import type { FormaPago } from '../lib/tipos';
import { Chip, Chips, T } from './base';

/** Forma de pago y, solo si hace falta, el POS o banco y el número de cuotas. */
export function ElegirPago({ valor, onCambio }: { valor: FormaPago; onCambio: (p: FormaPago) => void }) {
  const bancos = BANCOS[valor.metodo];
  return (
    <>
      <Chips>
        {METODOS.map((m) => (
          <Chip key={m.id} titulo={m.nombre} activo={valor.metodo === m.id}
            onPress={() => onCambio({ metodo: m.id, cuotas: null, banco: BANCOS[m.id]?.includes(valor.banco) ? valor.banco : '' })} />
        ))}
      </Chips>
      {valor.metodo === 'cuotas' ? (
        <>
          <T v="suave">¿En cuántas cuotas?</T>
          <Chips>{CUOTAS.map((n) => <Chip key={n} titulo={`${n} cuotas`} activo={valor.cuotas === n} onPress={() => onCambio({ ...valor, cuotas: n })} />)}</Chips>
        </>
      ) : null}
      {bancos ? (
        <>
          <T v="suave">{valor.metodo === 'transferencia' ? '¿A qué banco entró?' : '¿En qué POS?'}</T>
          <Chips>{bancos.map((b) => <Chip key={b} titulo={b} activo={valor.banco === b} onPress={() => onCambio({ ...valor, banco: b })} />)}</Chips>
        </>
      ) : null}
    </>
  );
}
