"use client";

// Lo único que se puede hacer desde un folio: girar tu propia llave. El ejecutor firma la orden; el proveedor
// sube o corrige su factura. Nadie libera un pago frenado: lo corrige quien tiene el documento que no cuadra.

import { KeyRound, Upload } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";

import { CheckList } from "@/components/base/llaves";
import { HOY } from "@/lib/datos";
import { useDemo } from "@/lib/demo";
import { aprobarCupo, registrarFactura } from "@/lib/flujos";
import { KEYS, money, number, pesos } from "@/lib/llaves";
import { cerrar, juntaDe, minuscula, proveedorDe, turnoDe } from "@/lib/portal/modelo";
import { ejemplosDeFactura, facturaDe, revisarPorParte, type FacturaInput } from "@/lib/proveedor/facturas";
import { worst } from "@/lib/revisiones";
import { button, field, fieldLabel } from "@/lib/ui";
import { allPagos, type Pago } from "@/lib/vista";

import { Turno } from "./folio";
import { usePortal } from "./shell";

/** Lo que te toca, con el mismo color que el turno: maíz si espera tu firma o tu factura, rojo si la frenaron. */
function Caja({ title, tone = "espera", children }: { title: string; tone?: "espera" | "alerta"; children: ReactNode }) {
  return (
    <section className={`rounded-[18px] p-4 ${tone === "alerta" ? "bg-alerta-50" : "bg-maiz-50"}`}>
      <h3 className="text-[15px] font-semibold text-tinta">{title}</h3>
      <div className="mt-1.5">{children}</div>
    </section>
  );
}

/** Lo que pasó después de actuar, con el mismo verbo del botón. */
function Hecho({ children, tone = "ok" }: { children: ReactNode; tone?: "ok" | "alerta" }) {
  return (
    <p role="status" className={`rounded-[16px] px-4 py-3 text-[14px] leading-[1.45] font-medium ${tone === "ok" ? "bg-bosque-50 text-bosque-800" : "bg-alerta-50 text-alerta"}`}>
      {children}
    </p>
  );
}

/** Qué pasa si firmas, dicho antes de firmar. */
export function siFirmas(pago: Pago) {
  const listas = KEYS.filter((key) => key.id !== "cupo" && pago.keys[key.id].state === "girada").map((key) => key.name);
  if (listas.length === 2) return `${listas.join(" y ")} ya giraron. Con tu firma, la caja revisa todo otra vez y paga.`;
  if (pago.keys.datos.state !== "girada") return `Con tu firma gira la llave de Cupo. Después le toca a ${proveedorDe(pago)} facturar.`;
  return `Con tu firma gira la llave de Cupo. Después falta que ${minuscula(juntaDe(pago))} confirme lo que llegó.`;
}

/** Lo que pasó al firmar, con el mismo verbo del botón y lo que sigue. */
export function despuesDeFirmar(pago: Pago): { tone: "ok" | "alerta"; text: string } {
  if (pago.phase === "pagada")
    return { tone: "ok", text: `Firmaste la orden. ${cerrar(`Con las tres llaves giradas, la caja le pagó ${money(pago.entrega.amount)} a ${proveedorDe(pago)}`)}` };
  if (pago.phase === "frenada") return { tone: "alerta", text: "Firmaste la orden, pero la revisión de antes de girar la frenó. Mira sus revisiones abajo." };
  if (pago.keys.datos.state !== "girada") return { tone: "ok", text: `Firmaste la orden. Giró la llave de Cupo y ahora le toca a ${proveedorDe(pago)} facturar.` };
  return { tone: "ok", text: `Firmaste la orden. Giró la llave de Cupo y ahora falta que ${minuscula(juntaDe(pago))} confirme lo que llegó.` };
}


/** Firmar la orden: el botón ancho del recibo y, debajo, qué pasa si firmas. Después, qué pasó. */
export function FirmarOrden({ pago, onFirmado, children }: { pago: Pago; onFirmado?: () => void; children?: ReactNode }) {
  const { cuenta } = usePortal();
  const [hecho, setHecho] = useState<"ok" | "no" | null>(null);
  if (hecho === "ok") {
    const { tone, text } = despuesDeFirmar(pago);
    return (
      <div className="space-y-3">
        <Hecho tone={tone}>{text}</Hecho>
        {children}
      </div>
    );
  }
  return (
    <div>
      <button
        type="button"
        onClick={() => {
          const ok = aprobarCupo(pago, { name: cuenta.name, firma: true });
          setHecho(ok ? "ok" : "no");
          if (ok) onFirmado?.();
        }}
        className={`${button({ variant: "go", size: "md" })} w-full`}
      >
        <KeyRound className="size-4" aria-hidden />
        Firmar la orden
      </button>
      {hecho === "no" ? <p className="mt-2.5 text-center text-[13px] text-alerta">No se pudo firmar: quien eligió la oferta no puede firmar su propia orden.</p> : null}
      <p className="mt-2.5 text-center text-[13px] leading-[1.45] text-niebla">{siFirmas(pago)}</p>
    </div>
  );
}

