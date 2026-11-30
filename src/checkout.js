'use strict';

const { toCents, toDollars } = require('./money');

/** IVA vigente en Ecuador: 15%. */
const IVA_RATE = 0.15;

/**
 * checkout.js — Cobro: subtotal, descuento opcional, IVA y pago.
 *
 * Orden de cálculo (todo en centavos enteros, redondeo half up):
 *   1. subtotal  = Σ precio × cantidad
 *   2. descuento = round(subtotal × porcentajeDescuento / 100)   [opcional, 0–100%]
 *   3. base      = subtotal − descuento        (base imponible)
 *   4. IVA       = round(base × 0.15)
 *   5. total     = base + IVA
 *
 * Pago:
 *   - efectivo: el cliente entrega `montoRecibido`; debe ser >= total y
 *     se calcula el cambio (vuelto) = recibido − total.
 *   - tarjeta: se cobra exactamente el total; no hay cambio.
 *
 * Ejemplo documentado: producto de $100.00, sin descuento →
 * subtotal $100.00, IVA $15.00, total $115.00.
 */
function calculateTotals(cart, { descuentoPorcentaje = 0 } = {}) {
  if (!cart || typeof cart.isEmpty !== 'function' || cart.isEmpty()) {
    throw new Error('No se puede cobrar un carrito vacío.');
  }
  if (
    typeof descuentoPorcentaje !== 'number' ||
    !Number.isFinite(descuentoPorcentaje) ||
    descuentoPorcentaje < 0 ||
    descuentoPorcentaje > 100
  ) {
    throw new Error('El descuento debe ser un porcentaje entre 0 y 100.');
  }

  const subtotalCents = cart.subtotalCents();
  const descuentoCents = Math.round(subtotalCents * (descuentoPorcentaje / 100));
  const baseCents = subtotalCents - descuentoCents;
  const ivaCents = Math.round(baseCents * IVA_RATE);
  const totalCents = baseCents + ivaCents;

  return {
    subtotalCents, descuentoCents, baseCents, ivaCents, totalCents,
    subtotal: toDollars(subtotalCents),
    descuento: toDollars(descuentoCents),
    baseImponible: toDollars(baseCents),
    iva: toDollars(ivaCents),
    total: toDollars(totalCents),
    ivaRate: IVA_RATE,
    descuentoPorcentaje,
  };
}

/**
 * Procesa el pago sobre unos totales ya calculados.
 * @param {object} totals resultado de calculateTotals()
 * @param {{metodo:'efectivo'|'tarjeta', montoRecibido?:number}} payment
 * @returns {{metodo:string, montoRecibido:number, cambio:number, cambioCents:number}}
 */
function processPayment(totals, payment = {}) {
  const metodo = payment.metodo;
  if (metodo !== 'efectivo' && metodo !== 'tarjeta') {
    throw new Error('Método de pago inválido: use "efectivo" o "tarjeta".');
  }
  if (metodo === 'tarjeta') {
    return {
      metodo,
      montoRecibido: totals.total,
      montoRecibidoCents: totals.totalCents,
      cambio: 0,
      cambioCents: 0,
    };
  }
  // efectivo
  if (typeof payment.montoRecibido !== 'number' || !Number.isFinite(payment.montoRecibido)) {
    throw new Error('Para pago en efectivo indique el monto recibido.');
  }
  const recibidoCents = toCents(payment.montoRecibido);
  if (recibidoCents < totals.totalCents) {
    throw new Error(
      `Monto recibido insuficiente: total $${totals.total.toFixed(2)}, ` +
      `recibido $${toDollars(recibidoCents).toFixed(2)}.`
    );
  }
  const cambioCents = recibidoCents - totals.totalCents;
  return {
    metodo,
    montoRecibido: toDollars(recibidoCents),
    montoRecibidoCents: recibidoCents,
    cambio: toDollars(cambioCents),
    cambioCents,
  };
}

module.exports = { IVA_RATE, calculateTotals, processPayment };
