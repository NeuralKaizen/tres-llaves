"use client";

// Configuración: tus datos, tu contraseña y quién más entra por tu entidad. Desde aquí se invita a las personas de
// la misma entidad: así llegan quien compra y el ordenador del gasto, que no se registran solos.

import { Check, Copy, LogOut, UserPlus } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Campo } from "@/components/participa/entrar";
import { actorName } from "@/lib/datos";
import { guardarInvitacion, guardarUsuario, nowIso, signOut, useDemo } from "@/lib/demo";
import { capFor, dateLong, money } from "@/lib/llaves";
import { easeSalida } from "@/lib/motion";
import {
  cambiarClave,
  cuentasParaInvitar,
  entidadDe,
  equipoDe,
  invitar,
  nombreEntidad,
  papelDe,
  todos,
  type Invitacion,
  type Usuario,
} from "@/lib/portal/acceso";
import { findCuenta, PERFILES_PORTAL, perfilDe, type Cuenta } from "@/lib/portal/cuentas";
import { button } from "@/lib/ui";
import { providerRoom } from "@/lib/vista";

import { Tarjeta, tarjeta } from "./piezas";
import { Encabezado, usePortal } from "./shell";

const enlaceDe = (invitacion: Invitacion) => `${typeof window === "undefined" ? "" : window.location.origin}/portal/invitacion/${invitacion.codigo}`;

export function Configuracion() {
  const { cuenta, usuario, nitRegistrado } = usePortal();
  const demo = useDemo();
  const usuarios = todos(demo.usuarios);

  return (
    <>
      <Encabezado title="Configuración" lead={`Tu cuenta, tu contraseña y quién más entra por tu ${cuenta.rol === "proveedor" ? "empresa" : "entidad"}.`} />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div className="space-y-5">
          <TusDatos />
          {usuario.correo ? <Clave usuario={usuario} /> : null}
        </div>
        {usuario.correo && (cuenta.rol !== "proveedor" || nitRegistrado) ? (
          <Equipo usuario={usuario} cuenta={cuenta} usuarios={usuarios} invitaciones={demo.invitaciones} />
        ) : null}
      </div>
    </>
  );
}

function Dato({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[132px_minmax(0,1fr)] gap-4 py-3">
      <dt className="text-[14px] text-niebla">{label}</dt>
      <dd className="min-w-0 text-[14.5px] text-tinta">{children}</dd>
    </div>
  );
}

function TusDatos() {
  const { view, cuenta, usuario, nit, nitRegistrado } = usePortal();
  const router = useRouter();
  const usuarios = todos(useDemo().usuarios);
  const provider = nit ? view.providers.find((item) => item.nit === nit) : undefined;
  const room = provider ? providerRoom(provider, view) : undefined;
  const invito = usuario.invitadoPor ? usuarios.find((item) => item.correo === usuario.invitadoPor) : undefined;

  return (
    <section className={`${tarjeta} px-6 pt-5 pb-6`}>
      <h2 className="text-[15.5px] font-semibold text-tinta">Tus datos</h2>
      <dl className="mt-2 divide-y divide-linea">
        <Dato label="Nombre">{usuario.nombre}</Dato>
        {usuario.correo ? (
          <Dato label="Correo">
            <span className="num break-all">{usuario.correo}</span>
          </Dato>
        ) : null}
        <Dato label="Papel">{papelDe(cuenta)}</Dato>
        {cuenta.rol !== "proveedor" ? <Dato label="Entidad">{nombreEntidad(cuenta, actorName)}</Dato> : null}
        <Dato label="Lo que haces">{PERFILES_PORTAL[perfilDe(cuenta)].llaveQue}</Dato>
        {provider ? (
          <>
            <Dato label="Empresa">{provider.name}</Dato>
            <Dato label="NIT">
              <span className="num">{provider.nit}</span>
            </Dato>
            <Dato label="Tope aquí">
              {money(capFor(provider, view.emergencia.start).cap)}
              {room ? <span className="text-niebla">. Te quedan {money(room.room)}</span> : null}
            </Dato>
          </>
        ) : cuenta.rol === "proveedor" ? (
          <Dato label="Empresa">
            {nitRegistrado ? (
              <>
                NIT <span className="num">{nitRegistrado}</span>, todavía sin inscribir.{" "}
                <Link href="/proveedor/empresa?siguiente=/portal/proveedor" className="font-medium underline underline-offset-4">
                  Inscríbela
                </Link>
              </>
            ) : (
              "Todavía no está inscrita"
            )}
          </Dato>
        ) : null}
        {usuario.desde ? <Dato label="Desde">{dateLong(usuario.desde)}</Dato> : null}
        {invito ? <Dato label="Te invitó">{invito.nombre}</Dato> : null}
      </dl>
      <button
        type="button"
        onClick={() => {
          signOut();
          router.push("/portal");
        }}
        className={`${button({ variant: "secondary", size: "sm" })} mt-4`}
      >
        <LogOut className="size-4" aria-hidden />
        Salir
      </button>
    </section>
  );
}

