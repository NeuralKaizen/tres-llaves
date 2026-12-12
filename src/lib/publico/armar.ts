// Arma la foto de los datos públicos a partir de lo crudo. Es una función pura: los mismos datos crudos
// dan siempre la misma foto, así que se puede probar y volver a armar sin gastar créditos de Croma.

import { classify, isDirect, isUrgency, readableObject, resolver, titleCase } from "./clasificar";
import type {
  Contrato,
  Departamento,
  Foto,
  Funding,
  Municipio,
  Proveedor,
  RawContracts,
  RawMunicipalities,
  RawMunicipality,
  Resumen,
  Semana,
  Suma,
} from "./tipos";
import { DECRETOS, DEPARTAMENTOS_EN_ZONA, EPICENTRO, SISMO, enZona, masAfectado } from "./zonas";

export const DEFINICION =
  "Contratos publicados en SECOP I y II, firmados desde el 10 de agosto de 2026, cuyo objeto o justificación mencionan el terremoto o el sismo. " +
  "No cuenta los que solo hablan de la norma de construcción sismo resistente. Los contratos por urgencia manifiesta que no dicen para qué " +
  "emergencia se muestran aparte y no se suman. El municipio es el lugar de ejecución que reporta SECOP; si no lo reporta, el de la entidad. " +
  "SECOP no incluye todo: el Fondo Milagro contrata como patrimonio autónomo y casi no publica allí.";

const TOP_PROVIDERS = 15;

const empty = (): Suma => ({ contratos: 0, valor: 0 });
const add = (sum: Suma, value: number) => {
  sum.contratos += 1;
  sum.valor += value;
};
const emptyFunding = (): Funding => ({ nacional: 0, participaciones: 0, regalias: 0, propios: 0, credito: 0, otros: 0 });

/** Lunes de la semana de una fecha AAAA-MM-DD. */
function monday(day: string): string {
  const date = new Date(`${day}T12:00:00Z`);
  const weekday = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - weekday);
  return date.toISOString().slice(0, 10);
}

interface Tally {
  sum: Suma;
  directos: Suma;
  pagado: number;
  entidades: Set<string>;
  proveedores: Map<string, Proveedor & { lugares: Set<string> }>;
}

const tally = (): Tally => ({ sum: empty(), directos: empty(), pagado: 0, entidades: new Set(), proveedores: new Map() });

function count(target: Tally, contrato: Contrato) {
  add(target.sum, contrato.valor);
  if (contrato.directo) add(target.directos, contrato.valor);
  target.pagado += contrato.pagado ?? 0;
  target.entidades.add(contrato.entidad);
  const id = contrato.documentoProveedor || contrato.proveedor;
  const current = target.proveedores.get(id) ?? {
    nombre: contrato.proveedor,
    documento: contrato.documentoProveedor,
    contratos: 0,
    valor: 0,
    municipios: 0,
    lugares: new Set<string>(),
  };
  current.contratos += 1;
  current.valor += contrato.valor;
  if (contrato.municipio) current.lugares.add(contrato.municipio);
  current.municipios = current.lugares.size;
  target.proveedores.set(id, current);
}

const ranked = (target: Tally, limit: number): Proveedor[] =>
  [...target.proveedores.values()]
    .sort((a, b) => b.valor - a.valor)
    .slice(0, limit)
    .map((item) => ({ nombre: item.nombre, documento: item.documento, contratos: item.contratos, valor: item.valor, municipios: item.municipios }));

