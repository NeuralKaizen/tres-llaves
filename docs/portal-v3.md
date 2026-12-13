# Portal v3

Acordado con el usuario el 12 de diciembre de 2026. Se completa con sus ideas por componente. Se construye cuando el
usuario diga "banana".

## Por qué

- Los paneles de hoy están armados como la portada: capítulos apilados, fondos que alternan y títulos enormes. Se leen
  como una página que cuenta algo, no como un lugar de trabajo, y no se entiende qué le toca a cada actor.
- El modelo no es de verdad de tres llaves:
  - quien compra ve el código de la junta, así que puede girar el Recibido él mismo;
  - coordinación puede liberar un pago frenado, lo que equivale a una cuarta llave;
  - la factura no se cruza con ningún documento firmado por otra persona.

## El sistema de tres llaves

Es un cruce de tres vías: un pago sale solo si tres documentos, de tres partes con intereses distintos, dicen lo mismo.

| Llave | Documento | Quién la gira | Qué se verifica |
| --- | --- | --- | --- |
| Cupo | La orden | Ejecutor | Qué se compra, cuánto y a qué precio; que quepa en el tope del rubro |
| Datos | La factura | Proveedor | Que coincida con la orden en precio y cantidad, sea válida en la DIAN y no esté repetida |
| Recibido | El recibido | Junta | Cuánto llegó. El código le llega solo a la junta: el ejecutor nunca lo ve |

- Si los tres documentos coinciden, el pago gira solo y nadie tiene que oprimir "pagar".
- Si no coinciden, nadie lo libera: lo corrige quien tiene el documento que no cuadra. Si una entrega llega incompleta, se
  paga lo que llegó y el resto cuando llegue.
- Las excepciones se deciden al firmar la orden, no al pagar. Si el precio se sale de la mediana, o la empresa se creó
  después del desastre, la orden necesita una segunda firma: la del financiador dueño de esa plata.
- La plata se queda en una caja que ninguno de los tres controla solo (como el Fondo nacional de gestión del riesgo, que
  es un patrimonio autónomo) y sale directo al proveedor. Al ejecutor se le delega cupo, no plata.
- No hay anticipo. Se paga por entregas cortas, y cada una gira el mismo día en que la junta confirma.
- Esta versión cubre solo bienes. Quedan para después:
  - los servicios, con recibido por periodo;
  - las obras, con la firma de la junta y la de un interventor técnico.

## Roles

| Rol | Entra con cuenta | Llave | Cuentas de la demo |
| --- | --- | --- | --- |
| Financiador | Sí | Ninguna: pone la plata y firma las excepciones que tocan su plata. El Fondo nacional también fija el reparto por rubro | Fondo nacional, Cooperación internacional y una empresa ficticia con un compromiso grande |
| Ejecutor | Sí | Cupo | Gobernación del Chocó, Fundación Manos del Pacífico |
| Proveedor | Sí | Datos | Distribuidora Río Sipí, Droguería Andágueda y una empresa que aún no se inscribe |
| Junta | No: por cada entrega recibe un mensaje con un enlace y un código. El teléfono sale del registro de juntas comunales, no lo pone el ejecutor | Recibido | En la demo: "el celular de la junta", con los mensajes que le llegaron |
| Público | No | Ninguna | Ve todo y reporta lo que no llegó |

Coordinación deja de ser un rol.

### Los perfiles (desde el PR #14 de Camila)

El flujo de cada perfil lo define Camila (`src/lib/menus.ts` en los paneles viejos); el portal lo sigue con su
propia estética. El ejecutor tiene dos cuentas por entidad: quien elige y quien firma nunca son la misma.

| Perfil | Menú | Qué hace |
| --- | --- | --- |
| Quien compra | Hoy, Mi cupo, Necesidades, Convocatorias, Pagos, Proveedores | Publica lo que falta y elige la oferta. Si la elegida sale de la regla, deja la razón por escrito. No firma |
| Ordenador del gasto | Por firmar, Pagos, El cupo, Convocatorias | Firma la orden y con eso gira la llave de Cupo. No publica ni elige. No puede firmar una oferta que eligió él |

- Las cuentas: `gobernacion-choco-ordenador` y `fundacion-pacifico-ordenador`, con los mismos ids que en los paneles.
### Quién entra (`src/lib/portal/acceso.ts`)

Al portal entran personas, no entidades. Cada persona tiene un correo, una contraseña y una sola cuenta: su papel
en su entidad. Cada frente llega distinto:

| Frente | Cómo consigue cuenta |
| --- | --- |
| Proveedor | Se registra solo en `/portal?registro`, con el NIT de su empresa. Si la empresa ya tiene a alguien, lo invita esa persona |
| Quien compra y ordenador del gasto | Los invita alguien de su entidad desde Configuración. El enlace es `/portal/invitacion/<código>` |
| Financiador | Tres Llaves crea la cuenta cuando se firma el convenio. Después invita a los suyos |
| Junta | No tiene cuenta: confirma con el código que le llega al celular |

- Un correo no puede tener dos papeles: quien elige ofertas en una entidad no puede también firmar sus órdenes.
- Las personas de ejemplo entran con `<cuenta>@tresllaves.demo` y la contraseña `tresllaves`.
- En la demo todo vive en el navegador, con la contraseña guardada como huella SHA-256. Para que sea de verdad,
  estas mismas reglas pasan a un servidor con base de datos, junto con los datos de la demo: hoy cada navegador
  tiene su copia, y el ordenador no vería desde su computador lo que eligió quien compra. El sitio desplegado está
  en la cuenta de Vercel de Camila.

