# Declaración de Inteligencia Artificial (IA) - Proyecto Tres Llaves

## 1. Propósito y Alcance
El prototipo "Tres Llaves" integra componentes de automatización y análisis de datos (con potencial de IA) para fortalecer el control previo del gasto de emergencia, en el marco del GovTech Hackathon 2026. Su objetivo no es reemplazar el juicio humano, sino asistir en la verificación de tres condiciones críticas ("las tres llaves") antes de autorizar cualquier pago:
1. **Cupo**: Verificación dinámica de la disponibilidad presupuestal por rubro.
2. **Datos**: Validación automatizada de proveedores (existencia legal, RUT, beneficiarios finales) y detección de anomalías en facturas electrónicas (precios fuera de la mediana, facturas repetidas o patrones atípicos).
3. **Recibido**: Confirmación criptográfica o por código de la entrega real por parte del beneficiario.

## 2. Fuentes de Datos y Procesamiento
- **Entorno de Demostración**: Actualmente utiliza datos simulados y consultas mock a entidades como la DIAN y el RUES, cumpliendo con las reglas del reto del hackathon.
- **Entorno de Producción (Propuesto)**: Está diseñado para ingerir datos históricos reales de contratación (ej. SECOP) en bases de datos analíticas (ClickHouse) para establecer líneas base de precios de referencia y perfiles de proveedores.
- **Privacidad**: El módulo de confirmación de recibidos está diseñado bajo el principio de minimización de datos, operando sin exponer información personal sensible.

## 3. Limitaciones y Gestión de Riesgos
- **No es un sistema autónomo**: La IA y las reglas de negocio actúan como filtros de alerta temprana. Si alguna regla frena una "llave", el pago se detiene y **siempre lo decide una persona**.
- **Dependencia de la calidad de los datos**: La efectividad de la detección de sobrecostos o proveedores atípicos depende directamente de la integridad y actualización de los datos históricos de referencia.
- **Sesgos**: Las reglas de negocio (ej. topes menores por inscripción tardía) están codificadas de forma determinista para evitar sesgos opacos de modelos de caja negra, garantizando que la lógica sea auditable.

## 4. Supervisión Humana y Trazabilidad
- **Control Humano**: Ninguna asignación o giro de fondos se ejecuta sin la validación de las tres llaves o la intervención explícita de un funcionario autorizado en caso de excepción.
- **Bitácora Inmutable**: Todo cambio de topes, asignaciones, alertas generadas por el sistema y decisiones humanas quedan registrados en una bitácora centralizada para auditoría posterior.

## 5. Compromiso Ético y Licencia
Este proyecto se distribuye bajo la **Licencia MIT**, promoviendo la transparencia, la colaboración cívica y el uso responsable de la tecnología en el sector público. El equipo se compromete a revisar y ajustar periódicamente los umbrales de alerta para garantizar equidad y eficacia en la protección de los recursos de la emergencia.

---
*Última actualización: Diciembre 2026 | Equipo Tres Llaves (GovTech Hackathon 2026)*