interface Form {
  number: string;
  qty: string;
  unitPrice: string;
}

function SubirFactura({ pago }: { pago: Pago }) {
  const { view, nit } = usePortal();
  const demo = useDemo();
  const provider = view.providers.find((item) => item.nit === nit);
  const todos = allPagos(demo);
  const frenada = pago.keys.datos.state === "frenada";
  const [form, setForm] = useState<Form>({ number: "", qty: String(pago.entrega.qty), unitPrice: String(pago.asignacion.unitPrice) });
  const [hecho, setHecho] = useState<{ number: string; ok: boolean } | null>(null);

  const input: FacturaInput = { number: form.number, date: HOY, qty: Number(form.qty) || 0, unitPrice: Number(form.unitPrice) || 0 };
  const ready = form.number.trim().length > 0 && input.qty > 0 && input.unitPrice > 0;
  const checks = ready ? revisarPorParte(input, pago, provider, todos).map((item) => item.check) : [];
  const ejemplos = ejemplosDeFactura(pago, provider, todos);

  if (hecho?.ok) return <Hecho>Subiste la factura {hecho.number}. Giró la llave de Datos y ahora falta que la junta confirme lo que llegó.</Hecho>;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!ready || !provider) return;
    const invoice = facturaDe(input);
    registrarFactura(pago, invoice, checks, provider.name);
    setHecho({ number: invoice.number, ok: worst(checks) === "girada" });
  };

  return (
    <Caja title={frenada ? "Te toca corregir la factura" : "Te toca subir la factura"} tone={frenada ? "alerta" : "espera"}>
      {hecho ? (
        <div className="mb-3">
          <Hecho tone="alerta">Subiste la factura {hecho.number}, pero no cuadra con la orden: la llave de Datos quedó frenada. Corrígela y súbela otra vez.</Hecho>
        </div>
      ) : null}
      <p className="text-[14.5px] leading-relaxed text-tinta/75">
        La orden dice {number(pago.entrega.qty)} {pago.asignacion.unit} a {pesos(pago.asignacion.unitPrice)}. La factura tiene que cobrar eso mismo.
      </p>
      <form onSubmit={submit} className="mt-4 space-y-3">
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block">
            <span className={fieldLabel}>Número</span>
            <input className={field} value={form.number} onChange={(event) => setForm({ ...form, number: event.target.value })} placeholder="FE-3051" />
          </label>
          <label className="block">
            <span className={fieldLabel}>Cantidad</span>
            <input className={`${field} num`} inputMode="numeric" value={form.qty} onChange={(event) => setForm({ ...form, qty: event.target.value.replace(/\D/g, "") })} />
          </label>
          <label className="block">
            <span className={fieldLabel}>Precio por unidad</span>
            <input
              className={`${field} num`}
              inputMode="numeric"
              value={form.unitPrice}
              onChange={(event) => setForm({ ...form, unitPrice: event.target.value.replace(/\D/g, "") })}
            />
          </label>
        </div>
        <p className="text-[13.5px] text-niebla">
          Para probar:{" "}
          {ejemplos.map((ejemplo, index) => (
            <span key={ejemplo.id}>
              {index > 0 ? ", " : ""}
              <button
                type="button"
                onClick={() => setForm({ number: ejemplo.input.number, qty: String(ejemplo.input.qty), unitPrice: String(ejemplo.input.unitPrice) })}
                className="font-medium text-tinta underline decoration-linea underline-offset-4 hover:decoration-tinta"
              >
                una {ejemplo.label}
              </button>
            </span>
          ))}
          . La DIAN está simulada.
        </p>
        {checks.length > 0 ? (
          <div className="rounded-[16px] bg-white p-4">
            <CheckList checks={checks} />
          </div>
        ) : null}
        <button type="submit" disabled={!ready || !provider} className={button({ variant: "go", size: "sm" })}>
          <Upload className="size-4" aria-hidden />
          {frenada ? "Subir la factura corregida" : "Subir la factura"}
        </button>
      </form>
    </Caja>
  );
}

/** La acción del folio para quien lo mira, si le toca; si no, a quién le toca. En una emergencia cerrada no hay
 * acciones. */
export function AccionFolio({ pago }: { pago: Pago }) {
  const { cuenta, cerrada } = usePortal();
  // El turno de cuando se abrió el folio: después de actuar, el turno pasa a otro, pero el aviso de lo que
  // hiciste se queda a la vista.
  const [turno] = useState(() => turnoDe(pago));
  if (!cerrada && !pago.rejected) {
    // Solo el ordenador del gasto firma. Quien eligió la oferta ve a quién le toca.
    if (cuenta.rol === "ejecutor" && cuenta.firma && turno === "ejecutor") return <FirmarOrden key={pago.entrega.id} pago={pago} />;
    if (cuenta.rol === "proveedor" && turno === "proveedor") return <SubirFactura key={pago.entrega.id} pago={pago} />;
  }
  return <Turno pago={pago} />;
}
