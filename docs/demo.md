# Recorrido de la demo

Prototipo en línea: https://tres-llaves.vercel.app

Todo lo que se hace en la demo se guarda en el navegador de quien la usa, así que cada persona puede probar sin dañarle nada a otra. Los actores, las cifras y los pagos son de ejemplo; qué es real y qué es simulado está en [DECLARACION_IA.md](../DECLARACION_IA.md).

El recorrido sigue el ciclo que pide el reto: proveedor validado, rubro con tope, asignación, factura, recibido y la alerta que salta cuando algo no cuadra.

## 1. Lo que ve cualquier persona, sin cuenta

| Qué abrir | Qué debe verse |
|---|---|
| [La emergencia](https://tres-llaves.vercel.app/emergencias/terremoto-2026) | Lo comprometido por todos los actores, lo girado con sus tres llaves y lo frenado antes de pagarse |
| [La plata](https://tres-llaves.vercel.app/emergencias/terremoto-2026/plata) | Quién aportó, quién ejecuta y el tope de cada rubro, que es un porcentaje del total |
| [Un pago frenado](https://tres-llaves.vercel.app/emergencias/terremoto-2026/pagos/TL-TER-0104) | Agua potable para Tadó, entrega 4: la factura cobra $27.600 por kit y lo pactado fue $20.000, 38 % más. La llave de Datos lo frenó y la plata sigue en la caja. La página muestra el viaje completo, desde la necesidad hasta el giro |
| [La obra](https://tres-llaves.vercel.app/emergencias/terremoto-2026/obra) | El puesto de salud de Nóvita: plata invertida, avance medido por la interventoría, cronograma y las fotos de la última jornada |
| [El mapa](https://tres-llaves.vercel.app/emergencias/terremoto-2026/mapa) | Lo asignado y lo girado en cada municipio |

## 2. El recibido: la tercera llave

En [/confirmar](https://tres-llaves.vercel.app/confirmar) la junta de acción comunal confirma con un código lo que llegó. El código nunca pasa por el proveedor.

| Código | Qué confirma |
|---|---|
| `6142` | Una entrega de ayuda en Condoto |
| `472913` | La cimentación del puesto de salud de Nóvita, una parte terminada de la obra |

Al confirmar, gira la llave de Recibido. Si la junta dice que llegó menos, se gira solo lo que llegó.

## 3. Con cuenta

Se entra en [/portal](https://tres-llaves.vercel.app/portal) eligiendo una persona de la lista. Para cambiar de persona: el avatar de abajo a la izquierda y «Cambiar de cuenta».

| Persona | Papel | Qué probar |
|---|---|---|
| Yesenia Mosquera | Quien compra, Gobernación del Chocó | En «Hoy» hay una convocatoria con ofertas por elegir. Otra, de carpas, no deja elegir ninguna oferta porque al rubro de albergue no le queda cupo: el sistema bloquea antes de asignar. En «Obras» está el seguimiento de la obra y el informe de la interventoría |
| Jairo Palacios | Ordenador del gasto, Gobernación del Chocó | Firma el cupo de lo que asignó quien compra. Quien asigna no aprueba |
| Carlos Perea | Proveedor, Distribuidora Río Sipí | Tiene dos facturas frenadas: una por precio y otra porque la factura ya se había cobrado en otro pago. Ninguna se suelta a mano: sale cuando corrige la factura |
| Yuliana Mosquera Rentería | Contratista de obra, Constructora del San Juan | Firma el folio del día en «Bitácora», responde la anotación vencida de la interventoría y ve cuándo sale cada pago |
| Darío Palacios Córdoba | Interventoría | En «Mi visita» mide los folios que esperan: solo lo que mide cuenta como avance. En «Informe semanal» el informe ya está armado; escribe el concepto y lo firma |
| Coordinación de la emergencia | Coordinación | Decide los pagos frenados con una nota que queda en la bitácora, mueve el reparto por rubro y ve el rubro que quedó por encima de su tope |

## 4. El punto difícil: el cupo que cambia

En el panel de coordinación, «Rubros por encima de su tope» muestra el caso que el reto pide resolver. Albergue tiene más plata asignada de la que le toca por su porcentaje, porque salió plata de la caja o cambió el reparto después de asignar. Lo asignado no se deshace: el rubro se fija ahí, no admite más compras y los demás rubros ceden esa diferencia. Cada cambio de reparto queda en la bitácora con su fecha.

## 5. Para volver a empezar

Como la demo vive en el navegador, basta abrirla en una ventana privada para verla desde cero.
