# Punto de Venta (POS) — Node.js puro, cero dependencias

Sistema de punto de venta de consola que reproduce la **lógica comercial real de una tienda de tecnología**: catálogo con stock, carrito, cobro con impuestos, comprobantes, registro de ventas y corte de caja. Sin frameworks ni paquetes externos: solo la biblioteca estándar de Node.js.

> Es la operación diaria de **Tegnamax** (mi tienda de tecnología en Quito) destilada a su núcleo programable — y la misma lógica que, a otra escala, vive en **FactuMat**, el sistema de facturación que desarrollé para la tienda: productos, impuestos, comprobantes y cierre de caja.

**Autor:** Lucas Matías Guanin Chusin / **Lucmatek** — Quito, Ecuador

---

## Qué demuestra

- **Lógica de negocio separable y testeable:** cada módulo de `src/` es lógica pura (o con una sola responsabilidad de E/S) y se prueba sin levantar la interfaz.
- **Matemática monetaria correcta:** todo se calcula en **centavos enteros** con redondeo *half up* documentado, para que comprobante, cobro y corte cuadren siempre al centavo (nada de `0.1 + 0.2 = 0.30000000000000004`).
- **Impuestos reales de Ecuador:** IVA del **15 %** aplicado sobre la base imponible (después del descuento).
- **Reglas de caja reales:** validación de stock disponible (incluido el acumulado en el carrito), pago en efectivo con cálculo de cambio, tarjeta sin cambio, descuento opcional en porcentaje.
- **Trazabilidad:** comprobante con número secuencial (`001-001-000000001`), fecha, detalle, impuestos y total, emitido en **texto plano para imprimir** y en **JSON** para sistemas.
- **Cierre del día:** registro persistente de ventas en JSON y **corte de caja** con total vendido, número de ventas, IVA recaudado y desglose por método de pago.

## Cómo correrlo

Requisitos: Node.js 18 o superior. No hay nada que instalar (`npm install` no es necesario: cero dependencias).

```bash
npm start          # o: node cli.js
npm test           # suite de tests con node:test
```

### Comandos de la CLI

| Comando | Descripción |
|---|---|
| `productos` | Lista el catálogo (SKU, precio, stock) |
| `agregar <SKU> [cantidad]` | Agrega al carrito validando stock |
| `quitar <SKU>` | Quita un producto del carrito |
| `cantidad <SKU> <n>` | Fija la cantidad de un ítem (0 lo elimina) |
| `carrito` | Muestra el carrito y su subtotal |
| `cobrar efectivo <recibido> [desc%]` | Cobra en efectivo y calcula el cambio. Ej.: `cobrar efectivo 100 10%` |
| `cobrar tarjeta [desc%]` | Cobra con tarjeta el total exacto |
| `corte` | Corte de caja del día |
| `ayuda` / `salir` | Ayuda / terminar |

También acepta entrada programada, útil para pruebas y demostraciones:

```bash
printf 'agregar TEG012 1\ncobrar efectivo 120\ncorte\nsalir\n' | node cli.js
```

La ruta del archivo de ventas se puede cambiar con la variable de entorno `POS_DATA_FILE` (por defecto `data/ventas.json`).

## Ejemplo: una venta completa

```text
POS> agregar TEG012 1
POS> cobrar efectivo 120
==========================================
     TEGNAMAX — Punto de Venta (demo)
              Quito, Ecuador
==========================================
Comprobante: 001-001-000000001
------------------------------------------
1 x TEG012 Producto de referencia  $100.00
     @ $100.00 c/u
------------------------------------------
Subtotal:                          $100.00
Base imponible:                    $100.00
IVA (15%):                          $15.00
TOTAL:                             $115.00
------------------------------------------
Método de pago:                   efectivo
Recibido:                          $120.00
Cambio:                              $5.00
==========================================
         ¡Gracias por su compra!
==========================================
```

Y el corte de caja tras esa venta más una segunda con tarjeta
(2 × mouse $12,50 + 1 × teclado $39,99 = subtotal $64,99, IVA $9,75, total $74,74):

```text
======== CORTE DE CAJA ========
N.º de ventas:  2
IVA recaudado:  $24.75
TOTAL VENDIDO:  $189.74
efectivo: 1 venta(s), $115.00
tarjeta:  1 venta(s), $74.74
```

## Reglas de cálculo (documentadas)

1. `subtotal = Σ precio × cantidad`
2. `descuento = round(subtotal × %descuento)` — opcional, 0–100 %, se aplica **antes** del impuesto
3. `base imponible = subtotal − descuento`
4. `IVA = round(base × 0.15)` — IVA de Ecuador
5. `total = base + IVA`
6. Efectivo: `cambio = recibido − total` (el recibido debe cubrir el total). Tarjeta: se cobra el total exacto, sin cambio.

Todos los pasos se ejecutan en centavos enteros; el redondeo es *half up* y ocurre una sola vez por concepto, así la suma de los comprobantes siempre iguala el corte de caja.

## Tests

11 tests con `node:test` y vectores numéricos documentados en los comentarios de `test/pos.test.js`, entre ellos:

- Producto de $100 → IVA $15 → total $115
- Carrito mixto con cantidades → $64,99 + $9,75 = $74,74
- Cambio de efectivo y rechazo de monto insuficiente
- Descuento del 10 % aplicado antes del IVA → total $103,50
- Stock insuficiente rechazado (directo y acumulado)
- Corte de caja: 2 ventas suman $189,74 con IVA recaudado de $24,75

```bash
npm test
```

## Estructura

```text
punto-de-venta-pos/
├── cli.js               # Interfaz de consola (readline)
├── package.json         # Sin dependencias
├── src/
│   ├── money.js         # Centavos enteros, redondeo y formato
│   ├── catalog.js       # Catálogo ficticio: 12 productos de tecnología
│   ├── cart.js          # Carrito con validación de stock
│   ├── checkout.js      # Subtotal, descuento, IVA 15 %, pago y cambio
│   ├── receipt.js       # Comprobante: texto para imprimir + JSON
│   └── salesStore.js    # Registro de ventas (JSON) y corte de caja
├── test/
│   └── pos.test.js      # 11 tests con vectores documentados
└── data/                # ventas.json (generado, en .gitignore)
```

## Alcance y límites honestos

Es una demo de portafolio: los productos son ficticios, el stock no se descuenta de un inventario central tras la venta y el comprobante **no** es un documento tributario autorizado por el SRI (eso es FactuMat). La persistencia es un archivo JSON local, suficiente para demostrar el flujo completo y auditar el corte a mano.

## Licencia

MIT — ver [LICENSE](LICENSE). © 2026 Lucas Matías Guanin Chusin / Lucmatek
