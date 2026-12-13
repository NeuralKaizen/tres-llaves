"use client";

import { ArrowRight, LoaderCircle } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { Cifra } from "@/components/base/cifra";
import { PageIntro } from "@/components/base/seccion";
import { RUBRO_ICONS } from "@/components/rubro-icon";
import { EMERGENCIAS, HOY } from "@/lib/datos";
import { addProvider, readDemo, signIn } from "@/lib/demo";
import { capFor, dateLong, money, RUBRO_IDS, rubroName, type Provider } from "@/lib/llaves";
import { consultarProveedor, fuente, type Avance } from "@/lib/motor/consulta";
import { datosDesdeRues, FUENTES } from "@/lib/motor/perfil";
import { easeSalida } from "@/lib/motion";
import {
  BORRADOR_VACIO,
  desastreDe,
  digitsOf,
  EJEMPLOS_INSCRIPCION,
  esInventada,
  faltantes,
  formatNit,
  inscribir,
  inscribirReal,
  reglaEnPalabras,
  sameNit,
  tramoDe,
  type Borrador,
  type Resultado,
} from "@/lib/proveedor/inscripcion";
import { button, chip, field, fieldLabel, pill, rows } from "@/lib/ui";
import { providerRoom, providersOf, vistaOf } from "@/lib/vista";

import { Campo } from "./campos";
import { Encabezado, Franja } from "./capitulo";
import { plural, useProveedor } from "./comun";
import { Expediente, PASO } from "./expediente";
import { ReglaDelTiempo } from "./regla-tiempo";

/** Mi empresa: la inscripción como un expediente que se sella, o la ficha de la empresa ya inscrita. */
export function ProveedorEmpresa() {
  const { provider } = useProveedor();
  const [recien, setRecien] = useState(false);
  return provider ? <Ficha provider={provider} recien={recien} /> : <Inscripcion onSaved={() => setRecien(true)} />;
}

/* ---------- La inscripción ---------- */

/**
 * El formulario de inscripción. Lo usa la empresa que se inscribe sola y, con `entidad`, quien compra o coordina
 * para inscribir a un proveedor: pasa por las mismas revisiones y queda en la bitácora quién lo inscribió.
 */
