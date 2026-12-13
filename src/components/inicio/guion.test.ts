import assert from "node:assert/strict";
import { test } from "node:test";

import { ALFILERES, CAPAS, INICIO_RECORRIDO, botones, caida, indice, momento, paradaEn, relleno } from "./guion";

const en = (alfileres: number) => momento(CAPAS + ALFILERES * alfileres, 3);

test("ningún alfiler ha caído antes de su tramo", () => {
  assert.equal(caida(en(0), 0), 0);
  assert.equal(caida(en(0), 2), 0);
});

test("los alfileres caen en orden", () => {
  assert.ok(caida(en(0.3), 0) > 0);
  assert.equal(caida(en(0.3), 2), 0);
});

test("al terminar el tramo todos cayeron", () => {
  for (const i of [0, 1, 2]) assert.equal(caida(en(1), i), 1);
});

test("el índice se ve desde que llega la sección", () => {
  assert.equal(indice(momento(0, 3)), 1);
  assert.equal(indice(momento(INICIO_RECORRIDO, 3)), 1);
});

test("en una parada el índice no se ve ni se toca", () => {
  assert.equal(indice(momento(paradaEn(0), 3)), 0);
});

test("el punto y la barra de cada fila se llenan cuando cae su alfiler", () => {
  for (const i of [0, 1, 2]) assert.equal(relleno(en(0), i), 0);
  assert.equal(relleno(en(0.3), 2), 0);
  for (const i of [0, 1, 2]) assert.equal(relleno(en(1), i), 1);
});

test("la fila de botones solo se ve en las paradas", () => {
  assert.equal(botones(momento(INICIO_RECORRIDO, 3)), 0);
  assert.equal(botones(momento(paradaEn(1), 3)), 1);
});
