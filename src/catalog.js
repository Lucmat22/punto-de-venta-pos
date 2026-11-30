'use strict';

/**
 * catalog.js — Catálogo ficticio de productos de tecnología.
 * Inspirado en el tipo de mercadería de una tienda real de tecnología
 * en Quito (Tegnamax), pero con datos 100% ficticios para el portafolio.
 * Precios en dólares (USD), sin IVA incluido: el IVA se calcula al cobrar.
 */

const PRODUCTS = Object.freeze([
  { sku: 'TEG001', nombre: 'Laptop Lenovo IdeaPad Slim 3 15.6"', precio: 529.99, stock: 8 },
  { sku: 'TEG002', nombre: 'Mouse inalámbrico Logitech M170', precio: 12.50, stock: 60 },
  { sku: 'TEG003', nombre: 'Teclado mecánico RGB Redragon K552', precio: 39.99, stock: 25 },
  { sku: 'TEG004', nombre: 'Monitor Samsung 24" FHD IPS', precio: 139.00, stock: 12 },
  { sku: 'TEG005', nombre: 'Disco SSD Kingston NV2 500GB NVMe', precio: 54.99, stock: 40 },
  { sku: 'TEG006', nombre: 'Memoria RAM DDR4 16GB 3200MHz', precio: 42.00, stock: 35 },
  { sku: 'TEG007', nombre: 'Audífonos Bluetooth Sony WH-CH520', precio: 59.99, stock: 20 },
  { sku: 'TEG008', nombre: 'Cargador USB-C 65W carga rápida', precio: 24.99, stock: 50 },
  { sku: 'TEG009', nombre: 'Router TP-Link Archer C6 WiFi AC1200', precio: 44.50, stock: 18 },
  { sku: 'TEG010', nombre: 'Cámara web Logitech C920s Full HD', precio: 69.99, stock: 10 },
  { sku: 'TEG011', nombre: 'Hub USB 3.0 de 4 puertos', precio: 15.99, stock: 45 },
  { sku: 'TEG012', nombre: 'Producto de referencia $100 (demo)', precio: 100.00, stock: 5 },
]);

function listProducts() {
  return PRODUCTS.map((p) => ({ ...p }));
}

function findBySku(sku) {
  if (typeof sku !== 'string') return null;
  const found = PRODUCTS.find((p) => p.sku === sku.trim().toUpperCase());
  return found ? { ...found } : null;
}

module.exports = { PRODUCTS, listProducts, findBySku };