function Clave({ usuario }: { usuario: Usuario }) {
  const vacio = { actual: "", nueva: "", confirmacion: "" };
  const [datos, setDatos] = useState(vacio);
  const [error, setError] = useState<{ campo: "actual" | "nueva"; text: string } | null>(null);
  const [listo, setListo] = useState(false);
  const cambiar = (campo: keyof typeof vacio) => (event: { target: { value: string } }) => {
    setDatos((actual) => ({ ...actual, [campo]: event.target.value }));
    setError(null);
    setListo(false);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const result = cambiarClave(usuario, datos.actual, datos.nueva, datos.confirmacion);
    if (!result.ok) return setError({ campo: result.campo, text: result.error });
    guardarUsuario(result.usuario);
    setDatos(vacio);
    setListo(true);
  };
  return (
    <section className={`${tarjeta} px-6 pt-5 pb-6`}>
      <h2 className="text-[15.5px] font-semibold text-tinta">Contraseña</h2>
      <form onSubmit={submit} noValidate className="mt-4 space-y-4">
        <Campo
          id="clave-actual"
          label="La de ahora"
          type="password"
          autoComplete="current-password"
          value={datos.actual}
          onChange={cambiar("actual")}
          error={error?.campo === "actual" ? error.text : undefined}
        />
        <Campo id="clave-nueva" label="La nueva" type="password" autoComplete="new-password" value={datos.nueva} onChange={cambiar("nueva")} />
        <Campo
          id="clave-confirmacion"
          label="La nueva otra vez"
          type="password"
          autoComplete="new-password"
          value={datos.confirmacion}
          onChange={cambiar("confirmacion")}
          error={error?.campo === "nueva" ? error.text : undefined}
        />
        <div className="flex flex-wrap items-center gap-4">
          <button type="submit" className={button({ size: "sm" })}>
            Cambiar la contraseña
          </button>
          {listo ? (
            <p role="status" className="flex items-center gap-1.5 text-[14px] font-medium text-bosque-700">
              <Check className="size-4" aria-hidden />
              Listo: desde ahora entras con la nueva.
            </p>
          ) : null}
        </div>
      </form>
    </section>
  );
}