export function Inscripcion({ onSaved, entidad }: { onSaved: (provider: Provider) => void; entidad?: string }) {
  const { emergencia, demo, view, nit: sesionNit } = useProveedor();
  const router = useRouter();
  const vuelta = useSearchParams().get("siguiente");
  // Desde una convocatoria se vuelve a ella; desde el portal, al portal del proveedor.
  const alPortal = vuelta?.startsWith("/portal/proveedor") ? vuelta : null;
  const siguiente = alPortal ? null : vuelta;
  const reduce = useReducedMotion();
  // Si la empresa se registró en /entrar con su NIT, el expediente arranca con ese NIT (y, si es una empresa de
  // ejemplo, con todos sus datos). Quien inscribe a otra empresa arranca en blanco.
  const [borrador, setBorrador] = useState<Borrador>(() => {
    if (entidad || !sesionNit) return BORRADOR_VACIO;
    return EJEMPLOS_INSCRIPCION.find((ejemplo) => sameNit(ejemplo.borrador.nit, sesionNit))?.borrador ?? { ...BORRADOR_VACIO, nit: sesionNit };
  });
  const [intento, setIntento] = useState(false);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [ronda, setRonda] = useState(0);
  // La consulta en vivo: cómo va cada fuente mientras corre, y si Croma no está disponible aquí.
  const [avance, setAvance] = useState<Avance | null>(null);
  const [sinCroma, setSinCroma] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const turno = useRef(0);
  // Lo que trae el RUES apenas llega el NIT del registro, para no pedir a mano lo que ya es público.
  const nitRegistro = !entidad && sesionNit && !esInventada(sesionNit) && !providersOf(demo).some((item) => sameNit(item.nit, sesionNit)) ? sesionNit : null;
  const [delRues, setDelRues] = useState<{ estado: "consultando" | "listo" | "sin_datos"; texto: string } | null>(() =>
    nitRegistro ? { estado: "consultando", texto: "Buscando tu empresa en el RUES con el NIT que registraste…" } : null,
  );
  useEffect(() => {
    if (!nitRegistro) return;
    let vigente = true;
    fuente("rues", digitsOf(nitRegistro).slice(0, 9)).then((respuesta) => {
      if (!vigente) return;
      const rues = datosDesdeRues(respuesta);
      if (!rues) {
        setDelRues({
          estado: "sin_datos",
          texto: respuesta.estado === "ok" ? "El RUES no tiene una empresa con ese NIT. Escribe sus datos a mano." : "No pudimos consultar el RUES ahora. Escribe los datos a mano: se revisan igual al final.",
        });
        return;
      }
      // Solo llena lo que sigue vacío y si el NIT no cambió mientras tanto: lo escrito a mano manda.
      setBorrador((current) =>
        sameNit(current.nit, nitRegistro)
          ? {
              ...current,
              name: current.name || rues.name,
              founded: current.founded || rues.founded,
              sells: current.sells || rues.actividad,
              rubros: current.rubros.length ? current.rubros : rues.rubros,
            }
          : current,
      );
      const llenado = [rues.name && "la razón social", rues.founded && "la fecha de constitución", rues.actividad && "lo que vendes", rues.rubros.length && "los rubros"].filter(Boolean) as string[];
      const lista = llenado.length > 1 ? `${llenado.slice(0, -1).join(", ")} y ${llenado.at(-1)}` : (llenado[0] ?? "");
      setDelRues({
        estado: "listo",
        texto: `Llenamos ${lista} con lo que dice el RUES${rues.ciius.length ? ` (CIIU ${rues.ciius.join(", ")})` : ""}. Revisa que lo que vendes esté en tus palabras${rues.rubros.length ? "" : " y elige tus rubros"}.`,
      });
    });
    return () => {
      vigente = false;
    };
  }, [nitRegistro]);

  // Las empresas inventadas de la demo se revisan con datos simulados; cualquier otro NIT, en las fuentes oficiales.
  const vivo = !sinCroma && !esInventada(borrador.nit);
  const errores = faltantes(borrador, vivo);
  const repetido = providersOf(demo).find((item) => sameNit(item.nit, borrador.nit));
  if (repetido && !errores.nit) errores.nit = `Ese NIT ya está inscrito: es de ${repetido.name}`;
  const listo = Object.keys(errores).length === 0;
  const ver = (key: keyof Borrador) => (intento ? errores[key] : undefined);

  const soltar = () => {
    turno.current += 1;
    setAvance(null);
    setResultado(null);
  };
  const cambiar = (patch: Partial<Borrador>) => {
    setBorrador((current) => ({ ...current, ...patch }));
    soltar();
  };
  const simular = () => {
    setResultado(inscribir(borrador, emergencia, providersOf(demo)));
    setRonda((n) => n + 1);
  };
  const revisar = async () => {
    setIntento(true);
    if (!listo || avance) return;
    if (!vivo) return simular();
    const mio = ++turno.current;
    setResultado(null);
    setAviso(null);
    setAvance({});
    const consulta = await consultarProveedor(digitsOf(borrador.nit).slice(0, 9), (next) => {
      if (turno.current === mio) setAvance(next);
    });
    if (turno.current !== mio) return;
    setAvance(null);
    if (!consulta.disponible) {
      // Sin llave de Croma en este servidor: se revisa con datos simulados, y se dice.
      setSinCroma(true);
      if (Object.keys(faltantes(borrador)).length) {
        setAviso("Las fuentes oficiales no están disponibles aquí. Escribe la razón social y la fecha de constitución para revisar con datos simulados.");
        return;
      }
      setAviso("Las fuentes oficiales no están disponibles aquí: esta revisión usa datos simulados.");
      return simular();
    }
    const real = inscribirReal(borrador, emergencia, consulta.respuestas, consulta.repUsado, providersOf(demo));
    // La razón social y la fecha del RUES mandan sobre las escritas a mano.
    setBorrador((current) => ({ ...current, name: real.provider.name, founded: real.provider.founded }));
    setResultado(real);
    setRonda((n) => n + 1);
  };
  const guardar = () => {
    if (!resultado) return;
    if (entidad) {
      addProvider(resultado.provider, emergencia.id, entidad);
      turno.current += 1;
      setBorrador(BORRADOR_VACIO);
      setResultado(null);
      setIntento(false);
      setAviso(null);
      onSaved(resultado.provider);
      return;
    }
    addProvider(resultado.provider, emergencia.id);
    // Conserva a la persona que entró al portal, si la hay.
    signIn({ ...readDemo().session, account: "empresa-nueva", nit: resultado.provider.nit });
    if (alPortal) router.push(alPortal);
    else if (siguiente?.startsWith("/proveedor")) router.push(siguiente);
    else {
      onSaved(resultado.provider);
      window.scrollTo({ top: 0 });
    }
  };

  const fin = resultado ? resultado.provider.checks.length * PASO + 0.6 : 0;
  const tramoHoy = tramoDe({ founded: "2000-01-01", registered: HOY }, emergencia.start);

  return (
    <div>
      {entidad ? null : (
      <PageIntro
        title="Inscribe tu empresa"
        lead={
          siguiente
            ? "Para postularte necesitas estar inscrita. Llena tu expediente: cuando pase las revisiones, vuelves a la convocatoria."
            : "Llena tu expediente. La plataforma consulta en vivo el RUES, SECOP, la Procuraduría, la Contaduría y la Contraloría, y compara lo que vendes con tu actividad registrada. Cada revisión deja su sello."
        }
      />
      )}

      <Franja tono="blanco" id={entidad ? "inscribir" : "expediente"} ultima={Boolean(entidad)}>
        {entidad ? (
          <Encabezado
            id="inscribir"
            title="Inscribe un proveedor"
            lead="Si una empresa todavía no está en el registro, la puedes inscribir tú. Pasa por las mismas revisiones que si se inscribiera sola: RUES, SECOP, Procuraduría, Contaduría y Contraloría, en vivo. En la bitácora queda quién la inscribió."
          />
        ) : null}
        <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)] lg:gap-20">
          <div>
            <div className="mb-8 flex flex-wrap items-center gap-3">
              <span className="text-[14px] text-niebla">Para la demo, prueba con</span>
              {EJEMPLOS_INSCRIPCION.map((ejemplo) => (
                <button
                  key={ejemplo.id}
                  type="button"
                  onClick={() => {
                    setBorrador(ejemplo.borrador);
                    soltar();
                    setAviso(null);
                    setIntento(false);
                  }}
                  className={pill(borrador.nit === ejemplo.borrador.nit)}
                  title={ejemplo.hint}
                >
                  {ejemplo.label}
                </button>
              ))}
            </div>

            {delRues ? (
              <p
                role="status"
                className={`mb-8 flex items-start gap-2.5 rounded-[18px] px-5 py-4 text-[14.5px] leading-snug ${delRues.estado === "listo" ? "bg-bosque-50 text-bosque-900" : "bg-piedra text-tinta"}`}
              >
                {delRues.estado === "consultando" ? <LoaderCircle className="mt-0.5 size-4 shrink-0 animate-spin" aria-hidden /> : null}
                {delRues.texto}
              </p>
            ) : null}

            <form
              className="grid gap-x-6 gap-y-7 sm:grid-cols-2"
              onSubmit={(event) => {
                event.preventDefault();
                revisar();
              }}
              noValidate
            >
              <Campo id="nit" label="NIT" hint="Con el dígito de verificación" error={ver("nit")}>
                <input
                  id="nit"
                  inputMode="numeric"
                  autoComplete="off"
                  className={`${field} num`}
                  placeholder="900.123.456-7"
                  value={borrador.nit}
                  aria-invalid={Boolean(ver("nit"))}
                  onChange={(event) => cambiar({ nit: event.target.value })}
                  onBlur={() => setBorrador((current) => ({ ...current, nit: formatNit(current.nit) }))}
                />
              </Campo>
              <Campo id="founded" label="Fecha de constitución" hint={vivo ? "Si la dejas vacía, la trae el RUES" : "Como aparece en la cámara de comercio"} error={ver("founded")}>
                <input
                  id="founded"
                  type="date"
                  max={HOY}
                  className={`${field} num`}
                  value={borrador.founded}
                  aria-invalid={Boolean(ver("founded"))}
                  onChange={(event) => cambiar({ founded: event.target.value })}
                />
              </Campo>
              <div className="sm:col-span-2">
                <Campo id="name" label="Razón social" hint={vivo ? "Si la dejas vacía, la trae el RUES" : undefined} error={ver("name")}>
                  <input
                    id="name"
                    autoComplete="organization"
                    className={field}
                    placeholder="Mi Empresa S.A.S."
                    value={borrador.name}
                    aria-invalid={Boolean(ver("name"))}
                    onChange={(event) => cambiar({ name: event.target.value })}
                  />
                </Campo>
              </div>
              <div className="sm:col-span-2">
                <Campo
                  id="sells"
                  label={entidad ? "Qué vende" : "Qué vendes"}
                  hint={
                    entidad
                      ? vivo
                        ? "En pocas palabras. Se compara con la actividad que registró en la cámara de comercio."
                        : "En pocas palabras. Jev lo compara con la actividad de su RUT."
                      : vivo
                        ? "En tus palabras. Se compara con la actividad que registraste en la cámara de comercio."
                        : "En tus palabras. Jev lo compara con la actividad de tu RUT."
                  }
                  error={ver("sells")}
                >
                  <input
                    id="sells"
                    className={field}
                    placeholder="Carpas familiares y colchonetas"
                    value={borrador.sells}
                    aria-invalid={Boolean(ver("sells"))}
                    onChange={(event) => cambiar({ sells: event.target.value })}
                  />
                </Campo>
              </div>
              <fieldset className="sm:col-span-2">
                <legend className={fieldLabel}>{entidad ? "Rubros en los que vende" : "Rubros en los que vendes"}</legend>
                <div className="flex flex-wrap gap-2.5">
                  {RUBRO_IDS.map((rubro) => {
                    const Icon = RUBRO_ICONS[rubro];
                    const on = borrador.rubros.includes(rubro);
                    return (
                      <button
                        key={rubro}
                        type="button"
                        aria-pressed={on}
                        className={pill(on)}
                        onClick={() => cambiar({ rubros: on ? borrador.rubros.filter((item) => item !== rubro) : [...borrador.rubros, rubro] })}
                      >
                        <Icon className="size-4" aria-hidden />
                        {rubroName(rubro)}
                      </button>
                    );
                  })}
                </div>
                {ver("rubros") ? <p className="mt-2 text-[13.5px] text-alerta">{ver("rubros")}</p> : null}
              </fieldset>

              <div className="flex flex-wrap items-center justify-between gap-5 border-t border-linea pt-7 sm:col-span-2">
                <p className="max-w-[24rem] text-[14px] leading-snug text-niebla">
                  {aviso
                    ? aviso
                    : avance
                      ? "Consultando las fuentes oficiales. Una empresa que nadie ha consultado puede tardar hasta dos minutos."
                      : resultado
                        ? "Si cambias algo, el expediente vuelve a revisarse."
                        : vivo
                          ? `${entidad ? "El NIT" : "Tu NIT"} se consulta en vivo en las fuentes oficiales con Croma. Puede tardar hasta dos minutos.`
                          : "Esta empresa es inventada para la demo: sus consultas son simuladas. Toman un par de segundos."}
                </p>
                <button type="submit" disabled={Boolean(avance)} className={button({ variant: resultado ? "secondary" : "primary", size: "lg" })}>
                  {avance ? "Consultando" : resultado ? "Revisar otra vez" : entidad ? "Revisar la empresa" : "Revisar mi empresa"}
                </button>
              </div>
            </form>

            {resultado ? (
              <motion.div
                key={ronda}
                className="mt-10 border-t-2 border-tinta pt-8"
                initial={reduce ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: reduce ? 0 : fin, duration: 0.45, ease: easeSalida }}
              >
                <p className="text-[14px] font-medium text-niebla">Resultado</p>
                <h3 className="mt-2 font-display text-[28px] leading-[1.1] font-semibold tracking-[-0.03em] text-tinta">
                  {entidad ? "La empresa" : "Tu empresa"}{" "}
                  {resultado.provider.status === "validado" ? "pasó las revisiones" : resultado.provider.status === "revision" ? "queda en revisión" : "no pasó las revisiones"}
                </h3>
                <p className="mt-3 max-w-[36rem] text-[16px] leading-relaxed text-niebla">
                  {entidad ? capFor(resultado.provider, emergencia.start).rule : resultado.rule}.
                  {entidad
                    ? resultado.provider.status === "revision"
                      ? " Puede quedar inscrita y postularse; antes de asignarle, una persona revisa su expediente."
                      : resultado.provider.status === "rechazado"
                        ? " Su expediente queda guardado con lo que respondieron las fuentes, a la vista de quien compra."
                        : " Ya puede postularse a las convocatorias de sus rubros."
                    : resultado.provider.status === "revision"
                      ? " Puedes inscribirte y postularte; antes de que te asignen, una persona revisa tu expediente."
                      : resultado.provider.status === "rechazado"
                        ? " Tu expediente queda guardado con lo que respondieron las fuentes, a la vista de quien compra."
                        : " Ya puedes postularte a las convocatorias de tus rubros."}
                </p>
                {resultado.provider.status !== "validado" ? (
                  <ul className="mt-4 space-y-1.5">
                    {resultado.provider.checks
                      .filter((check) => check.state !== "girada")
                      .map((check) => (
                        <li key={check.text} className={`border-l-2 pl-3 text-[15px] text-tinta ${check.state === "frenada" ? "border-alerta" : "border-maiz-800"}`}>
                          {check.text}
                        </li>
                      ))}
                  </ul>
                ) : null}
                <div className="mt-7 flex flex-wrap items-center gap-4">
                  <button type="button" onClick={guardar} className={button({ variant: "go", size: "lg" })}>
                    {entidad ? "Guardar en el registro" : siguiente ? "Guardar y volver a la convocatoria" : "Guardar mi inscripción"}
                    <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
                  </button>
                  <span className="text-[14px] text-niebla">
                    {entidad ? `Queda en el registro, inscrita por ${entidad}.` : `Entras al panel como ${resultado.provider.name.replace(/\.$/, "")}.`}
                  </span>
                </div>
              </motion.div>
            ) : null}
          </div>

          <div className="lg:sticky lg:top-36 lg:h-fit">
            <Expediente
              key={ronda}
              datos={borrador}
              checks={resultado?.provider.checks}
              status={resultado?.provider.status}
              cap={resultado?.cap}
              emergenciaName={desastreDe(emergencia)}
              pendientes={vivo ? ["RUES", "SECOP", "Procuraduría", "Contaduría", "Contraloría"] : undefined}
              enCurso={avance ? FUENTES.map((fuente) => ({ name: fuente.name, what: fuente.what, estado: avance[fuente.id] })) : undefined}
            />
          </div>
        </div>
      </Franja>

      {entidad ? null : (
      <Franja tono="piedra" id="tope" ultima>
        <Encabezado
          id="tope"
          title="Tu tope depende de cuándo te inscribes"
          lead={`Hoy es el día ${view.day} desde ${desastreDe(emergencia)}. Quien llega temprano puede vender más; las empresas creadas después del desastre venden poco y las revisa una persona.`}
        />
        <ReglaDelTiempo
          emergencia={emergencia}
          tramo={resultado ? tramoDe(resultado.provider, emergencia.start) : tramoHoy}
          marca={resultado ? `Tu empresa: ${money(resultado.cap)}` : `Si te inscribes hoy, día ${view.day}`}
          track="bg-white"
        />
      </Franja>
      )}
    </div>
  );
}

