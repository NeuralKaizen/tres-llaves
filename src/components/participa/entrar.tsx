"use client";

import { ArrowLeft, ArrowRight, LoaderCircle, RotateCcw } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from "react";

import { Logo } from "@/components/shell/logo";
import { CLAVE_MINIMA, ingresar, registrar, usuarioDe } from "@/lib/acceso";
import { ACCOUNTS, PERFILES, PERFIL_ORDER, findAccount, perfilDe, type Account, type Perfil } from "@/lib/cuentas";
import { resetDemo, signIn, signOut, type Session } from "@/lib/demo";
import { useSession } from "@/lib/flujos";
import type { Provider } from "@/lib/llaves";
import { easeSalida } from "@/lib/motion";
import { button, container, field, fieldLabel } from "@/lib/ui";
import { providersOf } from "@/lib/vista";

/** A dónde cae cada cuenta al entrar: el panel de su perfil. El ordenador del gasto, a su bandeja de firmas. */
const homeOf = (account: Account) => account.home ?? PERFILES[perfilDe(account)].home;

/** Solo rutas internas: evita que `siguiente` mande a otro sitio. */
const safeNext = (value: string | null) => (value && value.startsWith("/") && !value.startsWith("//") ? value : null);

/** Las cuentas de la demo: todas menos la empresa sin inscribir, que entra por el registro. */
const CUENTAS = ACCOUNTS.filter((account) => account.nit || account.role !== "proveedor");
const cuentasDe = (perfil: Perfil) => CUENTAS.filter((account) => perfilDe(account) === perfil);

/** La contraseña que escribe el acceso rápido. En la demo sirve cualquiera de `CLAVE_MINIMA` caracteres o más. */
const CLAVE_RAPIDA = "tresllaves";

const sesionDe = (account: Account): Session => ({ account: account.id, ...(account.nit ? { nit: account.nit } : {}) });

type Modo = "entrar" | "registro";

/**
 * La entrada a los paneles. A la izquierda, entrar con correo o NIT y contraseña, o registrar una empresa con su NIT.
 * A la derecha, el índice de las cuentas de la demo por perfil: elegir una escribe su usuario y una contraseña en el
 * formulario y entra. Con `?cuenta=` entra de una y sigue a `siguiente` o al panel; con `?registro` abre el registro.
 */