/** Quién más entra por la entidad, las invitaciones sin usar y el formulario para invitar. */
function Equipo({ usuario, cuenta, usuarios, invitaciones }: { usuario: Usuario; cuenta: Cuenta; usuarios: Usuario[]; invitaciones: Invitacion[] }) {
  const equipo = equipoDe(usuario, usuarios);
  const pendientes = invitaciones.filter((item) => !item.usada && entidadDe(item) === entidadDe(usuario)).sort((a, b) => b.creada.localeCompare(a.creada));
  const opciones = cuentasParaInvitar(cuenta);
  const [correo, setCorreo] = useState("");
  const [para, setPara] = useState<Cuenta>(opciones[0] ?? cuenta);
  const [error, setError] = useState<string | null>(null);
  const [nueva, setNueva] = useState<string | null>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const result = invitar({ correo, cuenta: para }, usuario, usuarios, invitaciones, actorName, nowIso());
    if (!result.ok) return setError(result.error);
    guardarInvitacion(result.invitacion);
    setNueva(result.invitacion.codigo);
    setCorreo("");
    setError(null);
  };

  return (
    <Tarjeta title={`Tu equipo`} count={equipo.length}>
      <ul className="px-3">
        {equipo.map((persona) => {
          const suya = findCuenta(persona.cuenta);
          return (
            <li key={persona.correo} className="flex items-center gap-3 rounded-[18px] px-3 py-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-piedra text-[13px] font-semibold text-tinta">
                {persona.nombre
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((parte) => parte[0])
                  .join("")
                  .toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-medium text-tinta">
                  {persona.nombre}
                  {persona.correo === usuario.correo ? <span className="ml-2 text-[13px] font-normal text-niebla">Tú</span> : null}
                </span>
                <span className="num block truncate text-[13.5px] text-niebla">{persona.correo}</span>
              </span>
              {suya ? <span className="shrink-0 rounded-full bg-papel px-3 py-1 text-[13px] font-medium text-tinta">{papelDe(suya)}</span> : null}
            </li>
          );
        })}
      </ul>

      {pendientes.length > 0 ? (
        <div className="border-t border-linea px-6 pt-4 pb-2">
          <h3 className="text-[14px] font-semibold text-tinta">Invitaciones sin usar</h3>
          <ul className="mt-1">
            {pendientes.map((invitacion) => (
              <Pendiente key={invitacion.codigo} invitacion={invitacion} destacada={invitacion.codigo === nueva} />
            ))}
          </ul>
        </div>
      ) : null}

      <form onSubmit={submit} noValidate className="border-t border-linea px-6 pt-5 pb-6">
        <h3 className="flex items-center gap-2 text-[14px] font-semibold text-tinta">
          <UserPlus className="size-4" aria-hidden />
          Invitar a alguien
        </h3>
        <p className="mt-1 text-[13.5px] leading-[1.45] text-niebla">
          {opciones.length > 1
            ? "Una persona tiene una sola cuenta: quien elige las ofertas no firma las órdenes."
            : "Entra con el mismo papel que tú y ve lo mismo que tú."}
        </p>
        {opciones.length > 1 ? (
          <div className="mt-4 flex flex-wrap gap-2" role="radiogroup" aria-label="Con qué papel">
            {opciones.map((opcion) => {
              const activa = para.id === opcion.id;
              return (
                <button
                  key={opcion.id}
                  type="button"
                  role="radio"
                  aria-checked={activa}
                  onClick={() => {
                    setPara(opcion);
                    setError(null);
                  }}
                  className={`h-9 rounded-full px-4 text-[14px] font-medium transition-colors ${activa ? "bg-tinta text-white" : "bg-papel text-tinta hover:bg-piedra"}`}
                >
                  {papelDe(opcion)}
                </button>
              );
            })}
          </div>
        ) : null}
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-start">
          <div className="min-w-0 flex-1">
            <Campo
              id="invitar-correo"
              label="Su correo"
              type="email"
              autoComplete="off"
              value={correo}
              onChange={(event) => {
                setCorreo(event.target.value);
                setError(null);
              }}
              error={error ?? undefined}
            />
          </div>
          <button type="submit" className={`${button({ size: "md" })} sm:mt-[30px]`}>
            Crear la invitación
          </button>
        </div>
        <p className="mt-3 text-[13px] leading-[1.45] text-humo">
          En la demo no mandamos correos: copia el enlace y mándaselo tú. Si lo abres en este navegador, entras como esa persona.
        </p>
      </form>
    </Tarjeta>
  );
}

function Pendiente({ invitacion, destacada }: { invitacion: Invitacion; destacada: boolean }) {
  const [copiado, setCopiado] = useState(false);
  const cuenta = findCuenta(invitacion.cuenta);
  const enlace = enlaceDe(invitacion);
  return (
    <motion.li
      initial={destacada ? { opacity: 0, y: -6 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: easeSalida }}
      className={`my-2 rounded-[18px] px-4 py-3 ${destacada ? "bg-bosque-50" : "bg-papel"}`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="num text-[14.5px] font-medium text-tinta">{invitacion.correo}</span>
        <span className="text-[13px] text-niebla">{cuenta ? papelDe(cuenta) : null}</span>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <Link href={`/portal/invitacion/${invitacion.codigo}`} className="num min-w-0 flex-1 truncate text-[13px] text-niebla underline-offset-4 hover:text-tinta hover:underline">
          {enlace.replace(/^https?:\/\//, "")}
        </Link>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard?.writeText(enlace).then(() => setCopiado(true));
          }}
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-white px-3 text-[13px] font-medium text-tinta ring-1 ring-linea transition-colors hover:bg-tinta hover:text-white"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={copiado ? "si" : "no"} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="inline-flex items-center gap-1.5">
              {copiado ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
              {copiado ? "Copiado" : "Copiar"}
            </motion.span>
          </AnimatePresence>
        </button>
      </div>
    </motion.li>
  );
}
