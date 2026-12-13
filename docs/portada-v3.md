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
3. **Maqueta de papel: dónde falta ayuda.**
   - La versión con MapLibre se veía de baja calidad, y la oscura en Three.js repetía el mismo mapa con un panel al
     lado: se sentía como un cuadro negro por el que se pasa. Esta es una maqueta de papel cortado sobre la mesa
     (components/inicio/maqueta.tsx).
   - Cada hoja es una franja de altura del relieve real, más juntas abajo para que el Llano y la Amazonía también
     tengan forma. Los ríos y los límites de los departamentos van dibujados en las hojas. Hay luz y sombras reales.
   - La hoja clara sube sobre el recorrido, que la espera fijo, y se queda fija mientras dura el guion
     (components/inicio/guion.ts):
     1. el país plano visto desde arriba, con el título;
     2. las hojas suben una por una y la cámara se inclina;
     3. caen los alfileres, uno por emergencia: rojo si le falta algo, blanco si ya cerró, con su etiqueta;
     4. la cámara visita cada emergencia. La pieza de esa zona se levanta de la maqueta con hojas más finas y un
        alfiler por municipio, el resto del país se apaga hacia el color de la mesa, y a su derecha se abre la ficha:
        cuánto falta y una barra por municipio, con enlace al territorio y al mapa de la emergencia;
     5. al final vuelve el país con sus alfileres.
   - Abajo, una fila de botones (Colombia y las tres emergencias) lleva el scroll a cada parada. Tocar un alfiler
     también.
   - **Índice de las emergencias** (decidido el 12 dic): al llegar, el lado del texto se sentía como espacio muerto
     junto a la maqueta. Debajo del título va el índice de las tres emergencias.
     - Por qué este y no otro: se pensaron también una leyenda de papel (explica las hojas, pero no dice nada de las
       emergencias) y una frase grande con las cifras (no se puede tocar). El índice responde el título, se amarra
       a los alfileres y sirve para navegar.
     - Cada fila tiene un punto del color de su alfiler (rojo si le falta algo, blanco si ya cerró), el nombre, el
       lugar con sus municipios y, si está activa, "Falta el X %" con una barra simple de lo cubierto. Si está
       cerrada, dice "Cerrada" y no lleva barra.
     - El índice llega con la hoja, ya puesto: al aparecer solo cuando caían los alfileres, la llegada se seguía
       sintiendo vacía. Mientras su alfiler no ha caído, el punto de cada fila es un aro y su barra está vacía; al
       caer, el punto se rellena con su color y la barra crece hasta lo cubierto.
     - Al pasar el mouse, su alfiler crece y su etiqueta se marca; un clic lleva a su parada.
     - El índice se va con el título al salir hacia la primera emergencia y vuelve con él al final.
     - La fila de botones de abajo solo se ve durante las paradas, para no tener dos menús a la vez.
     - En celular no va: ahí las fichas ya van en lista.
     - No se agregan cifras nuevas: son los mismos datos de las fichas.
   - En celular o con movimiento reducido no hay hoja fija: la maqueta queda armada y las fichas van en lista.
   - Los datos los arma `pnpm maqueta` (scripts/maqueta.ts) en public/maqueta, para no depender de servicios de
     afuera en la demo:
     - contorno de geoBoundaries (CC0);
     - departamentos del IGAC (CC BY 4.0);
     - relieve de Terrain Tiles de Mapzen en AWS;
     - ríos de Natural Earth (dominio público).
   - Los créditos van visibles abajo a la izquierda.
4. **Cierre (¿Quién eres?).** `src/components/inicio/cierre.tsx`.
   - Con el movimiento del cierre de GeoAid (pedido el 12 dic): en escritorio la maqueta se va con el scroll normal y
     detrás llega, sobre el mismo color de mesa, la foto de una entrega de agua en una tarjeta al 60 %. No sube otra
     hoja encima: ese efecto ya lo tienen las secciones de arriba, y hacerlo sobre el mapa se veía forzado. Al llegar
     arriba la tarjeta se queda fija y crece hasta llenar la pantalla; solo se anima su escala (animar el recorte o el radio hacía saltar el
     scroll). "¿Quién eres?" entra palabra por palabra la primera vez que se ve, y el texto llega detrás. Cuando la
     foto ya pasa detrás del menú, el menú se vuelve claro.
   - Con la foto abierta entran, una tras otra, cuatro puertas en columnas al pie, cada una con sus líneas detrás, y
     el velo de abajo llega con ellas. Si se devuelve el scroll, se van rápido. Si alguien llega con el teclado a una
     puerta antes de tiempo, el scroll lo lleva a donde ya se ve. Las puertas: sigo la plata (la emergencia, sin
     cuenta), recibí una entrega (confirmar con el código), vendo (inscribir la empresa) y compro o coordino (entrar al
     panel). Pasar sobre una puerta sube una hoja papel en su columna y cambia la foto de fondo por la de ese trabajo;
     el crédito de la foto cambia con ella.
   - En celular o con movimiento reducido, la foto con el título y debajo una tarjeta por puerta, cada una con su foto.
   - El pie de página va pegado a la foto (`SiteFooter pegado`).

## Fuera de la portada por ahora

- **Sigue la plata (trazabilidad)**, `src/components/trazabilidad/sigue-la-plata.tsx` (desde el 13 de diciembre vive en `/trazabilidad`). La hizo Camila el 12 de diciembre y
  el usuario la sacó de la portada ese mismo día: sus cinco paradas (quién la puso, quién la compra, en qué, dónde
  llega y cómo va) van a una sección propia de trazabilidad. El componente queda en el repo, sin usar.

## Reglas

- **Textos:** concretos, sin adorno, sin frases literarias. Cada texto dice lo que hace falta saber.
- **Cada sección es distinta de las demás:** tiene su propia hoja y su propio movimiento ligado al scroll o a una
  acción.
- **Movimiento:** solo sobre contenido real, sin animaciones decorativas.
- **Pantalla:** primero escritorio a 1440 px; el celular después.
