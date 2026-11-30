'use strict';

/**
 * cli.js — Interfaz de línea de comandos (readline, sin dependencias).
 *
 * Uso interactivo:   node cli.js
 * Uso programado:    printf 'agregar TEG002 2\ncobrar efectivo 50\nsalir\n' | node cli.js
 *
 * Comandos:
 *   productos                     Lista el catálogo
 *   agregar <SKU> [cantidad]      Agrega al carrito (valida stock)
 *   quitar <SKU>                  Quita un producto del carrito
 *   cantidad <SKU> <n>            Fija la cantidad de un ítem
 *   carrito                       Muestra el carrito y su subtotal
 *   cobrar efectivo <recibido> [descuento%]   Ej.: cobrar efectivo 100 10%
 *   cobrar tarjeta [descuento%]               Ej.: cobrar tarjeta 5%
 *   corte                         Corte de caja del día
 *   ayuda                         Esta ayuda
 *   salir                         Termina
 *
 * Variable de entorno POS_DATA_FILE: ruta del JSON de ventas
 * (por defecto: data/ventas.json junto a este archivo).
 */

const readline = require('node:readline');
const path = require('node:path');
const { listProducts } = require('./src/catalog');
const { Cart } = require('./src/cart');
const { calculateTotals, processPayment } = require('./src/checkout');
const { buildSale, formatReceipt, toJSON } = require('./src/receipt');
const { SalesStore, dailyCut, formatCut } = require('./src/salesStore');
const { formatMoney } = require('./src/money');

const DATA_FILE = process.env.POS_DATA_FILE || path.join(__dirname, 'data', 'ventas.json');

const HELP = [
  'Comandos: productos | agregar <SKU> [cant] | quitar <SKU> | cantidad <SKU> <n>',
  '          carrito | cobrar efectivo <recibido> [desc%] | cobrar tarjeta [desc%]',
  '          corte | ayuda | salir',
].join('\n');

function parseDiscount(args) {
  const found = args.find((a) => /%$/.test(a));
  if (!found) return 0;
  const n = Number(found.replace('%', ''));
  if (!Number.isFinite(n)) throw new Error(`Descuento inválido: ${found}`);
  return n;
}

function createSession({ store = new SalesStore(DATA_FILE), out = console.log } = {}) {
  const cart = new Cart();

  function showCart() {
    if (cart.isEmpty()) { out('Carrito vacío.'); return; }
    for (const item of cart.items()) {
      out(`${item.cantidad} x ${item.sku} ${item.nombre} — ${formatMoney(Math.round(item.precio * 100))} c/u`);
    }
    out(`Subtotal (sin IVA): ${formatMoney(cart.subtotalCents())}`);
  }

  function checkout(metodo, args) {
    const descuentoPorcentaje = parseDiscount(args);
    const totals = calculateTotals(cart, { descuentoPorcentaje });
    let payment;
    if (metodo === 'efectivo') {
      const montoArg = args.find((a) => !/%$/.test(a));
      payment = processPayment(totals, { metodo, montoRecibido: Number(montoArg) });
    } else {
      payment = processPayment(totals, { metodo });
    }
    const sale = buildSale({ numero: store.nextNumber(), cart, totals, payment });
    store.register(sale);
    cart.clear();
    out(formatReceipt(sale));
    out('--- Comprobante JSON ---');
    out(toJSON(sale));
    return sale;
  }

  /** Procesa una línea de comando. Devuelve false si se debe terminar. */
  function handle(line) {
    const parts = line.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return true;
    const [cmd, ...args] = parts;
    try {
      switch (cmd.toLowerCase()) {
        case 'productos':
          for (const p of listProducts()) {
            out(`${p.sku}  ${p.nombre}  ${formatMoney(Math.round(p.precio * 100))}  (stock: ${p.stock})`);
          }
          break;
        case 'agregar':
          cart.add(args[0], args[1] ? Number(args[1]) : 1);
          out(`Agregado: ${args[0]} x${args[1] ? Number(args[1]) : 1}`);
          break;
        case 'quitar':
          cart.remove(args[0]);
          out(`Quitado: ${args[0]}`);
          break;
        case 'cantidad':
          cart.setQuantity(args[0], Number(args[1]));
          out(`Cantidad actualizada: ${args[0]} = ${args[1]}`);
          break;
        case 'carrito':
          showCart();
          break;
        case 'cobrar':
          if (args[0] !== 'efectivo' && args[0] !== 'tarjeta') {
            throw new Error('Use: cobrar efectivo <recibido> [desc%] | cobrar tarjeta [desc%]');
          }
          checkout(args[0], args.slice(1));
          break;
        case 'corte': {
          const cut = dailyCut(store.list());
          out(formatCut(cut));
          out('--- Corte JSON ---');
          out(JSON.stringify(cut, null, 2));
          break;
        }
        case 'ayuda':
          out(HELP);
          break;
        case 'salir':
        case 'exit':
        case 'quit':
          return false;
        default:
          out(`Comando no reconocido: ${cmd}. Escriba "ayuda".`);
      }
    } catch (err) {
      out(`Error: ${err.message}`);
    }
    return true;
  }

  return { handle, cart, store };
}

function main() {
  const session = createSession();
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, prompt: 'POS> ' });
  console.log('Punto de Venta POS — Lucmatek (demo de portafolio)');
  console.log(HELP);
  rl.prompt();
  rl.on('line', (line) => {
    if (!session.handle(line)) { rl.close(); return; }
    rl.prompt();
  });
  rl.on('close', () => console.log('Fin de la sesión.'));
}

if (require.main === module) main();

module.exports = { createSession };
