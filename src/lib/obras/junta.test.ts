import assert from "node:assert/strict";
import { test } from "node:test";

import { HOY } from "@/lib/datos";
import { readDemo } from "@/lib/demo";

import { vistaObra } from "./calculo";
import { OBRAS } from "./datos";
import { aprobarActa, buscarParte, confirmarJunta } from "./flujo";
import { OBRAS_VACIO, type ObrasDemo } from "./tipos";

const obra = OBRAS[0];
const vista = (demo: ObrasDemo) => vistaObra(obra, demo, HOY);
const estado = (demo: ObrasDemo, hito: string) => vista(demo).hitos.find((item) => item.id === hito)?.estado;
const codigo = (hito: string) => obra.hitos.find((item) => item.id === hito)?.codigo ?? "";
const conJunta = (junta: NonNullable<ObrasDemo["juntas"]>[string]): ObrasDemo => ({ ...OBRAS_VACIO, juntas: { [`${obra.id}:cimentacion`]: junta } });

test("en los datos de ejemplo la cimentación espera a la junta y lo ya pagado tiene su junta", () => {
  assert.equal(estado(OBRAS_VACIO, "cimentacion"), "por-junta");
  assert.equal(estado(OBRAS_VACIO, "cerramiento"), "girado");
  assert.equal(estado(OBRAS_VACIO, "demolicion"), "girado");
  assert.equal(vista(OBRAS_VACIO).hitos.find((item) => item.id === "demolicion")?.junta?.estado, "confirmado");
});

test("con la junta confirmada, la parte queda lista para el acta", () => {
  assert.equal(estado(conJunta({ estado: "confirmado", fecha: HOY }), "cimentacion"), "por-acta");
});

test("si la junta dice que no coincide, sigue esperando y salta una alerta", () => {
  const demo = conJunta({ estado: "no-coincide", fecha: HOY, nota: "Desde la calle se ven diez zapatas" });
  assert.equal(estado(demo, "cimentacion"), "por-junta");
  const alerta = vista(demo).alertas.find((item) => item.id === "junta-cimentacion");
  assert.equal(alerta?.tone, "alerta");
  assert.match(alerta?.detalle ?? "", /diez zapatas/);
});

test("un estado guardado antes de las juntas no falla", () => {
  const viejo: ObrasDemo = { ...OBRAS_VACIO };
  delete viejo.juntas;
  assert.equal(estado(viejo, "cimentacion"), "por-junta");
});

test("el código encuentra la parte que espera a la junta, y la que la junta ya confirmó", () => {
  assert.match(codigo("cimentacion"), /^\d{6}$/);
  assert.equal(buscarParte(codigo("cimentacion"), OBRAS_VACIO)?.hito.estado, "por-junta");
  // Ya confirmada: se encuentra para decir que ya se confirmó, en vez de contar como un código que no existe
  const demolicion = buscarParte(codigo("demolicion"), OBRAS_VACIO);
  assert.equal(demolicion?.hito.id, "demolicion");
  assert.equal(demolicion?.hito.junta?.estado, "confirmado");
  // Una parte que nunca llegó a la junta no tiene código vigente
  assert.equal(buscarParte(codigo("estructura"), OBRAS_VACIO), undefined);
  assert.equal(buscarParte("000000", OBRAS_VACIO), undefined);
});

test("sin la junta no hay acta; la junta confirma una sola vez", () => {
  assert.equal(aprobarActa(obra, "cimentacion", "Interventoría de la obra"), null);
  assert.equal(confirmarJunta(obra, "cimentacion", "confirmado"), true);
  assert.equal(confirmarJunta(obra, "cimentacion", "confirmado"), false);
  assert.deepEqual(Object.keys(readDemo().obras.juntas ?? {}), [`${obra.id}:cimentacion`]);
  assert.equal(estado(readDemo().obras, "cimentacion"), "por-acta");
  assert.match(readDemo().log[0]?.what ?? "", /Cimentación/);
  assert.notEqual(aprobarActa(obra, "cimentacion", "Interventoría de la obra"), null);
});
