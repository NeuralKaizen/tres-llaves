import { money, percent } from "@/lib/llaves";
import type { Resumen } from "@/lib/proveedor/panel";
import { dot, type Tone } from "@/lib/ui";

/**
 * Tu tope en una emergencia, de izquierda a derecha: lo que ya te giraron, lo que espera una llave, lo frenado y
 * lo que te queda para nuevas asignaciones. Si cambia (te asignan algo), la barra se mueve.
 */
export function TopeBarra({ cap, room, resumen, track = "bg-piedra" }: { cap: number; room: number; resumen: Resumen; track?: string }) {
  const parts: { id: string; label: string; value: number; tone: Tone; bar: string }[] = [
    { id: "girado", label: "Ya te giraron", value: resumen.girado, tone: "ok", bar: "bg-bosque-700" },
    { id: "espera", label: "Espera una llave", value: resumen.espera, tone: "espera", bar: "bg-maiz-400" },
    { id: "frenado", label: "Frenado", value: resumen.frenado, tone: "alerta", bar: "bg-alerta" },
    { id: "libre", label: "Te queda", value: room, tone: "neutral", bar: track },
  ];
  const total = Math.max(cap, resumen.girado + resumen.espera + resumen.frenado, 1);
  return (
    <div>
      <div className={`flex h-14 w-full overflow-hidden rounded-[18px] ${track}`} role="img" aria-label={parts.map((part) => `${part.label}: ${money(part.value)}`).join(", ")}>
        {parts.map((part, index) =>
          part.value > 0 && part.id !== "libre" ? (
            <div
              key={part.id}
              className={`h-full ${part.bar} ${index > 0 ? "border-l-2 border-white" : ""} transition-[width] duration-700`}
              style={{ width: `${(part.value / total) * 100}%` }}
            />
          ) : null,
        )}
      </div>
      <dl className="mt-6 grid grid-cols-2 gap-x-8 gap-y-6 md:grid-cols-4">
        {parts.map((part) => (
          <div key={part.id}>
            <dt className="flex items-center gap-2 text-[14px] font-medium text-niebla">
              <span className={`size-2.5 rounded-full ${dot[part.tone]} ${part.id === "libre" ? "ring-1 ring-humo ring-inset" : ""}`} aria-hidden />
              {part.label}
            </dt>
            <dd className="mt-1.5">
              <span className="num font-display text-[28px] font-semibold tracking-[-0.03em] text-tinta">{money(part.value)}</span>
              <span className="ml-2 text-[14px] text-niebla">{percent(part.value, cap)}&nbsp;%</span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
