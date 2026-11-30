'use strict';



const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { Cart } = require('../src/cart');
const { calculateTotals, processPayment, IVA_RATE } = require('../src/checkout');
const { buildSale, formatReceipt, toJSON } = require('../src/receipt');
const { SalesStore, dailyCut } = require('../src/salesStore');
const { round2 } = require('../src/money');
const { listProducts, findBySku } = require('../src/catalog');

function cartWith(...entries) {
  const cart = new Cart();
  for (const [sku, qty] of entries) cart.add(sku, qty);
  return cart;
}

function tmpStore() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pos-test-'));
  return new SalesStore(path.join(dir, 'ventas.json'));
}

test('catálogo: 10-12 productos con SKU, precio y stock válidos', () => {
  const products = listProducts();
  assert.ok(products.length >= 10 && products.length <= 12);
  const skus = new Set(products.map((p) => p.sku));
  assert.equal(skus.size, products.length, 'SKUs únicos');
  for (const p of products) {
    assert.ok(p.precio > 0 && Number.isInteger(p.stock) && p.stock > 0);
  }
  assert.equal(findBySku('teg001').sku, 'TEG001', 'búsqueda insensible a mayúsculas');
  assert.equal(findBySku('NOPE'), null);
});

test('V1: producto $100 → IVA $15 → total $115', () => {
  const totals = calculateTotals(cartWith(['TEG012', 1]));
  assert.equal(IVA_RATE, 0.15);
  assert.equal(totals.subtotal, 100.00);
  assert.equal(totals.iva, 15.00);
  assert.equal(totals.total, 115.00);
});

test('V2: carrito mixto con cantidades cuadra al centavo', () => {
  const totals = calculateTotals(cartWith(['TEG002', 2], ['TEG003', 1]));
  assert.equal(totals.subtotal, 64.99);
  assert.equal(totals.iva, 9.75);
  assert.equal(totals.total, 74.74);
});

test('V3: pago en efectivo calcula el cambio; recibido insuficiente se rechaza', () => {
  const totals = calculateTotals(cartWith(['TEG012', 1]));
  const payment = processPayment(totals, { metodo: 'efectivo', montoRecibido: 120 });
  assert.equal(payment.cambio, 5.00);
  assert.throws(() => processPayment(totals, { metodo: 'efectivo', montoRecibido: 100 }), /insuficiente/);
});

test('tarjeta: cobra el total exacto y nunca da cambio', () => {
  const totals = calculateTotals(cartWith(['TEG012', 1]));
  const payment = processPayment(totals, { metodo: 'tarjeta' });
  assert.equal(payment.montoRecibido, 115.00);
  assert.equal(payment.cambio, 0);
  assert.throws(() => processPayment(totals, { metodo: 'cheque' }), /Método de pago inválido/);
});

test('V4: descuento del 10% se aplica antes del IVA', () => {
  const totals = calculateTotals(cartWith(['TEG012', 1]), { descuentoPorcentaje: 10 });
  assert.equal(totals.descuento, 10.00);
  assert.equal(totals.baseImponible, 90.00);
  assert.equal(totals.iva, 13.50);
  assert.equal(totals.total, 103.50);
  assert.throws(() => calculateTotals(cartWith(['TEG012', 1]), { descuentoPorcentaje: 101 }), /entre 0 y 100/);
});

test('V5: stock insuficiente es rechazado (también acumulado)', () => {
  const cart = new Cart();
  assert.throws(() => cart.add('TEG012', 6), /Stock insuficiente/);
  cart.add('TEG012', 5);
  assert.throws(() => cart.add('TEG012', 1), /Stock insuficiente/);
  assert.throws(() => cart.add('XXXX', 1), /no encontrado/);
  assert.throws(() => cart.add('TEG001', 0), /entero positivo/);
});

