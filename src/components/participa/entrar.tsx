"use client";

import { ArrowRight, ArrowUpRight, Building2, LogIn, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

import { PageIntro } from "@/components/base/seccion";
import { CLAVE_MINIMA, ingresar, registrar, usuarioDe } from "@/lib/acceso";
import { ACCOUNTS, PERFILES, PERFIL_ORDER, findAccount, perfilDe, type Account } from "@/lib/cuentas";
import { resetDemo, signIn, signOut, type Session } from "@/lib/demo";
import { useSession } from "@/lib/flujos";
import { button, card, field, fieldLabel, rows } from "@/lib/ui";
import { providersOf } from "@/lib/vista";

/** A dónde cae cada cuenta al entrar: el panel de su perfil. El ordenador del gasto, a su bandeja de firmas. */
const homeOf = (account: Account) => account.home ?? PERFILES[perfilDe(account)].home;

/** Los que no manejan plata no necesitan cuenta: confirman con un código o miran lo público. */
const SIN_CUENTA = [
  {
    who: "Quien recibe",
    what: "La junta o la alcaldía confirma lo que llegó con el código de seis números de la entrega.",
    href: "/confirmar",
    action: "Confirmar una entrega",
  },
  {
    who: "Ciudadanía y órganos de control",
    what: "La plata, los pagos, los precios y los frenados de cada emergencia son públicos, con su folio.",
    href: "/emergencias/terremoto-2026",
    action: "Ver una emergencia",
  },
];

/** Solo rutas internas: evita que `siguiente` mande a otro sitio. */
const safeNext = (value: string | null) => (value && value.startsWith("/") && !value.startsWith("//") ? value : null);

/** Un campo del formulario con su etiqueta y su error. */
function Campo({
  id,
  label,
  error,
  ...input
}: { id: string; label: string; error?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label htmlFor={id} className={fieldLabel}>
        {label}
      </label>
      <input id={id} className={field} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} {...input} />
      {error ? (
        <p id={`${id}-error`} className="mt-2 text-[14px] text-alerta">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Entrar con usuario y contraseña: el correo de una cuenta de la demo o el NIT de una empresa inscrita. */
function Ingreso({ onEnter }: { onEnter: (session: Session, account: Account) => void }) {
  const { demo } = useSession();
  const [usuario, setUsuario] = useState("");
  const [clave, setClave] = useState("");
  const [error, setError] = useState<{ campo: "usuario" | "clave"; text: string } | null>(null);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const result = ingresar(usuario, clave, providersOf(demo));
    if (!result.ok) return setError({ campo: result.campo, text: result.error });
    onEnter(result.session, result.account);
  };
  return (
    <form onSubmit={submit} noValidate className={`${card} p-8`} aria-labelledby="ingreso-titulo">
      <h2 id="ingreso-titulo" className="flex items-center gap-2.5 font-display text-[26px] font-semibold tracking-[-0.03em] text-tinta">
        <LogIn className="size-6" aria-hidden />
        Entra con tu cuenta
      </h2>
      <p className="mt-2 text-[15px] leading-snug text-niebla">Tu correo o, si eres proveedor, el NIT de tu empresa.</p>
      <div className="mt-7 space-y-5">
        <Campo
          id="usuario"
          label="Correo o NIT"
          autoComplete="username"
          value={usuario}
          onChange={(event) => {
            setUsuario(event.target.value);
            setError(null);
          }}
          placeholder="coordinacion@tresllaves.demo"
          error={error?.campo === "usuario" ? error.text : undefined}
        />
        <Campo
          id="clave"
          label="Contraseña"
          type="password"
          autoComplete="current-password"
          value={clave}
          onChange={(event) => {
            setClave(event.target.value);
            setError(null);
          }}
          error={error?.campo === "clave" ? error.text : undefined}
        />
      </div>
      <button type="submit" className={`${button()} mt-7 w-full`}>
        Entrar
        <ArrowRight className="size-4" aria-hidden />
      </button>
      <p className="mt-4 text-[13.5px] leading-snug text-niebla">Demo: cualquier contraseña de {CLAVE_MINIMA} caracteres o más sirve y no se guarda.</p>
    </form>
  );
}

/**
 * El registro de un proveedor: NIT, correo y contraseña. Después la inscripción consulta el NIT en vivo (RUES,
 * SECOP, Procuraduría, Contaduría y Contraloría) y le pone su tope: eso pasa en /proveedor/empresa.
 */
function RegistroProveedor({ onRegistered }: { onRegistered: (nit: string) => void }) {
  const { demo } = useSession();
  const [nit, setNit] = useState("");
  const [correo, setCorreo] = useState("");
  const [clave, setClave] = useState("");
  const [error, setError] = useState<{ campo: "nit" | "correo" | "clave"; text: string } | null>(null);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const result = registrar(nit, correo, clave, providersOf(demo));
    if (!result.ok) return setError({ campo: result.campo, text: result.error });
    onRegistered(result.nit);
  };
  const limpiar = () => setError(null);
  return (
    <form onSubmit={submit} noValidate className="rounded-[24px] bg-noche p-8 text-white" aria-labelledby="registro-titulo">
      <h2 id="registro-titulo" className="flex items-center gap-2.5 font-display text-[26px] font-semibold tracking-[-0.03em]">
        <Building2 className="size-6" aria-hidden />
        ¿Vendes a la emergencia? Regístrate
      </h2>
      <p className="mt-2 text-[15px] leading-snug text-white/65">
        Con el NIT basta: la plataforma consulta tu empresa en el RUES, SECOP, la Procuraduría, la Contaduría y la Contraloría, y te dice si puedes
        ser proveedor y con qué tope.
      </p>
      <div className="mt-7 space-y-5 [&_input]:bg-white [&_label]:text-white [&_p[id$=-error]]:text-[#f6b4aa]">
        <Campo
          id="registro-nit"
          label="NIT con dígito de verificación"
          inputMode="numeric"
          value={nit}
          onChange={(event) => {
            setNit(event.target.value);
            limpiar();
          }}
          placeholder="900.214.733-2"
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
            limpiar();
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
            limpiar();
          }}
          error={error?.campo === "clave" ? error.text : undefined}
        />
      </div>
      <button type="submit" className={`${button({ variant: "secondary" })} mt-7 w-full`}>
        Registrar y revisar mi empresa
        <ArrowRight className="size-4" aria-hidden />
      </button>
      <p className="mt-4 text-[13.5px] leading-snug text-white/55">
        Para probar: 900.214.733-2 (una empresa de ejemplo con años) o un NIT real, que se consulta en vivo con Croma.
      </p>
    </form>
  );
}

