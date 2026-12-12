// Revisa que la foto de datos públicos cuadre antes de subirla: pnpm publico:revisar
// Falla (código 1) si algo no cuadra, para correrlo después de `pnpm publico`.

import { readFileSync } from "node:fs";

import type { Foto } from "../src/lib/publico/tipos";
import { DEPARTAMENTOS_EN_ZONA, EPICENTRO } from "../src/lib/publico/zonas";

const foto = JSON.parse(readFileSync("src/data/publico/foto.json", "utf8")) as Foto;
const problems: string[] = [];
const check = (ok: boolean, message: string) => {
  if (!ok) problems.push(message);
};

const sismo = foto.contratos.filter((item) => item.clase === "sismo");
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

check(foto.version === 1, "La versión de la foto no es 1");
check(new Set(foto.contratos.map((item) => item.id)).size === foto.contratos.length, "Hay contratos repetidos");
check(foto.resumen.contratos === sismo.length, "El total de contratos no coincide con la lista");
check(foto.resumen.valor === sum(sismo.map((item) => item.valor)), "El valor total no coincide con la suma de los contratos");
check(
  sum(foto.municipios.map((item) => item.valor)) + foto.resumen.sinMunicipio.valor === foto.resumen.valor,
  "Lo de los municipios más lo que no tiene municipio no da el total",
);
check(sum(foto.semanas.map((item) => item.valor)) === foto.resumen.valor, "Las semanas no suman el total");
check(foto.resumen.directos.valor <= foto.resumen.valor, "Los directos pasan el total");
check(foto.resumen.conPagoReportado.pagado <= foto.resumen.conPagoReportado.valor * 1.5, "Lo pagado se ve muy por encima de lo contratado");
check(foto.municipios.every((item) => item.lat !== 0 && item.lng !== 0), "Hay municipios sin coordenadas");
check(foto.municipios.every((item) => item.lat > -5 && item.lat < 14 && item.lng > -82 && item.lng < -66), "Hay coordenadas fuera de Colombia");
check(foto.municipios.some((item) => item.codigo === EPICENTRO && item.epicentro), "No está el epicentro");
check(
  DEPARTAMENTOS_EN_ZONA.every((zona) => foto.municipios.some((item) => item.departamentoCodigo === zona.codigo)),
  "Falta algún departamento de la zona en los municipios",
);
check(sismo.every((item) => item.fecha >= foto.desde && item.fecha <= foto.corte), "Hay contratos fuera del rango de fechas");
check(sismo.every((item) => item.valor >= 0), "Hay contratos con valor negativo");

if (problems.length > 0) {
  console.error(`La foto no cuadra (${problems.length}):`);
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exit(1);
}
console.log(
  `La foto cuadra: ${foto.resumen.contratos} contratos, ${foto.municipios.length} municipios, corte ${foto.corte}, generada ${foto.generado.slice(0, 10)}.`,
);
