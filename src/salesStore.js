'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { toCents, toDollars } = require('./money');

/**
 * salesStore.js — Registro de ventas del día con persistencia JSON
 * y corte de caja.
 *
 * El archivo de ventas es un arreglo JSON de comprobantes (ver receipt.js).
 * En producción esto sería una base de datos; para esta demo la
 * persistencia en archivo mantiene el proyecto en cero dependencias
 * y hace el corte de caja trivial de auditar: es la suma de los
 * comprobantes emitidos.
 */
class SalesStore {
  /** @param {string} filePath ruta del JSON de ventas (se crea si no existe) */
  constructor(filePath) {
    if (!filePath) throw new Error('SalesStore requiere la ruta del archivo de ventas.');
    this.filePath = filePath;
  }

  _readAll() {
    if (!fs.existsSync(this.filePath)) return [];
    const raw = fs.readFileSync(this.filePath, 'utf8').trim();
    if (!raw) return [];
    const data = JSON.parse(raw);
    if (!Array.isArray(data)) throw new Error('Archivo de ventas corrupto: se esperaba un arreglo.');
    return data;
  }

  _writeAll(sales) {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    fs.writeFileSync(this.filePath, JSON.stringify(sales, null, 2) + '\n', 'utf8');
  }

  /** Siguiente número secuencial de comprobante (1, 2, 3, …). */
  nextNumber() {
    const sales = this._readAll();
    return sales.reduce((max, s) => Math.max(max, s.numero || 0), 0) + 1;
  }

  /** Guarda un comprobante ya emitido y lo devuelve. */
  register(sale) {
    const sales = this._readAll();
    if (sales.some((s) => s.numero === sale.numero)) {
      throw new Error(`Ya existe un comprobante con el número ${sale.numero}.`);
    }
    sales.push(sale);
    this._writeAll(sales);
    return sale;
  }

  list() {
    return this._readAll();
  }
}

/**
 * Corte de caja de un día (fecha 'YYYY-MM-DD', por defecto hoy en UTC
 * según la fecha ISO del comprobante).
 * Suma en centavos enteros para que el corte cuadre al centavo con
 * la suma de los comprobantes.
 */
function dailyCut(sales, fecha = new Date().toISOString().slice(0, 10)) {
  const delDia = sales.filter((s) => typeof s.fecha === 'string' && s.fecha.slice(0, 10) === fecha);

  let totalCents = 0;
  let ivaCents = 0;
  let subtotalCents = 0;
  let descuentoCents = 0;
  const porMetodo = {
    efectivo: { cantidad: 0, totalCents: 0 },
    tarjeta: { cantidad: 0, totalCents: 0 },
  };

  for (const sale of delDia) {
    totalCents += toCents(sale.total);
    ivaCents += toCents(sale.iva);
    subtotalCents += toCents(sale.subtotal);
    descuentoCents += toCents(sale.descuento || 0);
    const bucket = porMetodo[sale.pago.metodo] || (porMetodo[sale.pago.metodo] = { cantidad: 0, totalCents: 0 });
    bucket.cantidad += 1;
    bucket.totalCents += toCents(sale.total);
  }

  const metodoOut = {};
  for (const [metodo, b] of Object.entries(porMetodo)) {
    metodoOut[metodo] = { cantidad: b.cantidad, total: toDollars(b.totalCents) };
  }

  return {
    fecha,
    numeroVentas: delDia.length,
    subtotal: toDollars(subtotalCents),
    descuentos: toDollars(descuentoCents),
    ivaRecaudado: toDollars(ivaCents),
    totalVendido: toDollars(totalCents),
    porMetodo: metodoOut,
  };
}

function formatCut(cut) {
  const out = [];
  out.push('======== CORTE DE CAJA ========');
  out.push(`Fecha:          ${cut.fecha}`);
  out.push(`N.º de ventas:  ${cut.numeroVentas}`);
  out.push(`Subtotal:       $${cut.subtotal.toFixed(2)}`);
  out.push(`Descuentos:     $${cut.descuentos.toFixed(2)}`);
  out.push(`IVA recaudado:  $${cut.ivaRecaudado.toFixed(2)}`);
  out.push(`TOTAL VENDIDO:  $${cut.totalVendido.toFixed(2)}`);
  out.push('--- Por método de pago ---');
  for (const [metodo, b] of Object.entries(cut.porMetodo)) {
    out.push(`${metodo}: ${b.cantidad} venta(s), $${b.total.toFixed(2)}`);
  }
  out.push('===============================');
  return out.join('\n');
}

module.exports = { SalesStore, dailyCut, formatCut };
