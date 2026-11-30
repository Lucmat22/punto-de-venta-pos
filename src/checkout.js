'use strict';

const { toCents, toDollars } = require('./money');


const IVA_RATE = 0.15;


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
