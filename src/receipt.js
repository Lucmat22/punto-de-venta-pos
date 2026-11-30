'use strict';

const { toCents, formatMoney } = require('./money');

/**
 * receipt.js — Comprobante de venta.
 * Una venta es un objeto plano (JSON) y de él se derivan dos salidas:
 *   - toJSON(sale): el comprobante estructurado (para sistemas / FactuMat-like).
 *   - formatReceipt(sale): texto plano de 42 columnas, listo para imprimir
 *     en una impresora térmica típica de punto de venta.
 */

const WIDTH = 42;

function line(char = '-') {
  return char.repeat(WIDTH);
}

function row(left, right) {
  const r = String(right);
  const l = String(left).slice(0, WIDTH - r.length - 1);
  return l + ' '.repeat(Math.max(1, WIDTH - l.length - r.length)) + r;
}

function center(text) {
  const t = String(text).slice(0, WIDTH);
  const pad = Math.floor((WIDTH - t.length) / 2);
  return ' '.repeat(pad) + t;
}

/**
 * Construye el objeto de venta (comprobante en memoria).
 * @param {{numero:number, fecha?:Date|string, cart:object, totals:object, payment:object}} args
 */
function buildSale({ numero, fecha = new Date(), cart, totals, payment }) {
  if (!Number.isInteger(numero) || numero <= 0) {
    throw new Error('El número de comprobante debe ser un entero positivo.');
  }
  const fechaISO = fecha instanceof Date ? fecha.toISOString() : new Date(fecha).toISOString();
  if (Number.isNaN(Date.parse(fechaISO))) throw new Error('Fecha de venta inválida.');

  const detalle = cart.items().map((item) => {
    const precioCents = toCents(item.precio);
    return {
      sku: item.sku,
      nombre: item.nombre,
      cantidad: item.cantidad,
      precioUnitario: item.precio,
      importe: (precioCents * item.cantidad) / 100,
    };
  });

  return {
    tipo: 'comprobante-venta',
    numero,
    numeroFormateado: `001-001-${String(numero).padStart(9, '0')}`,
    fecha: fechaISO,
    detalle,
    subtotal: totals.subtotal,
    descuentoPorcentaje: totals.descuentoPorcentaje,
    descuento: totals.descuento,
    baseImponible: totals.baseImponible,
    ivaRate: totals.ivaRate,
    iva: totals.iva,
    total: totals.total,
    pago: {
      metodo: payment.metodo,
      montoRecibido: payment.montoRecibido,
      cambio: payment.cambio,
    },
  };
}

function toJSON(sale) {
  return JSON.stringify(sale, null, 2);
}

function formatReceipt(sale, { negocio = 'TEGNAMAX — Punto de Venta (demo)', ciudad = 'Quito, Ecuador' } = {}) {
  const fechaLocal = new Date(sale.fecha).toLocaleString('es-EC', { hour12: false });
  const out = [];
  out.push(line('='));
  out.push(center(negocio));
  out.push(center(ciudad));
  out.push(line('='));
  out.push(`Comprobante: ${sale.numeroFormateado}`);
  out.push(`Fecha: ${fechaLocal}`);
  out.push(line());
  out.push(row('Cant x Producto', 'Importe'));
  out.push(line());
  for (const item of sale.detalle) {
    out.push(row(`${item.cantidad} x ${item.sku} ${item.nombre}`, formatMoney(toCents(item.importe))));
    out.push(row(`     @ ${formatMoney(toCents(item.precioUnitario))} c/u`, ''));
  }
  out.push(line());
  out.push(row('Subtotal:', formatMoney(toCents(sale.subtotal))));
  if (sale.descuento > 0) {
    out.push(row(`Descuento (${sale.descuentoPorcentaje}%):`, `-${formatMoney(toCents(sale.descuento))}`));
  }
  out.push(row('Base imponible:', formatMoney(toCents(sale.baseImponible))));
  out.push(row(`IVA (${Math.round(sale.ivaRate * 100)}%):`, formatMoney(toCents(sale.iva))));
  out.push(row('TOTAL:', formatMoney(toCents(sale.total))));
  out.push(line());
  out.push(row('Método de pago:', sale.pago.metodo));
  out.push(row('Recibido:', formatMoney(toCents(sale.pago.montoRecibido))));
  out.push(row('Cambio:', formatMoney(toCents(sale.pago.cambio))));
  out.push(line('='));
  out.push(center('¡Gracias por su compra!'));
  out.push(line('='));
  return out.join('\n');
}

module.exports = { buildSale, toJSON, formatReceipt };