/* ---------- La ficha de una empresa inscrita ---------- */

function Ficha({ provider, recien }: { provider: Provider; recien: boolean }) {
  const { account, emergencia, demo, view } = useProveedor();
  const reduce = useReducedMotion();

  const topes = useMemo(
    () =>
      account.emergencias.map((id) => {
        const vista = vistaOf(id, demo);
        return { emergencia: vista.emergencia, room: providerRoom(provider, vista), regla: reglaEnPalabras(provider, vista.emergencia) };
      }),
    [account.emergencias, demo, provider],
  );
  const historial = useMemo(
    () =>
      EMERGENCIAS.flatMap((item) => {
        const found = vistaOf(item.id, demo).calificacion.proveedores.find((row) => sameNit(row.provider.nit, provider.nit));
        return found ? [{ emergencia: item, ...found }] : [];
      }),
    [demo, provider.nit],
  );
  const total = historial.reduce(
    (sum, row) => ({ entregas: sum.entregas + row.entregas, pagadas: sum.pagadas + row.pagadas, frenadas: sum.frenadas + row.frenadas, amount: sum.amount + row.amount }),
    { entregas: 0, pagadas: 0, frenadas: 0, amount: 0 },
  );
  const tramo = tramoDe(provider, emergencia.start);
  const diaInscripcion = Math.max(0, Math.round((Date.parse(provider.registered) - Date.parse(emergencia.start)) / 86_400_000));

  return (
    <div>
      <PageIntro
        title={provider.name}
        lead={`NIT ${provider.nit}. Vende ${provider.sells.charAt(0).toLowerCase()}${provider.sells.slice(1)}. Inscrita el ${dateLong(provider.registered)}.`}
      >
        <div className="flex flex-wrap items-center gap-3">
          <span className={chip(provider.status === "validado" ? "ok" : provider.status === "revision" ? "espera" : "alerta")}>
            {provider.status === "validado" ? "Validada" : provider.status === "revision" ? "En revisión" : "Rechazada"}
          </span>
          {provider.rubros.map((rubro) => (
            <span key={rubro} className={chip()}>
              {rubroName(rubro)}
            </span>
          ))}
        </div>
      </PageIntro>

      {recien ? (
        <motion.div
          className="mb-12 flex flex-wrap items-center justify-between gap-5 border-l-4 border-bosque-700 py-2 pl-6"
          initial={reduce ? false : { opacity: 0, x: -12 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, ease: easeSalida }}
        >
          <div>
            <p className="font-display text-[22px] font-semibold tracking-[-0.02em] text-tinta">Quedaste inscrita</p>
            <p className="mt-1 text-[15.5px] text-niebla">
              {provider.status === "validado" ? "Ya puedes postularte a lo que compra la emergencia." : "Puedes postularte; una persona revisa tu expediente antes de que te asignen."}
            </p>
          </div>
          <Link href="/proveedor/convocatorias" className={button({ size: "md" })}>
            Ver las convocatorias
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
          </Link>
        </motion.div>
      ) : null}

      <Franja tono="blanco" id="expediente">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,27rem)_minmax(0,1fr)] lg:gap-20">
          <Expediente datos={provider} checks={provider.checks} status={provider.status} cap={providerRoom(provider, view).cap} emergenciaName={desastreDe(emergencia)} still={!recien} />
          <div>
            <Encabezado
              id="expediente"
              title="Tu tope en cada emergencia"
              lead="Lo fija la regla del tiempo: depende del día en que te inscribiste frente al inicio de cada emergencia. Lo que te asignan cuenta contra él."
            />
            <ul className={rows}>
              {topes.map(({ emergencia: item, room, regla }) => (
                <li key={item.id} className="grid gap-x-8 gap-y-3 py-6 sm:grid-cols-[minmax(0,1fr)_auto]">
                  <div className="min-w-0">
                    <p className="text-[16.5px] font-semibold text-tinta">{item.name}</p>
                    <p className="mt-1 text-[14.5px] leading-snug text-niebla">{regla}.</p>
                  </div>
                  <div className="sm:text-right">
                    <p className="num font-display text-[30px] leading-none font-semibold tracking-[-0.035em] text-tinta">{money(room.cap)}</p>
                    <p className="mt-1.5 text-[13.5px] text-niebla">
                      {room.assigned > 0 ? `${money(room.assigned)} asignados, te quedan ${money(room.room)}` : "Nada asignado todavía"}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Franja>

      <Franja tono="piedra" id="tope">
        <Encabezado
          id="tope"
          title="La regla del tiempo"
          lead={`Quien llega temprano a una emergencia puede vender más. Así quedó tu empresa en ${desastreDe(emergencia)}.`}
        />
        <ReglaDelTiempo
          emergencia={emergencia}
          tramo={tramo}
          marca={tramo === "nueva" ? "Tu empresa" : diaInscripcion <= 0 ? "Tú: inscrita antes de la emergencia" : `Tú: inscrita el día ${diaInscripcion}`}
          track="bg-white"
        />
      </Franja>

      <Franja tono="noche" id="historial" ultima>
        <Encabezado
          id="historial"
          dark
          title="Tu historial"
          lead="Lo que quien compra ve de ti antes de asignarte: cuántas entregas hiciste, cuántas se pagaron y cuántas se frenaron, en todas las emergencias."
        />
        {historial.length ? (
          <>
            <div className="grid gap-10 border-t border-white/10 pt-10 sm:grid-cols-2 lg:grid-cols-4">
              <Cifra dark label="Te giraron" value={total.amount} note="Con sus tres llaves" />
              <Cifra dark label="Entregas" value={total.entregas} format={(n) => n.toLocaleString("es-CO")} note={plural(historial.length, "emergencia", "emergencias")} />
              <Cifra dark label="Pagadas" value={total.pagadas} format={(n) => n.toLocaleString("es-CO")} note={`De ${plural(total.entregas, "entrega", "entregas")}`} />
              <Cifra
                dark
                label="Frenadas alguna vez"
                value={total.frenadas}
                tone={total.frenadas > 0 ? "alerta" : undefined}
                format={(n) => n.toLocaleString("es-CO")}
                note={total.frenadas ? "Una regla las paró" : "Ninguna"}
              />
            </div>
            <ul className="mt-12 divide-y divide-white/10 border-y border-white/10">
              {historial.map((row) => (
                <li key={row.emergencia.id} className="grid grid-cols-2 items-baseline gap-x-6 gap-y-1 py-5 sm:grid-cols-[minmax(0,1fr)_7rem_7rem_7rem_8rem]">
                  <span className="col-span-2 text-[16px] font-semibold text-white sm:col-span-1">{row.emergencia.name}</span>
                  <span className="num text-[14.5px] text-white/60">{plural(row.entregas, "entrega", "entregas")}</span>
                  <span className="num text-[14.5px] text-white/60">{plural(row.pagadas, "pagada", "pagadas")}</span>
                  <span className={`num text-[14.5px] ${row.frenadas ? "text-alerta-100" : "text-white/60"}`}>{plural(row.frenadas, "frenada", "frenadas")}</span>
                  <span className="num text-right font-display text-[19px] font-semibold text-white">{money(row.amount)}</span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="max-w-[36rem] border-t border-white/10 pt-8 text-[17px] leading-relaxed text-white/70">
            Todavía no tienes entregas. Tu historial empieza con tu primera asignación: cada entrega pagada, a tiempo y sin frenos, cuenta a tu favor la próxima vez.
          </p>
        )}
      </Franja>
    </div>
  );
}