/** Entrar con una cuenta de ejemplo. Con `?cuenta=` entra de una y sigue a `siguiente` o al panel. */
export function Entrar() {
  const router = useRouter();
  const params = useSearchParams();
  const { account: current } = useSession();
  const [reset, setReset] = useState(false);
  const next = safeNext(params.get("siguiente"));

  const enter = (account: Account) => {
    signIn({ account: account.id, ...(account.nit ? { nit: account.nit } : {}) });
    router.push(next ?? homeOf(account));
  };
  const enterWith = (session: Session, account: Account) => {
    signIn(session);
    router.push(next ?? homeOf(account));
  };
  // Una empresa que se registra entra como empresa nueva con su NIT y sigue a su expediente de inscripción.
  const registered = (nit: string) => {
    signIn({ account: "empresa-nueva", nit });
    router.push("/proveedor/empresa");
  };

  const preset = params.get("cuenta");
  useEffect(() => {
    const account = preset ? findAccount(preset) : undefined;
    if (!account) return;
    signIn({ account: account.id, ...(account.nit ? { nit: account.nit } : {}) });
    router.replace(next ?? homeOf(account));
  }, [preset, next, router]);

  return (
    <>
      <PageIntro
        title="Entra a tu panel"
        lead="Coordinación, quien compra, el ordenador del gasto, los proveedores y la interventoría trabajan con cuenta. Las empresas que quieren vender a la emergencia se registran con su NIT."
        aside={
          current ? (
            <div className="text-right">
              <p className="text-[14px] text-niebla">Entraste como</p>
              <p className="mt-1 text-[17px] font-semibold text-tinta">{current.name}</p>
              <div className="mt-4 flex justify-end gap-2">
                <button type="button" onClick={() => router.push(homeOf(current))} className={button({ size: "sm" })}>
                  Ir a mi panel
                </button>
                <button type="button" onClick={() => signOut()} className={button({ variant: "secondary", size: "sm" })}>
                  Salir
                </button>
              </div>
            </div>
          ) : undefined
        }
      />
      <div className="grid gap-8 lg:grid-cols-2">
        <Ingreso onEnter={enterWith} />
        <RegistroProveedor onRegistered={registered} />
      </div>
      <div className="mt-16 border-t border-linea pt-12">
        <h2 className="font-display text-[30px] font-semibold tracking-[-0.03em] text-tinta">O entra con un perfil de la demo</h2>
        <p className="mt-2 max-w-[40rem] text-[15.5px] leading-snug text-niebla">
          Para el jurado y para probar: un clic y entras. Debajo de cada cuenta está su usuario, por si prefieres escribirlo arriba.
        </p>
      </div>
      <div className="mt-10 grid gap-x-12 gap-y-14 md:grid-cols-2">
        {PERFIL_ORDER.map((perfil) => (
          <section key={perfil} aria-labelledby={`${perfil}-titulo`}>
            <h2 id={`${perfil}-titulo`} className="font-display text-[30px] font-semibold tracking-[-0.03em] text-tinta">
              {PERFILES[perfil].name}
            </h2>
            <p className="mt-2 text-[15.5px] leading-snug text-niebla">{PERFILES[perfil].question}</p>
            <ul className={`${rows} mt-6`}>
              {ACCOUNTS.filter((account) => perfilDe(account) === perfil).map((account) => (
                <li key={account.id}>
                  <button type="button" onClick={() => enter(account)} className="group flex w-full items-center justify-between gap-5 py-5 text-left">
                    <span>
                      <span className="block text-[17px] font-semibold text-tinta">{account.name}</span>
                      <span className="mt-1 block text-[14px] leading-snug text-niebla">{account.detail}</span>
                      <span className="num mt-1.5 block font-mono text-[12.5px] text-niebla">Usuario: {usuarioDe(account)}</span>
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1.5 text-[14px] font-semibold text-tinta">
                      {current?.id === account.id ? "Tu cuenta" : "Entrar"}
                      <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <section aria-labelledby="sin-cuenta-titulo" className="mt-16 border-t border-linea pt-12">
        <h2 id="sin-cuenta-titulo" className="font-display text-[30px] font-semibold tracking-[-0.03em] text-tinta">
          Sin cuenta
        </h2>
        <p className="mt-2 max-w-[40rem] text-[15.5px] leading-snug text-niebla">
          Los que manejan la plata entran con su perfil. Los que la vigilan no necesitan permiso.
        </p>
        <ul className={`${rows} mt-6 md:grid md:grid-cols-2 md:gap-x-12 md:divide-y-0`}>
          {SIN_CUENTA.map((item) => (
            <li key={item.href}>
              <Link href={item.href} className="group flex items-center justify-between gap-5 py-5">
                <span>
                  <span className="block text-[17px] font-semibold text-tinta">{item.who}</span>
                  <span className="mt-1 block text-[14px] leading-snug text-niebla">{item.what}</span>
                </span>
                <span className="inline-flex shrink-0 items-center gap-1.5 text-[14px] font-semibold text-tinta">
                  {item.action}
                  <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <div className="mt-16 mb-6 flex flex-wrap items-center justify-between gap-6 rounded-[24px] bg-piedra px-8 py-7">
        <div>
          <p className="text-[16px] font-semibold text-tinta">{reset ? "La demo volvió a los datos de ejemplo" : "¿Vas a presentar la demo?"}</p>
          <p className="mt-1 text-[14.5px] text-niebla">
            {reset
              ? "Se borró lo que se hizo en este navegador. Tu sesión sigue abierta."
              : "Lo que se hace en la demo se guarda en este navegador. Puedes volver a los datos de ejemplo cuando quieras."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            resetDemo();
            setReset(true);
          }}
          className={button({ variant: "secondary" })}
        >
          <RotateCcw className="size-4" aria-hidden />
          Volver a los datos de ejemplo
        </button>
      </div>
    </>
  );
}
