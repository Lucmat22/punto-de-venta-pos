'use strict';

/**
 * money.js — Manejo de dinero en centavos enteros.
 *
 * REGLA DE REDONDEO (documentada):
 * Todo el cálculo interno se hace en CENTAVOS ENTEROS para evitar errores
 * de punto flotante (0.1 + 0.2 !== 0.3 en binario). Cada monto en dólares
 * se convierte a centavos con redondeo "half up" (el .5 sube) una sola vez,
 * y los resultados (IVA, descuento, cambio) también se redondean a centavos
 * enteros con la misma regla. Así, el comprobante, el total cobrado y el
 * corte de caja siempre cuadran al centavo.
 */

function toCents(dollars) {
  if (typeof dollars !== 'number' || !Number.isFinite(dollars)) {
    throw new TypeError('Monto inválido: se esperaba un número finito.');
  }
  return Math.round(dollars * 100);
}

function toDollars(cents) {
  return Math.round(cents) / 100;
}

/** Redondea un monto en dólares a 2 decimales (centavos), regla half up. */
function round2(dollars) {
  return toDollars(toCents(dollars));
}

/** Formatea centavos como texto monetario: 11500 -> "$115.00" */
function formatMoney(cents) {
  return `$${toDollars(cents).toFixed(2)}`;
}

module.exports = { toCents, toDollars, round2, formatMoney };
