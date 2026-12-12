# Giros

Las tres llaves autorizan el pago, pero la plata todavía no sale. Cuando giran las tres, la plataforma consulta la factura en la DIAN, revisa todo otra vez y gira o retiene. Entre la factura y el giro pueden pasar días: la factura se pudo endosar, quien compra la pudo reclamar o alguien pudo liberar a mano un pago que no debía. Cada giro queda sellado en una bitácora encadenada: cada registro guarda la huella SHA-256 del anterior.

```
3 llaves giradas → la plataforma revisa justo antes de girar (girarSiListo)
   ├─ todo bien    → Girado al dueño de la factura, con comprobante de la fiduciaria
   ├─ regla blanda → Retenido: la llave de Datos (o Cupo) se frena y Coordinación lo libera o lo rechaza
   └─ regla dura   → No se puede girar: aunque una persona lo libere, la revisión lo vuelve a frenar
```

Solo el giro pone `entrega.paid`: con las tres llaves y sin giro, el pago sigue "en espera" en `vista.ts`.

## Lo que se revisa antes de girar (`revisarGiro` en `src/lib/giros/revisar.ts`)

| Revisión | Si falla |
|---|---|
| Hay factura con CUFE | No se puede girar |
| Ese CUFE no se ha girado en otro pago de ninguna emergencia (una factura, un giro) | No se puede girar |
| Lo facturado no pasa de lo asignado | No se puede girar |
| El proveedor sigue validado | Retiene; si está rechazado, no se puede girar |
| DIAN: la factura existe y no tiene reclamo (evento 031) | Retiene |
| DIAN: el dueño de la factura es el mismo | No frena: el giro va al dueño de hoy y sale una alerta |
| Llegó menos de lo pedido y una persona lo liberó | No frena: se gira solo lo que llegó y sale una alerta |

Las facturas de la demo tienen un CUFE que sale de su número (`cufeOf`), así que su DIAN se simula en `dianDeLaDemo`. Una factura real (otro CUFE) se consulta con `POST /api/dian`, que usa el endpoint `/co/dian/electronic-document/v1` de Croma. Sin `CROMA_API_KEY` responde `simulado` y el giro la trata como no verificada.

Si la DIAN o Croma no responden, decide `whenDianIsDown()`. **Esa regla está pendiente (TODO de Sebas): hoy retiene siempre.**

## Alertas (`alertasDeGiros`, se recalculan, no se guardan)

Doble pago intentado, plata a alguien distinto del proveedor (factura endosada), giro sin verificar en la DIAN, pago parcial y monto atípico (más de 2,5 veces la mediana de los giros anteriores al mismo proveedor). Se ven en `/coordinacion/giros`.

## Para verlo desde la interfaz

Para empezar con la demo limpia, abre una ventana de incógnito o reinicia la demo.

1. **Giro normal.** En `/confirmar` usa el código **4821** y dile que llegó todo. El pago TL-TER-0103 se gira a Distribuidora Río Sipí. En su página pública aparece *A quién fue la plata*, el comprobante y su sello en la bitácora.
2. **Factura endosada.** En `/confirmar` usa el código **5307**. La factura TLO-0931 se vendió a una empresa de factoring: el giro de TL-TER-0116 va a *Liquidez del Pacífico S.A.S.* y no al proveedor, y sale la alerta *Otro beneficiario*.
3. **Giro retenido.** En `/confirmar` usa el código **6142**. Quien compra reclamó la factura VS-0502 en la DIAN: el giro de TL-TER-0132 se retiene. Entra como Coordinación (`/entrar`), en *Pagos* elige TL-TER-0132 y dale **Liberar el pago** con una razón: el reclamo ya está revisado, así que se gira.
4. **Pago parcial.** En `/coordinacion/pagos` libera TL-TER-0134 (llegaron 1.800 de 3.000 kits): se giran $72 M de $120 M.

En `/coordinacion/giros` están los giros, las alertas y la bitácora. **Verificar la bitácora** recalcula toda la cadena; la página pública de cada pago tiene **Comprobar la cadena**. Para ver cómo se rompe, cambia un `amount` de `ledger` en el localStorage (`tres-llaves:v3`, DevTools → Application) y recarga: dice en qué registro se rompe.

## Pendiente

- `whenDianIsDown()`: qué hacer si la DIAN no responde.
- Probar `/api/dian` con una factura real y `CROMA_API_KEY`. Los campos del tenedor legítimo y de los eventos se dedujeron de la descripción del endpoint.
- La bitácora vive en el navegador: detecta si alguien la altera, pero no impide que la reescriban completa. En producción el último hash se publicaría por fuera (por ejemplo, a diario ante un organismo de control).