export function Entrar() {
  const router = useRouter();
  const params = useSearchParams();
  const { account: current, demo } = useSession();
  const next = safeNext(params.get("siguiente"));
  const inscritas = providersOf(demo);

  const [modo, setModo] = useState<Modo>(params.has("registro") ? "registro" : "entrar");
  const [entrando, setEntrando] = useState<Account | null>(null);
  const [abierto, setAbierto] = useState<Perfil | null>("compras");
  const [reset, setReset] = useState(false);
  // El acceso rápido escribe en el formulario de entrar: por eso sus campos viven aquí.
  const [usuario, setUsuario] = useState("");
  const [clave, setClave] = useState("");
  const relojes = useRef<number[]>([]);

  const preset = params.get("cuenta");
  useEffect(() => {
    const account = preset ? findAccount(preset) : undefined;
    if (!account) return;
    signIn(sesionDe(account));
    router.replace(next ?? homeOf(account));
  }, [preset, next, router]);

  useEffect(() => () => relojes.current.forEach((id) => window.clearTimeout(id)), []);
  const luego = (fn: () => void, ms: number) => relojes.current.push(window.setTimeout(fn, ms));

  /** Entra con una pausa corta, como un ingreso de verdad, para que se vea qué cuenta entra. */
  const entrarCon = (session: Session, account: Account) => {
    setEntrando(account);
    luego(() => {
      signIn(session);
      router.push(next ?? homeOf(account));
    }, 650);
  };

  /** Una empresa que se registra entra como empresa nueva con su NIT y sigue a su expediente de inscripción. */
  const registrada = (nit: string) => {
    signIn({ account: "empresa-nueva", nit });
    router.push("/proveedor/empresa");
  };

  /** Elegir una cuenta del índice: escribe su usuario y una contraseña, letra por letra, y entra. */
  const usar = (account: Account) => {
    if (entrando) return;
    relojes.current.forEach((id) => window.clearTimeout(id));
    relojes.current = [];
    setModo("entrar");
    setUsuario("");
    setClave("");
    const quien = usuarioDe(account);
    const paso = 16;
    [...quien].forEach((_, index) => luego(() => setUsuario(quien.slice(0, index + 1)), index * paso));
    const tras = quien.length * paso + 80;
    [...CLAVE_RAPIDA].forEach((_, index) => luego(() => setClave(CLAVE_RAPIDA.slice(0, index + 1)), tras + index * paso));
    luego(() => entrarCon(sesionDe(account), account), tras + CLAVE_RAPIDA.length * paso + 160);
  };

  return (
    <div className="min-h-svh bg-papel">
      <header className={`${container} flex items-center justify-between py-7`}>
        <Logo />
        <Link href="/" className="inline-flex items-center gap-1.5 text-[14px] font-medium text-niebla transition-colors hover:text-tinta">
          <ArrowLeft className="size-4" aria-hidden />
          Volver a la portada
        </Link>
      </header>

      <div className={`${container} grid pb-20 lg:grid-cols-[24rem_minmax(0,1fr)]`}>
        {/* ---------- Entrar o registrarse ---------- */}
        <div className="pt-8 lg:sticky lg:top-0 lg:self-start lg:border-r lg:border-linea lg:pt-16 lg:pr-14">
          {current ? (
            <p className="mb-8 text-[14px] leading-relaxed text-niebla">
              Ya entraste como <span className="font-semibold text-tinta">{current.name}</span>.{" "}
              <button type="button" onClick={() => router.push(homeOf(current))} className="font-semibold text-tinta underline underline-offset-4">
                Ir a tu panel
              </button>{" "}
              o{" "}
              <button type="button" onClick={() => signOut()} className="font-semibold text-tinta underline underline-offset-4">
                salir
              </button>
              .
            </p>
          ) : null}

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={modo}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.3, ease: easeSalida }}
            >
              {modo === "entrar" ? (
                <Ingreso
                  usuario={usuario}
                  clave={clave}
                  onUsuario={setUsuario}
                  onClave={setClave}
                  entrando={entrando}
                  onEntrar={entrarCon}
                  onRegistro={() => setModo("registro")}
                  inscritas={inscritas}
                />
              ) : (
                <Registro inscritas={inscritas} onRegistrada={registrada} onEntrar={() => setModo("entrar")} />
              )}
            </motion.div>
          </AnimatePresence>

          <p className="mt-10 text-[13px] leading-relaxed text-humo">
            Sin cuenta puedes{" "}
            <Link href="/confirmar" className="text-niebla underline underline-offset-4 hover:text-tinta">
              confirmar una entrega
            </Link>{" "}
            o{" "}
            <Link href="/emergencias/terremoto-2026" className="text-niebla underline underline-offset-4 hover:text-tinta">
              ver la plata de una emergencia
            </Link>
            .
          </p>
        </div>

        {/* ---------- Las cuentas de la demo ---------- */}
        <section aria-labelledby="cuentas-titulo" className="pt-16 lg:pl-14">
          <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2">
            <h2 id="cuentas-titulo" className="text-[14px] font-semibold text-tinta">
              Cuentas de la demo
            </h2>
            <p className="text-[14px] text-niebla">Sirve cualquier contraseña de {CLAVE_MINIMA} caracteres o más</p>
          </div>

          <ol className="mt-5 border-b border-linea">
            {PERFIL_ORDER.map((perfil, index) => (
              <FilaPerfil
                key={perfil}
                perfil={perfil}
                index={index}
                abierto={abierto === perfil}
                onAbrir={() => setAbierto(abierto === perfil ? null : perfil)}
                entrando={entrando}
                onUsar={usar}
              />
            ))}
          </ol>

          <button
            type="button"
            onClick={() => {
              resetDemo();
              setReset(true);
            }}
            className="mt-6 inline-flex items-center gap-1.5 text-[13px] text-niebla hover:text-tinta"
          >
            <RotateCcw className="size-3.5" aria-hidden />
            {reset ? "La demo volvió a los datos de ejemplo. Tu sesión sigue abierta." : "Volver a los datos de ejemplo"}
          </button>
        </section>
      </div>
    </div>
  );
}