export function armarFoto(raw: RawContracts, census: RawMunicipalities, generado = new Date().toISOString()): Foto {
  const find = resolver(census.municipalities);
  const departmentNames = new Map(census.municipalities.map((item) => [item.departmentCode, item.department]));
  for (const zona of DEPARTAMENTOS_EN_ZONA) departmentNames.set(zona.codigo, zona.nombre);

  /* Los contratos que cuentan, ya resueltos a su municipio. */
  const contratos: Contrato[] = [];
  const origen = { ...emptyFunding(), contratos: 0 };
  for (const item of raw.contracts) {
    if (!item.signDate || item.signDate < SISMO.fecha) continue;
    const clase = classify(item);
    if (!clase) continue;
    const place = find.municipality(item);
    const departamentoCodigo = place?.departmentCode ?? find.department(item);
    const valor = Math.round(item.valueWithAdditions ?? item.value ?? 0);
    contratos.push({
      id: item.id,
      clase,
      municipio: place?.code ?? null,
      departamento: departamentoCodigo ? (departmentNames.get(departamentoCodigo) ?? null) : null,
      departamentoCodigo,
      entidad: item.entity ?? "Entidad sin nombre",
      proveedor: item.provider ?? "Proveedor sin nombre",
      documentoProveedor: item.providerDocument,
      objeto: readableObject(item.object),
      valor,
      pagado: item.platform === "secop_ii" ? (item.paid ?? null) : null,
      fecha: item.signDate,
      modalidad: item.modality ?? "Sin modalidad",
      directo: isDirect(item.modality),
      urgencia: isUrgency(item.justification) || /urgencia manifiesta/i.test(item.object ?? ""),
      plataforma: item.platform === "secop_ii" ? "SECOP II" : "SECOP I",
      url: item.url,
    });
    if (clase === "sismo" && item.funding) {
      origen.contratos += 1;
      for (const field of Object.keys(item.funding) as (keyof Funding)[]) origen[field] += item.funding[field];
    }
  }
  contratos.sort((a, b) => b.fecha.localeCompare(a.fecha) || b.valor - a.valor || a.id.localeCompare(b.id));

  const sismo = contratos.filter((item) => item.clase === "sismo");

  /* Totales. */
  const all = tally();
  const resumen: Resumen = {
    ...empty(),
    enZona: empty(),
    directos: empty(),
    urgenciaManifiesta: empty(),
    conPagoReportado: { ...empty(), pagado: 0 },
    entidades: 0,
    proveedores: 0,
    municipios: 0,
    sinMunicipio: empty(),
    urgenciaSinMencion: empty(),
    origen,
  };
  for (const item of sismo) {
    count(all, item);
    if (item.departamentoCodigo && enZona(item.departamentoCodigo)) add(resumen.enZona, item.valor);
    if (item.directo && item.urgencia) add(resumen.urgenciaManifiesta, item.valor);
    if (item.pagado !== null) {
      add(resumen.conPagoReportado, item.valor);
      resumen.conPagoReportado.pagado += item.pagado;
    }
    if (!item.municipio) add(resumen.sinMunicipio, item.valor);
  }
  for (const item of contratos) if (item.clase === "urgencia") add(resumen.urgenciaSinMencion, item.valor);
  Object.assign(resumen, all.sum);
  resumen.directos = all.directos;
  resumen.entidades = all.entidades.size;
  resumen.proveedores = all.proveedores.size;
  resumen.municipios = new Set(sismo.map((item) => item.municipio).filter(Boolean)).size;

  /* Por municipio: todos los de los departamentos en zona, y los de fuera que tengan contratos. */
  const byPlace = new Map<string, Tally>();
  for (const item of sismo) {
    if (!item.municipio) continue;
    const current = byPlace.get(item.municipio) ?? tally();
    count(current, item);
    byPlace.set(item.municipio, current);
  }
  const places: RawMunicipality[] = census.municipalities.filter((item) => enZona(item.departmentCode) || byPlace.has(item.code));
  const municipios: Municipio[] = places
    .map((place) => {
      const data = byPlace.get(place.code) ?? tally();
      return {
        codigo: place.code,
        nombre: titleCase(place.name),
        departamento: departmentNames.get(place.departmentCode) ?? place.department,
        departamentoCodigo: place.departmentCode,
        lat: place.lat,
        lng: place.lng,
        poblacion: place.population,
        hogares: place.households,
        viviendas: place.dwellings,
        viviendasSinAgua: place.noWater,
        ipm: place.ipm,
        ipmRural: place.ipmRural,
        enZona: enZona(place.departmentCode),
        masAfectado: masAfectado(place.departmentCode),
        epicentro: place.code === EPICENTRO,
        ...data.sum,
        valorPorHabitante: place.population > 0 ? Math.round(data.sum.valor / place.population) : 0,
        directos: data.directos,
        pagadoReportado: data.pagado,
        entidades: data.entidades.size,
        proveedorPrincipal: ranked(data, 1)[0] ?? null,
      };
    })
    .sort((a, b) => b.valor - a.valor || a.nombre.localeCompare(b.nombre, "es"));

  /* Por departamento. */
  const departmentCodes = new Set([
    ...DEPARTAMENTOS_EN_ZONA.map((zona) => zona.codigo),
    ...sismo.map((item) => item.departamentoCodigo).filter((code): code is string => Boolean(code)),
  ]);
  const departamentos: Departamento[] = [...departmentCodes]
    .map((codigo) => {
      const own = sismo.filter((item) => item.departamentoCodigo === codigo);
      const inCensus = census.municipalities.filter((item) => item.departmentCode === codigo);
      const directos = empty();
      for (const item of own) if (item.directo) add(directos, item.valor);
      return {
        codigo,
        nombre: departmentNames.get(codigo) ?? codigo,
        enZona: enZona(codigo),
        masAfectado: masAfectado(codigo),
        contratos: own.length,
        valor: own.reduce((total, item) => total + item.valor, 0),
        municipios: inCensus.length,
        municipiosConContratos: new Set(own.map((item) => item.municipio).filter(Boolean)).size,
        poblacion: inCensus.reduce((total, item) => total + item.population, 0),
        directos,
      };
    })
    .sort((a, b) => b.valor - a.valor || a.nombre.localeCompare(b.nombre, "es"));

  /* Por semana de firma. */
  const weeks = new Map<string, Suma>();
  for (const item of sismo) {
    const week = monday(item.fecha);
    const current = weeks.get(week) ?? empty();
    add(current, item.valor);
    weeks.set(week, current);
  }
  const semanas: Semana[] = [...weeks.entries()].map(([semana, sum]) => ({ semana, ...sum })).sort((a, b) => a.semana.localeCompare(b.semana));

  const corte = contratos.reduce((latest, item) => (item.fecha > latest ? item.fecha : latest), SISMO.fecha);

  return {
    version: 1,
    generado,
    corte,
    desde: SISMO.fecha,
    definicion: DEFINICION,
    fuentes: [
      {
        nombre: "SECOP I y II",
        detalle: `Colombia Compra Eficiente, consultado vía Croma el ${raw.obtained}. Búsquedas: ${[...new Set(raw.queries.map((query) => `«${query.query}»`))].join(", ")}.`,
        url: "https://www.colombiacompra.gov.co/secop",
      },
      {
        nombre: "Censo Nacional de Población y Vivienda 2018",
        detalle: `DANE, vía Croma (${census.obtained}). Población, hogares y viviendas de cada municipio.`,
        url: "https://www.dane.gov.co/index.php/estadisticas-por-tema/demografia-y-poblacion/censo-nacional-de-poblacion-y-vivenda-2018",
      },
      {
        nombre: "Pobreza multidimensional municipal 2018",
        detalle: `DANE, vía Croma (${census.obtained}).`,
        url: "https://www.dane.gov.co/files/investigaciones/condiciones_vida/pobreza/2018/informacion-censal/anexo-censal-pobreza-municipal-2018.xlsx",
      },
      ...DECRETOS.map((decreto) => ({ nombre: `Decreto ${decreto.numero}`, detalle: decreto.que, url: decreto.url })),
    ],
    resumen,
    departamentos,
    municipios,
    proveedores: ranked(all, TOP_PROVIDERS),
    semanas,
    contratos,
  };
}