- Por hablar con Camila:
  - **Coordinación.** En los paneles "decide los pagos frenados". Aquí eso sería una cuarta llave: un frenado
    solo sale cuando se corrige el documento que no cuadra.
  - **Obras.** Esta versión cubre solo bienes.
  - **El financiador.** En los paneles, quien compra también pone la plata. Aquí el financiador delega cupo y el
    ejecutor compra con ese cupo.

## El portal

- Se siente distinto de la landing: barra lateral delgada, sin bloque de encabezado arriba.
- Se diseña para quien lo usa todos los días, no para una demo de pocos minutos.
- Cada rol tiene dos entradas comunes y una propia:
  - **Pendiente:** lo único que pide hacer algo.
  - **Pagos:** la misma tabla para todos.
  - La propia: **Comprar** para el ejecutor, **Vender** para el proveedor y **Mi plata** para el financiador.
- La junta tiene una sola pantalla, pensada para el celular.
- **El folio:** los tres documentos lado a lado (cantidad, precio y firma).
  - Se ilumina la columna de tu llave, y el único botón que ves es el que la gira.
  - Se abre al lado de la tabla de Pagos, sin salir de la página.
- Cada rol se reconoce por su llave y por lo que muestra primero, no por un color propio: el color ya significa estado.
- Desaparecen:
  - el panel de coordinación;
  - Mi aporte;
  - Mi empresa, que pasa al menú de la cuenta.
- La bitácora queda dentro de cada folio, como su historia.

## Ideas del usuario por componente

1. **Barra lateral** (`referencias/barra-lateral.png`). Una píldora oscura y flotante, solo con íconos, montada sobre el
   borde de la hoja. Lo activo va en un círculo. Le sirve porque cada rol tiene pocas secciones.
2. **El aspecto de los componentes.** Como el fondo de la referencia de ChronoTask (la imagen no quedó guardada):
   - superficies grises suaves, con tarjetas blancas encima;
   - una lista con íconos y contadores a la derecha;
   - etiquetas pequeñas;
   - el detalle se abre en un panel blanco a la derecha, con sus datos en filas de "etiqueta y valor", pestañas y una
     lista de pasos.

   Nota: las etiquetas de colores de la referencia (morado, rosado, naranja) chocan con la regla de que el color solo
   significa estado.
3. **Más sobre el aspecto: Synerque** (`referencias/barra-lateral-2.png`). Lo que se toma de ahí:
   - superficies oscuras suaves con esquinas redondeadas;
   - arriba de la barra, un selector con flechas: ahí iría el cambio de emergencia;
   - un punto sobre el ícono cuando hay algo nuevo;
   - al pasar el mouse por un ícono de la barra angosta, se abre al lado una lista con lo que hay dentro;
   - la barra puede estar abierta, con nombres, o cerrada, solo con íconos.

   Nota: igual que en la idea anterior, sus formas de colores por estado (azul, morado, rojo, amarillo) y sus avatares de
   colores no aplican aquí.
4. **Profundidad y orden de la barra.**
   - Que el portal se sienta con capas: el fondo, encima la hoja blanca y encima el folio abierto.
   - La barra no va tan encima de la hoja: queda al lado, sin taparla.
   - Arriba de la barra, el logo; en el medio, las secciones; abajo, el usuario y la configuración.

## Cómo se construye

**Se rehace el portal aparte** (decisión de Claude: el usuario dijo "banana" sin elegir el camino).

- Tiene su propio marco y sus propias rutas: `/portal/ejecutor`, `/portal/proveedor` y `/portal/financiador`. Se
  entra por `/portal`, eligiendo la cuenta.
- Los paneles viejos (`/coordinacion`, `/compras`, `/proveedor` y los demás) siguen en pie mientras el portal los
  alcanza: ahí vive el flujo por perfil de Camila, que el portal va siguiendo.
- Por qué no adaptar los paneles de hoy: están armados por capítulos, con unas 500 líneas de maquetación cada uno.
  Adaptarlos arrastraría la estructura de landing que justamente se quiere quitar.

Decisiones de Claude sobre lo que el usuario no definió:

- **La barra:**
  - es una píldora oscura (`noche`) al lado de la hoja, sin taparla;
  - de arriba abajo lleva: el logo, el selector de emergencia, las secciones, una línea, el usuario y la configuración;
  - el nombre de cada sección aparece al pasar el mouse;
  - Pendiente lleva su número en maíz.
- **Las capas:**
  - el fondo es `papel`;
  - encima va la hoja blanca, con una sombra suave;
  - encima va el folio, como panel a la derecha, con una sombra más fuerte y el fondo un poco oscurecido.
  - Lo oscuro de Synerque queda solo en la barra y en sus listas desplegables.
- **El folio:**
  - un encabezado con el folio y el botón de cerrar;
  - los datos en filas de etiqueta y valor;
  - el cruce de los tres documentos en tres columnas;
  - dos pestañas: "Cruce" e "Historia".
- **La configuración:**
  - los datos de la cuenta (y de la empresa, para el proveedor);
  - en la demo, cambiar de cuenta;
  - salir.
- **La junta:** en la demo, una pantalla con forma de celular y los mensajes que le llegaron. Cada mensaje abre la
  confirmación.

## Lo que toca fuera del portal

- **Datos de ejemplo:**
  - cada pago lleva su ejecutor y su financiador;
  - los ejecutores tienen cupo, no saldo;
  - los pagos frenados se reescriben según el cruce.
- **Páginas públicas:** "Compra X" pasa a decir quién ejecuta y quién financia, y se quita "lo que decidió la
  coordinación".
- **Portada (otra sesión):** cambian la puerta "compro o coordino" y las menciones a coordinación.

## Estado

Aprobado por el usuario ("banana") el 12 de diciembre de 2026.
