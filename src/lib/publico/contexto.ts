// Cifras de contexto para la página pública, cada una con su fuente y su fecha. No salen de SECOP:
// son de la UNGRD, del Gobierno y de Transparencia por Colombia, citadas por la prensa.
// Si una cifra cambia, se actualiza aquí con la nueva fuente; no se mezcla con los datos de SECOP.

export interface Cifra {
  id: string;
  /** Cómo se dice en una línea. */
  texto: string;
  valor: number;
  unidad: "personas" | "viviendas" | "pesos" | "contratos" | "municipios" | "departamentos";
  fecha: string;
  fuente: string;
  url: string;
}

export const CONTEXTO: Cifra[] = [
  {
    id: "fallecidos",
    texto: "personas murieron",
    valor: 358,
    unidad: "personas",
    fecha: "2026-12-11",
    fuente: "Balance a cuatro meses del terremoto, citado por Semana",
    url: "https://www.semana.com/nacion/articulo/se-cumplen-4-meses-del-terremoto-que-sacudio-a-colombia-que-ha-pasado-desde-entonces/202636/",
  },
  {
    id: "desaparecidos",
    texto: "personas siguen desaparecidas",
    valor: 98,
    unidad: "personas",
    fecha: "2026-12-11",
    fuente: "Balance a cuatro meses del terremoto, citado por Semana",
    url: "https://www.semana.com/nacion/articulo/se-cumplen-4-meses-del-terremoto-que-sacudio-a-colombia-que-ha-pasado-desde-entonces/202636/",
  },
  {
    id: "viviendas",
    texto: "viviendas afectadas",
    valor: 255_000,
    unidad: "viviendas",
    fecha: "2026-12-11",
    fuente: "Balance a cuatro meses del terremoto, citado por Semana (más de 255.000)",
    url: "https://www.semana.com/nacion/articulo/se-cumplen-4-meses-del-terremoto-que-sacudio-a-colombia-que-ha-pasado-desde-entonces/202636/",
  },
  {
    id: "plan",
    texto: "cuesta el Plan de Acción Específico para la recuperación, de 2026 a 2030",
    valor: 58_290_000_000_000,
    unidad: "pesos",
    fecha: "2026-12-11",
    fuente: "Plan de Acción Específico del Gobierno, citado por Semana",
    url: "https://www.semana.com/nacion/articulo/se-cumplen-4-meses-del-terremoto-que-sacudio-a-colombia-que-ha-pasado-desde-entonces/202636/",
  },
  {
    id: "plan-primera-etapa",
    texto: "corresponden a la primera etapa del plan, en 2026 y 2027",
    valor: 14_990_000_000_000,
    unidad: "pesos",
    fecha: "2026-12-11",
    fuente: "Plan de Acción Específico del Gobierno, citado por Semana",
    url: "https://www.semana.com/nacion/articulo/se-cumplen-4-meses-del-terremoto-que-sacudio-a-colombia-que-ha-pasado-desde-entonces/202636/",
  },
  {
    id: "contratos-tpc",
    texto: "contratos de la emergencia y la reconstrucción identificó Transparencia por Colombia",
    valor: 1_871,
    unidad: "contratos",
    fecha: "2026-12-07",
    fuente: "Transparencia por Colombia, cuarto informe de seguimiento, citado por Portafolio",
    url: "https://www.portafolio.co/economia/gobierno/fondo-milagro-bajo-la-lupa-advierten-vacios-de-informacion-y-control-sobre-los-recursos-de-la-reconstruccion-508059",
  },
  {
    id: "valor-tpc",
    texto: "suman esos contratos",
    valor: 401_207_000_000,
    unidad: "pesos",
    fecha: "2026-12-07",
    fuente: "Transparencia por Colombia, cuarto informe de seguimiento, citado por Portafolio",
    url: "https://www.portafolio.co/economia/gobierno/fondo-milagro-bajo-la-lupa-advierten-vacios-de-informacion-y-control-sobre-los-recursos-de-la-reconstruccion-508059",
  },
  {
    id: "fondo-milagro-secop",
    texto: "procesos contractuales tenía el Fondo Milagro en SECOP al 7 de diciembre",
    valor: 7,
    unidad: "contratos",
    fecha: "2026-12-07",
    fuente: "Transparencia por Colombia, citado por Portafolio",
    url: "https://www.portafolio.co/economia/gobierno/fondo-milagro-bajo-la-lupa-advierten-vacios-de-informacion-y-control-sobre-los-recursos-de-la-reconstruccion-508059",
  },
  {
    id: "departamentos",
    texto: "departamentos están en la declaratoria de emergencia económica",
    valor: 16,
    unidad: "departamentos",
    fecha: "2026-08-31",
    fuente: "Decretos 1261 y 1348 de 2026",
    url: "https://dapre.presidencia.gov.co/normativa/normativa/DECRETO%20No.%201348%20DEL%2031%20DE%20AGOSTO%20DE%202026%201.pdf",
  },
];

export const cifra = (id: string) => CONTEXTO.find((item) => item.id === id);
