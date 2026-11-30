'use strict';

const { findBySku } = require('./catalog');
const { toCents } = require('./money');

/**
 * cart.js — Carrito de compras con validación de stock.
 * No conoce impuestos ni pagos: solo acumula ítems válidos.
 */
class Cart {
  constructor() {
    /** @type {Map<string, {sku:string, nombre:string, precio:number, cantidad:number}>} */
    this._items = new Map();
  }

  /**
   * Agrega `cantidad` unidades del producto `sku`.
   * Lanza Error si el SKU no existe, la cantidad no es un entero positivo
   * o la cantidad acumulada supera el stock disponible.
   */
  add(sku, cantidad = 1) {
    const product = findBySku(sku);
    if (!product) throw new Error(`Producto no encontrado: ${sku}`);
    if (!Number.isInteger(cantidad) || cantidad <= 0) {
      throw new Error('La cantidad debe ser un entero positivo.');
    }
    const current = this._items.get(product.sku);
    const nuevaCantidad = (current ? current.cantidad : 0) + cantidad;
    if (nuevaCantidad > product.stock) {
      throw new Error(
        `Stock insuficiente para ${product.sku} (${product.nombre}): ` +
        `disponible ${product.stock}, solicitado ${nuevaCantidad}.`
      );
    }
    this._items.set(product.sku, {
      sku: product.sku,
      nombre: product.nombre,
      precio: product.precio,
      cantidad: nuevaCantidad,
      stock: product.stock,
    });
    return this;
  }

  /** Quita por completo un producto del carrito. */
  remove(sku) {
    const key = typeof sku === 'string' ? sku.trim().toUpperCase() : sku;
    if (!this._items.delete(key)) {
      throw new Error(`El producto ${sku} no está en el carrito.`);
    }
    return this;
  }

  /** Fija la cantidad exacta de un ítem (0 lo elimina), validando stock. */
  setQuantity(sku, cantidad) {
    if (!Number.isInteger(cantidad) || cantidad < 0) {
      throw new Error('La cantidad debe ser un entero mayor o igual a 0.');
    }
    const key = typeof sku === 'string' ? sku.trim().toUpperCase() : sku;
    if (cantidad === 0) {
      this._items.delete(key);
      return this;
    }
    const existing = this._items.get(key);
    if (existing) this._items.delete(key);
    // Reutiliza add() para validar existencia y stock sobre el total nuevo.
    try {
      this.add(key, cantidad);
    } catch (err) {
      if (existing) this._items.set(key, existing);
      throw err;
    }
    return this;
  }

  clear() {
    this._items.clear();
    return this;
  }

  isEmpty() {
    return this._items.size === 0;
  }

  /** Ítems como arreglo (copias), en orden de ingreso. */
  items() {
    return [...this._items.values()].map(({ stock, ...rest }) => ({ ...rest }));
  }

  /** Subtotal del carrito en centavos enteros (sin IVA ni descuento). */
  subtotalCents() {
    let total = 0;
    for (const item of this._items.values()) {
      total += toCents(item.precio) * item.cantidad;
    }
    return total;
  }

  totalUnits() {
    let n = 0;
    for (const item of this._items.values()) n += item.cantidad;
    return n;
  }
}

module.exports = { Cart };
