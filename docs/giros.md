# Giros

Las tres llaves autorizan el pago, pero la plata todavía no sale. Con las tres llaves se **ordena el giro**, que se revisa otra vez justo antes de girar. Después quien paga (la fiducia o la tesorería del actor que compró) registra el comprobante. Cada paso queda sellado en una bitácora encadenada con hashes.

```
3 llaves giradas → Lista para girar
   → Ordenar el giro → revisión justo antes de girar
        ├─ todo bien    → Ordenado → Registrar comprobante → Pagada
        ├─ regla blanda → Retenido → una persona lo libera o lo bloquea, con su razón
        └─ regla dura   → Bloqueado → nadie lo salta
```

## Lo que se revisa antes de girar (`checkBeforeGiro` en `src/lib/giros.ts`)

| Revisión | Si falla |
|---|---|
| Giraron las tres llaves | Bloquea |
| Hay factura con CUFE para la entrega | Bloquea |
| Ese CUFE no tiene otro giro (una factura, un giro) | Bloquea |
| Lo facturado no pasa de lo asignado | Bloquea |
| La entrega no tiene otro giro en curso | Bloquea |
| El proveedor sigue validado | Retiene; si está rechazado, bloquea |
| Lo girado al proveedor no pasa su tope | Retiene |
| DIAN: la factura existe, sin reclamo (031), mismo tenedor legítimo | Retiene; si la factura se endosó, el giro va al tenedor |

Si la DIAN o Croma no responden, decide `whenDianIsDown()`. Esa regla está pendiente: hoy retiene siempre.

## Alertas (`giroAlerts`, se recalculan, no se guardan)

Doble pago intentado, girado de más, plata a alguien distinto del proveedor, giro sin verificar en la DIAN, fraccionamiento (giros al mismo proveedor que juntos pasan su tope en 30 días aunque ninguno lo pase solo) y monto atípico (más de 2,5 veces la mediana de sus giros anteriores).

## Para ver los tres casos desde la interfaz

Para empezar con la demo limpia, abre una ventana de incógnito o borra `tres-llaves:demo:v2` del localStorage (DevTools → Application → Local Storage).

1. **Giro normal.** En `/recibidos` confirma el código **4821**. En `/asignaciones`, en *Agua potable para Tadó, entrega 3*, dale **Ordenar el giro** y luego **Registrar comprobante**.
2. **Doble pago bloqueado.** En `/facturas` elige la *Factura repetida* y dale **Verificar factura** (se frena). En `/asignaciones`, en la entrega 4 de Tadó, dale **Decidir** y **Girar la llave** con una razón. En `/recibidos` confirma el código **5937**. De vuelta en la entrega 4, **Ordenar el giro** sale bloqueado: ese CUFE ya se giró en la entrega 2. Aunque una persona haya girado la llave de datos, el giro no sale.
3. **Giro retenido.** En `/facturas` sube `docs/ejemplos/factura-carpas-palmar.xml` y dale **Verificar factura** (se frena). En `/asignaciones`, en las carpas, dale **Decidir** y **Girar la llave**. En `/recibidos` confirma el código **6102**. **Ordenar el giro** queda retenido porque el proveedor sigue en revisión: **Decidir el giro** y **Liberar el giro** con una razón.

En `/giros` se ven los giros, las alertas y la bitácora. **Verificar la bitácora** recalcula toda la cadena. Para ver cómo se rompe, cambia un `amount` de `ledger` en el localStorage (`tres-llaves:demo:v2`) y recarga.

## Integración pendiente con las pantallas

Estas pantallas todavía dicen "pagada" cuando giran las tres llaves, sin mirar el giro. Hay que cambiar `phaseOf(keysOf(delivery, demo))` por `livePhase(demo, delivery)` de `src/lib/giros.ts`:

- `src/components/recibidos/where-money-went.tsx`: `spendOf(...)`, `const phases = rows.map(...)` y `statusOf(row, keys)`.
- `src/lib/recibidos.ts`: `spendOf` y `statusOf` calculan "pagada" con `phaseOf`. Deben recibir la fase de `livePhase` y sumar lo girado con el monto del giro.
- `src/components/recibidos/confirm-form.tsx`: `const paid = phaseOf(keys) === "pagada"`. Además, el atajo del código **4821** debería ofrecer también **5937** y **6102**.
- `src/components/inicio/hero-panel.tsx`: `const paid = phaseOf(keys) === "pagada"`.

También falta:

- Probar `/api/dian` con una factura real y `CROMA_API_KEY`. Los campos del tenedor legítimo y de los eventos se dedujeron de la descripción del endpoint.
- La bitácora vive en el navegador: detecta si alguien la altera, pero no impide que la reescriban completa. En producción el último hash se publicaría por fuera (por ejemplo, a diario ante un organismo de control).
