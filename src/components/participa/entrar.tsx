"use client";

import { ArrowLeft, ArrowRight, LoaderCircle, RotateCcw } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { Logo } from "@/components/shell/logo";
import { ACCOUNTS, CLAVE_DEMO, PERFILES, PERFIL_ORDER, REGISTRO_PROVEEDOR, accountFor, findAccount, perfilDe, type Account, type Perfil } from "@/lib/cuentas";
import { resetDemo, signIn, signOut } from "@/lib/demo";
import { useSession } from "@/lib/flujos";
import { easeSalida } from "@/lib/motion";
import { button, container, field, fieldLabel } from "@/lib/ui";

/** A dónde cae cada cuenta al entrar: el panel de su perfil. El ordenador del gasto, a su bandeja de firmas. */
const homeOf = (account: Account) => account.home ?? PERFILES[perfilDe(account)].home;

/** Solo rutas internas: evita que `siguiente` mande a otro sitio. */
const safeNext = (value: string | null) => (value && value.startsWith("/") && !value.startsWith("//") ? value : null);

/** Las cuentas de la demo: todas menos la empresa sin inscribir, que entra por el registro. */
const CUENTAS = ACCOUNTS.filter((account) => account.nit || account.role !== "proveedor");
const cuentasDe = (perfil: Perfil) => CUENTAS.filter((account) => perfilDe(account) === perfil);

/**
 * La entrada a los paneles. A la izquierda, un ingreso de verdad: correo y contraseña. A la derecha, el índice de las
 * cuentas de la demo por perfil; elegir una escribe su correo y la contraseña de la demo en el formulario y entra.
 * Con `?cuenta=` entra de una y sigue a `siguiente` o al panel.
 */
export function Entrar() {
  const router = useRouter();
  const params = useSearchParams();
  const { account: current } = useSession();
  const next = safeNext(params.get("siguiente"));

  const [email, setEmail] = useState("");
  const [clave, setClave] = useState("");
  const [verClave, setVerClave] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [entrando, setEntrando] = useState<Account | null>(null);
  const [abierto, setAbierto] = useState<Perfil | null>("compras");
  const [reset, setReset] = useState(false);
  const relojes = useRef<number[]>([]);

  const enter = (account: Account) => {
    signIn({ account: account.id, ...(account.nit ? { nit: account.nit } : {}) });
    router.push(next ?? homeOf(account));
  };

  const preset = params.get("cuenta");
  useEffect(() => {
    const account = preset ? findAccount(preset) : undefined;
    if (!account) return;
    signIn({ account: account.id, ...(account.nit ? { nit: account.nit } : {}) });
    router.replace(next ?? homeOf(account));
  }, [preset, next, router]);

  useEffect(() => () => relojes.current.forEach((id) => window.clearTimeout(id)), []);

  const luego = (fn: () => void, ms: number) => relojes.current.push(window.setTimeout(fn, ms));

  const ingresar = (account: Account) => {
    setError(null);
    setEntrando(account);
    // Un momento de espera, como un ingreso de verdad, para que se vea qué cuenta entra
    luego(() => enter(account), 650);
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (entrando) return;
    if (!email.trim() || !clave) return setError("Escribe tu correo y tu contraseña.");
    const account = accountFor(email, clave);
    if (!account) return setError("Ese correo y esa contraseña no coinciden con ninguna cuenta de la demo.");
    ingresar(account);
  };

  /** Elegir una cuenta del índice: escribe el correo y la contraseña, letra por letra, y entra. */
  const usar = (account: Account) => {
    if (entrando) return;
    relojes.current.forEach((id) => window.clearTimeout(id));
    relojes.current = [];
    setError(null);
    setEmail("");
    setClave("");
    const paso = 16;
    [...account.email].forEach((_, index) => luego(() => setEmail(account.email.slice(0, index + 1)), index * paso));
    const tras = account.email.length * paso + 80;
    [...CLAVE_DEMO].forEach((_, index) => luego(() => setClave(CLAVE_DEMO.slice(0, index + 1)), tras + index * paso));
    luego(() => ingresar(account), tras + CLAVE_DEMO.length * paso + 160);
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
        {/* ---------- El ingreso ---------- */}
        <div className="pt-8 lg:sticky lg:top-0 lg:self-start lg:border-r lg:border-linea lg:pt-16 lg:pr-14">
          <h1 className="font-display text-[60px] leading-[0.92] font-semibold tracking-[-0.05em] text-tinta">Entrar</h1>
          <p className="mt-4 text-[16px] leading-relaxed text-niebla">Con el correo de tu entidad o de tu empresa.</p>

          {current ? (
            <p className="mt-6 text-[14px] leading-relaxed text-niebla">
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

          <form onSubmit={onSubmit} noValidate className="mt-10 space-y-5">
            <div>
              <label htmlFor="email" className={fieldLabel}>
                Correo
              </label>
              <input
                id="email"
                type="email"
                autoComplete="username"
                placeholder="tu@entidad.demo"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                aria-invalid={Boolean(error)}
                className={field}
              />
            </div>
            <div>
              <div className="flex items-baseline justify-between">
                <label htmlFor="clave" className={fieldLabel}>
                  Contraseña
                </label>
                <button type="button" onClick={() => setVerClave((value) => !value)} className="text-[13px] font-medium text-niebla hover:text-tinta">
                  {verClave ? "Ocultar" : "Mostrar"}
                </button>
              </div>
              <input
                id="clave"
                type={verClave ? "text" : "password"}
                autoComplete="current-password"
                value={clave}
                onChange={(event) => setClave(event.target.value)}
                aria-invalid={Boolean(error)}
                className={field}
              />
            </div>

            <AnimatePresence initial={false}>
              {error ? (
                <motion.p
                  role="alert"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden text-[14px] text-alerta"
                >
                  {error}
                </motion.p>
              ) : null}
            </AnimatePresence>

            <button type="submit" disabled={Boolean(entrando)} className={`${button({ size: "lg" })} w-full disabled:opacity-100`}>
              {entrando ? (
                <>
                  <LoaderCircle className="mr-2 size-4 shrink-0 animate-spin" aria-hidden />
                  <span className="truncate">Entrando</span>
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
              <span className="font-semibold text-tinta">¿Vendes a la emergencia?</span> Inscribe tu empresa y postúlate a las convocatorias abiertas.
            </p>
            <Link href={REGISTRO_PROVEEDOR} className={`${button({ variant: "secondary" })} mt-4`}>
              Regístrate como proveedor
            </Link>
          </div>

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
            <p className="text-[14px] text-niebla">
              Todas entran con la contraseña <span className="num font-medium text-tinta">{CLAVE_DEMO}</span>
            </p>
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
                        <span className="num hidden text-[13px] text-niebla xl:block">{account.email}</span>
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
