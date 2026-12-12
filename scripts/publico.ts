// Trae de Croma los contratos del terremoto y el censo, los guarda crudos en data/publico/crudo y arma
// la foto que sirven las rutas /api/publico (src/data/publico/foto.json).
//
//   pnpm publico                     trae todo de nuevo (necesita CROMA_API_KEY) y arma la foto
//   pnpm publico --solo-armar        arma la foto con lo crudo que ya está, sin gastar créditos
//   pnpm publico --hasta 2026-12-20  cambia el corte; --desde también se puede mover
//   pnpm publico --max-requests 80   tope de llamadas a Croma (por defecto 60; una corrida completa usa ~25)

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { parseArgs } from "node:util";

import { croma, usage, type Page } from "../src/lib/croma";
import { loadEnv } from "../src/lib/env";
import { armarFoto } from "../src/lib/publico/armar";
import { compactContract, compactMunicipality, type CromaCensus, type CromaContract, type CromaIpm } from "../src/lib/publico/crudo";
import type { RawContract, RawContracts, RawMunicipalities } from "../src/lib/publico/tipos";
import { SISMO } from "../src/lib/publico/zonas";

loadEnv();

const CONTRACTS = "data/publico/crudo/contratos.json";
const MUNICIPALITIES = "data/publico/crudo/municipios.json";
const FOTO = "src/data/publico/foto.json";

/** Búsquedas de texto completo en SECOP. Croma exige todas las palabras de cada búsqueda. */
const QUERIES = ["terremoto", "sismo", "urgencia manifiesta"];

const DAY = 86_400_000;
const today = new Date().toISOString().slice(0, 10);

const { values: options } = parseArgs({
  options: {
    desde: { type: "string", default: SISMO.fecha },
    hasta: { type: "string", default: today },
    "max-requests": { type: "string", default: "60" },
    "solo-armar": { type: "boolean", default: false },
  },
});

const budget = Number(options["max-requests"]);

class OutOfBudget extends Error {}

async function call<T>(path: string, body: Record<string, unknown>): Promise<T> {
  if (usage.requests >= budget) throw new OutOfBudget();
  return croma<T>(path, body);
}

const day = (date: Date) => date.toISOString().slice(0, 10);

/** Trae una búsqueda en una ventana de fechas; si pasa de 1.000 resultados, parte la ventana en dos. */
async function fetchWindow(query: string, from: Date, to: Date, into: Map<string, RawContract>): Promise<void> {
  const filters = { query, from_date: day(from), to_date: day(to), per_page: 100, sort: "recent" };
  const first = await call<Page<CromaContract>>("/co/secop/contracts-search/v1", { ...filters, page: 1 });

  if (!first.total_is_exact && to.getTime() - from.getTime() >= DAY) {
    const middle = new Date(Math.floor((from.getTime() + to.getTime()) / 2 / DAY) * DAY);
    await fetchWindow(query, new Date(middle.getTime() + DAY), to, into);
    await fetchWindow(query, from, middle, into);
    return;
  }
  if (!first.total_is_exact) console.warn(`  «${query}» el ${day(from)} pasa de 1.000 contratos: quedó incompleto`);

  const keep = (page: Page<CromaContract>) => {
    for (const contract of page.results) {
      const current = into.get(contract.id);
      if (current) {
        if (!current.hits.includes(query)) current.hits.push(query);
      } else {
        into.set(contract.id, compactContract(contract, query));
      }
    }
  };

  keep(first);
  for (let page = 2; page <= first.total_pages; page += 1) {
    keep(await call<Page<CromaContract>>("/co/secop/contracts-search/v1", { ...filters, page }));
  }
  console.log(`  «${query}» ${day(from)} a ${day(to)}: ${first.total} contratos`);
}

async function fetchAllPages<T>(path: string): Promise<T[]> {
  const rows: T[] = [];
  for (let page = 1; ; page += 1) {
    const result = await call<Page<T>>(path, { per_page: 500, page });
    rows.push(...result.results);
    if (page >= result.total_pages) return rows;
  }
}

function write(path: string, data: unknown) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(data)}\n`);
}

async function fetchEverything() {
  const obtained = today;

  console.log(`Contratos de SECOP firmados entre ${options.desde} y ${options.hasta}:`);
  const contracts = new Map<string, RawContract>();
  for (const query of QUERIES) await fetchWindow(query, new Date(options.desde), new Date(options.hasta), contracts);

  console.log("Censo 2018 y pobreza multidimensional de los 1.122 municipios…");
  const [census, ipm] = [await fetchAllPages<CromaCensus>("/co/dane/census-municipalities/v1"), await fetchAllPages<CromaIpm>("/co/dane/municipal-ipm/v1")];
  const poverty = new Map(ipm.map((row) => [row.territory_code, row]));

  const rawContracts: RawContracts = {
    source: "SECOP I y II vía Croma (búsqueda de texto completo)",
    obtained,
    queries: QUERIES.map((query) => ({ query, from: options.desde, to: options.hasta })),
    contracts: [...contracts.values()].sort((a, b) => (a.signDate ?? "").localeCompare(b.signDate ?? "") || a.id.localeCompare(b.id)),
  };
  const rawMunicipalities: RawMunicipalities = {
    source: "DANE, Censo Nacional de Población y Vivienda 2018 e IPM municipal 2018, vía Croma",
    obtained,
    municipalities: census.map((row) => compactMunicipality(row, poverty.get(row.territory_code))).sort((a, b) => a.code.localeCompare(b.code)),
  };

  // Se escribe solo cuando todo llegó: una corrida a medias no pisa lo crudo que ya servía.
  write(CONTRACTS, rawContracts);
  write(MUNICIPALITIES, rawMunicipalities);
  console.log(`\n${rawContracts.contracts.length} contratos y ${rawMunicipalities.municipalities.length} municipios guardados en data/publico/crudo`);
}

if (!options["solo-armar"]) {
  try {
    await fetchEverything();
  } catch (error) {
    if (error instanceof OutOfBudget) {
      console.error(`\nSe acabó el tope de ${budget} llamadas a Croma y no se guardó nada. Súbelo con --max-requests.`);
      process.exit(1);
    }
    throw error;
  }
  console.log(`Llamadas a Croma: ${usage.requests}${usage.creditsLeft !== null ? `, créditos restantes: ${usage.creditsLeft}` : ""}`);
}

const foto = armarFoto(
  JSON.parse(readFileSync(CONTRACTS, "utf8")) as RawContracts,
  JSON.parse(readFileSync(MUNICIPALITIES, "utf8")) as RawMunicipalities,
);
write(FOTO, foto);

const pesos = (value: number) => `$${Math.round(value / 1e6).toLocaleString("es-CO")} millones`;
console.log(`\nFoto armada en ${FOTO} (corte ${foto.corte}):`);
console.log(`  ${foto.resumen.contratos} contratos del terremoto por ${pesos(foto.resumen.valor)}`);
console.log(`  ${foto.resumen.directos.contratos} directos, ${foto.resumen.municipios} municipios, ${foto.resumen.proveedores} proveedores`);
console.log(`  aparte: ${foto.resumen.urgenciaSinMencion.contratos} por urgencia manifiesta sin mencionar el sismo`);