/** Un campo con su etiqueta y su error. */
export function Campo({ id, label, aside, error, ...input }: { id: string; label: string; aside?: ReactNode; error?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <label htmlFor={id} className={fieldLabel}>
          {label}
        </label>
        {aside}
      </div>
      <input id={id} className={field} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} {...input} />
      <AnimatePresence initial={false}>
        {error ? (
          <motion.p
            id={`${id}-error`}
            role="alert"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden pt-2 text-[14px] leading-snug text-alerta"
          >
            {error}
          </motion.p>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

/** Entrar con el correo de una cuenta de la demo o el NIT de una empresa inscrita. */
function Ingreso({
  usuario,
  clave,
  onUsuario,
  onClave,
  entrando,
  onEntrar,
  onRegistro,
  inscritas,
}: {
  usuario: string;
  clave: string;
  onUsuario: (value: string) => void;
  onClave: (value: string) => void;
  entrando: Account | null;
  onEntrar: (session: Session, account: Account) => void;
  onRegistro: () => void;
  inscritas: Provider[];
}) {
  const [verClave, setVerClave] = useState(false);
  const [error, setError] = useState<{ campo: "usuario" | "clave"; text: string } | null>(null);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (entrando) return;
    const result = ingresar(usuario, clave, inscritas);
    if (!result.ok) return setError({ campo: result.campo, text: result.error });
    setError(null);
    onEntrar(result.session, result.account);
  };
  return (
    <>
      <h1 className="font-display text-[60px] leading-[0.92] font-semibold tracking-[-0.05em] text-tinta">Entrar</h1>
      <p className="mt-4 text-[16px] leading-relaxed text-niebla">Con tu correo o, si eres proveedor, el NIT de tu empresa.</p>

      <form onSubmit={submit} noValidate className="mt-10 space-y-5">
        <Campo
          id="usuario"
          label="Correo o NIT"
          autoComplete="username"
          placeholder="coordinacion@tresllaves.demo"
          value={usuario}
          onChange={(event) => {
            onUsuario(event.target.value);
            setError(null);
          }}
          error={error?.campo === "usuario" ? error.text : undefined}
        />
        <Campo
          id="clave"
          label="Contraseña"
          type={verClave ? "text" : "password"}
          autoComplete="current-password"
          value={clave}
          onChange={(event) => {
            onClave(event.target.value);
            setError(null);
          }}
          error={error?.campo === "clave" ? error.text : undefined}
          aside={
            <button type="button" onClick={() => setVerClave((value) => !value)} className="text-[13px] font-medium text-niebla hover:text-tinta">
              {verClave ? "Ocultar" : "Mostrar"}
            </button>
          }
        />
        <button type="submit" disabled={Boolean(entrando)} className={`${button({ size: "lg" })} w-full disabled:opacity-100`}>
          {entrando ? (
            <>
              <LoaderCircle className="mr-2 size-4 shrink-0 animate-spin" aria-hidden />
              Entrando
            </>
          ) : (
            <>
              Entrar
              <ArrowRight className="ml-1.5 size-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
            </>
          )}
        </button>
      </form>

      <div className="mt-12 border-t border-linea pt-6">
        <p className="text-[15px] leading-snug text-niebla">
          <span className="font-semibold text-tinta">¿Vendes a la emergencia?</span> Registra tu empresa con su NIT y te decimos si puedes ser
          proveedor y con qué tope.
        </p>
        <button type="button" onClick={onRegistro} className={`${button({ variant: "secondary" })} mt-4`}>
          Regístrate como proveedor
        </button>
      </div>
    </>
  );
}

/**
 * El registro de un proveedor: NIT, correo y contraseña. Después la inscripción consulta el NIT en vivo (RUES,
 * SECOP, Procuraduría, Contaduría y Contraloría) y le pone su tope: eso pasa en /proveedor/empresa.
 */
function Registro({ inscritas, onRegistrada, onEntrar }: { inscritas: Provider[]; onRegistrada: (nit: string) => void; onEntrar: () => void }) {
  const [nit, setNit] = useState("");
  const [correo, setCorreo] = useState("");
  const [clave, setClave] = useState("");
  const [error, setError] = useState<{ campo: "nit" | "correo" | "clave"; text: string } | null>(null);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const result = registrar(nit, correo, clave, inscritas);
    if (!result.ok) return setError({ campo: result.campo, text: result.error });
    onRegistrada(result.nit);
  };
  return (
    <>
      <h1 className="font-display text-[60px] leading-[0.92] font-semibold tracking-[-0.05em] text-tinta">Regístrate</h1>
      <p className="mt-4 text-[16px] leading-relaxed text-niebla">
        Con el NIT basta: consultamos tu empresa en el RUES, SECOP, la Procuraduría, la Contaduría y la Contraloría.
      </p>

      <form onSubmit={submit} noValidate className="mt-10 space-y-5">
        <Campo
          id="registro-nit"
          label="NIT con dígito de verificación"
          inputMode="numeric"
          placeholder="900.214.733-2"
          value={nit}
          onChange={(event) => {
            setNit(event.target.value);
            setError(null);
          }}
          error={error?.campo === "nit" ? error.text : undefined}
        />
        <Campo
          id="registro-correo"
          label="Correo de contacto"
          type="email"
          autoComplete="email"
          value={correo}
          onChange={(event) => {
            setCorreo(event.target.value);
            setError(null);
          }}
          error={error?.campo === "correo" ? error.text : undefined}
        />
        <Campo
          id="registro-clave"
          label="Crea una contraseña"
          type="password"
          autoComplete="new-password"
          value={clave}
          onChange={(event) => {
            setClave(event.target.value);
            setError(null);
          }}
          error={error?.campo === "clave" ? error.text : undefined}
        />
        <button type="submit" className={`${button({ size: "lg" })} w-full`}>
          Registrar y revisar mi empresa
          <ArrowRight className="ml-1.5 size-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
        </button>
      </form>
      <p className="mt-4 text-[13.5px] leading-snug text-niebla">
        Para probar: <span className="num text-tinta">900.214.733-2</span>, una empresa de ejemplo con años, o un NIT real, que se consulta en vivo.
      </p>

      <div className="mt-12 border-t border-linea pt-6">
        <p className="text-[15px] leading-snug text-niebla">
          <span className="font-semibold text-tinta">¿Tu empresa ya está inscrita?</span> Entra con su NIT.
        </p>
        <button type="button" onClick={onEntrar} className={`${button({ variant: "secondary" })} mt-4`}>
          Entrar
        </button>
      </div>
    </>
  );
}

/** Un perfil del índice: su nombre en grande y, abierto, sus cuentas. */
function FilaPerfil({
  perfil,
  index,
  abierto,
  onAbrir,
  entrando,
  onUsar,
}: {
  perfil: Perfil;
  index: number;
  abierto: boolean;
  onAbrir: () => void;
  entrando: Account | null;
  onUsar: (account: Account) => void;
}) {
  const cuentas = cuentasDe(perfil);
  return (
    <li className="border-t border-linea">
      <button type="button" onClick={onAbrir} aria-expanded={abierto} className="group grid w-full grid-cols-[2.5rem_minmax(0,1fr)_auto] items-baseline gap-x-4 py-6 text-left">
        <span className="num text-[14px] text-humo">0{index + 1}</span>
        <span>
          <span
            className={`block font-display text-[clamp(2rem,3.4vw,3.1rem)] leading-[1] font-semibold tracking-[-0.04em] transition-colors duration-300 ${
              abierto ? "text-tinta" : "text-tinta/30 group-hover:text-tinta"
            }`}
          >
            {PERFILES[perfil].name}
          </span>
          <span className="mt-2 block max-w-[34rem] text-[15px] leading-snug text-niebla">{PERFILES[perfil].question}.</span>
        </span>
        <span className="num text-[14px] text-niebla">
          {cuentas.length} {cuentas.length === 1 ? "cuenta" : "cuentas"}
        </span>
      </button>
      <AnimatePresence initial={false}>
        {abierto ? (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.45, ease: easeSalida }}
            className="overflow-hidden"
          >
            <ul className="pb-6 sm:pl-14">
              {cuentas.map((account, posicion) => {
                const esta = entrando?.id === account.id;
                return (
                  <motion.li
                    key={account.id}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.4, delay: 0.08 + posicion * 0.05, ease: easeSalida }}
                    className="border-t border-linea first:border-t-0"
                  >
                    <button
                      type="button"
                      onClick={() => onUsar(account)}
                      disabled={Boolean(entrando)}
                      className={`group/cuenta grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-6 py-4 text-left transition-opacity ${
                        entrando && !esta ? "opacity-40" : ""
                      }`}
                    >
                      <span className="min-w-0">
                        <span className="block text-[17px] font-semibold text-tinta">{account.name}</span>
                        <span className="mt-0.5 block text-[14px] leading-snug text-niebla">{account.detail}</span>
                      </span>
                      <span className="flex items-center gap-4">
                        <span className="num hidden text-[13px] text-niebla xl:block">{usuarioDe(account)}</span>
                        <span
                          className={`grid size-9 shrink-0 place-items-center rounded-full transition-colors duration-300 ${
                            esta
                              ? "bg-tinta text-white"
                              : "bg-white text-tinta ring-1 ring-linea group-hover/cuenta:bg-tinta group-hover/cuenta:text-white group-hover/cuenta:ring-tinta"
                          }`}
                        >
                          {esta ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : <ArrowRight className="size-4" aria-hidden />}
                        </span>
                      </span>
                    </button>
                  </motion.li>
                );
              })}
            </ul>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </li>
  );
}