test('carrito: quitar y fijar cantidad actualizan el subtotal', () => {
  const cart = cartWith(['TEG002', 3], ['TEG011', 1]);
  assert.equal(round2(cart.subtotalCents() / 100), 53.49);
  cart.setQuantity('TEG002', 1);
  assert.equal(round2(cart.subtotalCents() / 100), 28.49);
  cart.remove('TEG011');
  assert.equal(cart.totalUnits(), 1);
  cart.setQuantity('TEG002', 0);
  assert.ok(cart.isEmpty());
  assert.throws(() => calculateTotals(cart), /carrito vacío/);
});

test('comprobante: número secuencial, detalle, impuestos y recibo en texto', () => {
  const cart = cartWith(['TEG012', 1]);
  const totals = calculateTotals(cart);
  const payment = processPayment(totals, { metodo: 'efectivo', montoRecibido: 120 });
  const sale = buildSale({ numero: 7, fecha: new Date('2026-11-30T15:00:00.000Z'), cart, totals, payment });

  assert.equal(sale.numeroFormateado, '001-001-000000007');
  assert.equal(sale.detalle.length, 1);
  assert.equal(sale.detalle[0].importe, 100.00);
  assert.equal(sale.iva, 15.00);
  assert.equal(sale.total, 115.00);
  assert.equal(sale.pago.cambio, 5.00);

  const parsed = JSON.parse(toJSON(sale));
  assert.equal(parsed.numero, 7);
  assert.equal(parsed.total, 115.00);

  const text = formatReceipt(sale);
  assert.match(text, /Comprobante: 001-001-000000007/);
  assert.match(text, /IVA \(15%\):\s+\$15\.00/);
  assert.match(text, /TOTAL:\s+\$115\.00/);
  assert.match(text, /Cambio:\s+\$5\.00/);
});

test('V6: persistencia JSON, secuencia y corte de caja cuadran', () => {
  const store = tmpStore();
  const fecha = new Date();

  const cartA = cartWith(['TEG012', 1]);
  const totalsA = calculateTotals(cartA);
  const saleA = buildSale({
    numero: store.nextNumber(), fecha, cart: cartA, totals: totalsA,
    payment: processPayment(totalsA, { metodo: 'efectivo', montoRecibido: 120 }),
  });
  store.register(saleA);
  assert.equal(saleA.numero, 1);

  const cartB = cartWith(['TEG002', 2], ['TEG003', 1]);
  const totalsB = calculateTotals(cartB);
  const saleB = buildSale({
    numero: store.nextNumber(), fecha, cart: cartB, totals: totalsB,
    payment: processPayment(totalsB, { metodo: 'tarjeta' }),
  });
  store.register(saleB);
  assert.equal(saleB.numero, 2);
  assert.equal(store.nextNumber(), 3);
  assert.throws(() => store.register(saleB), /Ya existe/);

  const reloaded = new SalesStore(store.filePath);
  assert.equal(reloaded.list().length, 2);

  const cut = dailyCut(reloaded.list(), fecha.toISOString().slice(0, 10));
  assert.equal(cut.numeroVentas, 2);
  assert.equal(cut.totalVendido, 189.74);
  assert.equal(cut.ivaRecaudado, 24.75);
  assert.deepEqual(cut.porMetodo.efectivo, { cantidad: 1, total: 115.00 });
  assert.deepEqual(cut.porMetodo.tarjeta, { cantidad: 1, total: 74.74 });

  const empty = dailyCut(reloaded.list(), '2000-01-01');
  assert.equal(empty.numeroVentas, 0);
  assert.equal(empty.totalVendido, 0);
});

test('redondeo: medio centavo del IVA sube (half up) y no hay deriva flotante', () => {
  const cart = new Cart();
  cart.add('TEG011', 3);
  const totals = calculateTotals(cart);
  assert.equal(totals.subtotal, 47.97);
  assert.equal(totals.iva, 7.20);
  assert.equal(totals.total, 55.17);
  assert.equal(round2(0.1 + 0.2), 0.3);
});
