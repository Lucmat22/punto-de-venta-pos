'use strict';



function toCents(dollars) {
  if (typeof dollars !== 'number' || !Number.isFinite(dollars)) {
    throw new TypeError('Monto inválido: se esperaba un número finito.');
  }
  return Math.round(dollars * 100);
}

function toDollars(cents) {
  return Math.round(cents) / 100;
}


function round2(dollars) {
  return toDollars(toCents(dollars));
}


function formatMoney(cents) {
  return `$${toDollars(cents).toFixed(2)}`;
}

module.exports = { toCents, toDollars, round2, formatMoney };
