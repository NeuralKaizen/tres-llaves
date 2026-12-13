# Portada v3

Acordado con el usuario el 12 de diciembre de 2026.

## Por qué

Al entrar no se entiende qué es Tres Llaves ni para qué sirve. La portada tiene que decirlo en segundos, con el mismo
recorrido de GeoAid. El código es nuevo: no se copian archivos de GeoAid.

## Qué queda por fuera en esta iteración

- **La donación ciudadana (Aportar).** El reto trata del gasto de los actores. Los compromisos privados grandes ya
  entran por "Registrar un aporte" en la caja de coordinación.
- **Las convocatorias.** No se les da más peso: el reto pide complementar a SECOP, no reemplazarlo.
- **Los actores como "formas de participar" iguales.** Son roles de un mismo pago.

## Las cuatro secciones

Cada sección se construye y se muestra al usuario antes de pasar a la siguiente.

1. **Carrusel de emergencias.**
   - Una foto a pantalla completa por emergencia: el terremoto, La Mojana y el Atrato. Cada foto nueva entra como
     cortina.
   - A la izquierda, fija, la frase que dice qué es la plataforma.
   - A la derecha, una tarjeta de vidrio con datos en vivo, distinta en cada emergencia:
     - el terremoto: la plata y los pagos frenados;
     - La Mojana: lo que más falta;
     - el Atrato: su calificación.
   - Cuando sube la hoja siguiente, la tarjeta se encoge y la foto se acerca y se oscurece.
2. **Recorrido de lado: el viaje de un peso.**
   - Arranca con una frase sobre negro de por qué existe Tres Llaves. Un borde de grano sube rápido y descubre el
     recorrido. Sin cifras aquí: el scroll se volvía largo y la transición exagerada.
   - La hoja se queda fija y, al bajar, avanza de lado.
   - Va de la necesidad a Cupo, Datos y Recibido, y termina en "se gira". Cada actor aparece con su llave.
   - Las cifras del reto (84 % directos, +$1 billón fuera de registros, sin identificador común) van más adelante,
     en otra sección.
   - El recibo avanza con el recorrido y gira sus llaves.
3. **Mapa 3D del terremoto en el Chocó.**
   - MapLibre con relieve y foto satelital reales, no Three.js.
   - Cada municipio lleva una columna con lo que le falta. La cámara vuela de un municipio a otro con el scroll.
   - Al hacer clic en un municipio se abre su resumen: qué pidió, qué se pagó, qué está frenado y el enlace.
4. **Sigue la plata (trazabilidad).** Agregada el 12 de diciembre de 2026, a pedido del usuario. La primera versión
   (columnas y una tabla de folios) se descartó: era quieta y no se parecía al resto de la portada.
   - Hoja fija verde oscura que sube sobre el mapa. Toda la caja del terremoto en cuadros de unos $10 M, cada uno
     atado a un pago real o al saldo de quien ejecuta la plata. Se pintan en un `<canvas>`.
   - Al bajar, los cuadros viajan y se reordenan en cinco paradas: quién puso la plata (un bloque, con el tono de
     cada actor), quién la compra (lleno lo asignado, vacío el saldo), en qué rubro, en qué municipio y cómo va
     (girado, por girar, frenado; lo frenado late). El panel de la izquierda dice qué se ve, con sus cifras, y los
     botones de abajo saltan a una parada.
   - Pasar sobre un cuadro ilumina los demás cuadros de su pago y muestra la ficha: folio, qué es, proveedor, monto,
     su rastro (asignado, facturado, recibido, girado, con fechas) y por qué se frenó. Tocarlo abre el pago.
   - En celular o con movimiento reducido la hoja no se fija: las paradas se eligen con los botones.
   - Diseño (segunda vuelta, pedida por el usuario): fondo verde hondo con luz suave, un tinte del verde de la marca
     por actor, la caja con cada actor nombrado a la altura de su franja, columnas con su cifra encima y su nombre y
     porcentaje de la caja debajo, líneas de referencia punteadas con su cifra al margen, índice numerado 01–05 con
     una línea que se llena con el scroll, y la clave «cada cuadro, unos $10 M» en el panel.
   - El tono de un cuadro es el del actor que ejecuta esa plata; cada actor compra con lo suyo (más lo que otros le
     confiaron), así que no se reparte nada entre aportantes.
5. **Cierre (¿Quién eres?).** `src/components/inicio/cierre.tsx`.
   - En escritorio la hoja se queda fija: una foto de una entrega de agua se abre desde una ventana redondeada hasta
     llenar la pantalla, con "¿Quién eres?" encima. Cuando la foto ya pasa detrás del menú, el menú se vuelve claro.
   - Luego entran, una por una, cuatro puertas en columnas al pie de la foto: sigo la plata (la emergencia, sin
     cuenta), recibí una entrega (confirmar con el código), vendo (inscribir la empresa) y compro o coordino (entrar al
     panel). Pasar sobre una puerta sube una hoja papel en su columna y cambia la foto de fondo por la de ese trabajo;
     el crédito de la foto cambia con ella.
   - En celular o con movimiento reducido, la foto con el título y debajo una tarjeta por puerta, cada una con su foto.
   - El pie de página va pegado a la foto (`SiteFooter pegado`).

## Reglas

- **Textos:** concretos, sin adorno, sin frases literarias. Cada texto dice lo que hace falta saber.
- **Cada sección es distinta de las demás:** tiene su propia hoja y su propio movimiento ligado al scroll o a una
  acción.
- **Movimiento:** solo sobre contenido real, sin animaciones decorativas.
- **Pantalla:** primero escritorio a 1440 px; el celular después.
