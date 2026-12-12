"use client";

import { Check, FileText, FileUp, Sparkles } from "lucide-react";
import type { ReactNode } from "react";

import { shortDate, type Reading } from "@/lib/proveedores";
import { button, chip } from "@/lib/ui";

import { FieldError, StepHeading } from "./parts";

export type DocKind = "camara" | "rut";
export type DocFile = { name: string; read: boolean } | null;
export type Docs = Record<DocKind, DocFile>;

const DOCS: { kind: DocKind; title: string; hint: string }[] = [
  { kind: "camara", title: "Certificado de cámara de comercio", hint: "Expedido hace menos de 30 días" },
  { kind: "rut", title: "RUT", hint: "Registro único tributario de la DIAN" },
];

export function StepDocuments({
  docs,
  reading,
  name,
  founded,
  error,
  focus,
  onFile,
  onSample,
}: {
  docs: Docs;
  reading: Reading | null;
  name: string;
  founded: string | null;
  error?: string;
  focus: boolean;
  onFile: (kind: DocKind, fileName: string) => void;
  onSample: () => void;
}) {
  const camara = docs.camara;
  const rut = docs.rut;

  return (
    <div>
      <StepHeading step={2} focus={focus} title="Sube la cámara de comercio y el RUT">
        Los leemos para no tener que copiar a mano lo que ya dicen. Sirven en PDF o en foto.
      </StepHeading>

      <div className="mt-7 grid gap-3 sm:grid-cols-2">
        {DOCS.map((doc) => {
          const file = docs[doc.kind];
          return (
            <label
              key={doc.kind}
              className={`group flex cursor-pointer flex-col rounded-[22px] p-5 transition-colors duration-300 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-maiz-400 ${
                file
                  ? "bg-bosque-50/70 ring-1 ring-bosque-200 ring-inset"
                  : `border-[1.5px] border-dashed bg-white hover:border-bosque-200 hover:bg-papel/60 ${error ? "border-alerta/50" : "border-linea"}`
              }`}
            >
              <input
                type="file"
                accept="application/pdf,image/*"
                className="sr-only"
                onChange={(event) => {
                  const picked = event.target.files?.[0];
                  if (picked) onFile(doc.kind, picked.name);
                  event.target.value = "";
                }}
              />
              <span className="flex items-start justify-between gap-3">
                <span
                  className={`grid size-11 shrink-0 place-items-center rounded-2xl ${file ? "bg-bosque-800 text-maiz-400" : "bg-bosque-50 text-bosque-800"}`}
                >
                  {file ? <FileText className="size-5" aria-hidden /> : <FileUp className="size-5" aria-hidden />}
                </span>
                {file ? (
                  <span className={chip(file.read ? "ok" : "neutral")}>
                    {file.read ? <Check className="size-3.5" strokeWidth={2.6} aria-hidden /> : null}
                    {file.read ? "Leído" : "Leyendo…"}
                  </span>
                ) : null}
              </span>
              <span className="mt-4 text-[15.5px] font-semibold text-tinta">{doc.title}</span>
              {file ? (
                <span className="mt-1 truncate text-[13.5px] text-bosque-700">
                  {file.name} <span className="text-niebla">· Cambiar</span>
                </span>
              ) : (
                <span className="mt-1 text-[13.5px] text-niebla">
                  {doc.hint}. <span className="font-semibold text-bosque-700">Elegir archivo</span>
                </span>
              )}
            </label>
          );
        })}
      </div>
      <FieldError id="docs-error">{error}</FieldError>

      {!camara || !rut ? (
        <button type="button" onClick={onSample} className={`${button({ variant: "ghost", size: "sm" })} mt-3 -ml-4`}>
          Usar documentos de ejemplo
        </button>
      ) : null}

      <section aria-labelledby="lectura" className="mt-7 rounded-[22px] bg-papel/70 p-5 ring-1 ring-linea ring-inset sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 id="lectura" className="flex items-center gap-2 text-[15px] font-semibold text-tinta">
            <span className="grid size-8 place-items-center rounded-xl bg-maiz-100 text-maiz-800">
              <Sparkles className="size-4" aria-hidden />
            </span>
            Leído con IA
          </h3>
          <span className="text-[12.5px] text-niebla">Lectura simulada en el prototipo</span>
        </div>
        <dl className="mt-5 grid gap-x-6 gap-y-4 sm:grid-cols-2" aria-live="polite">
          <Field label="Razón social" doc={camara}>
            {name}
          </Field>
          <Field label="Matrícula mercantil" doc={camara}>
            {reading ? (
              <>
                <span className="num">{reading.matricula}</span>
                {founded ? <span className="block text-[13px] font-normal text-niebla">desde el {shortDate(founded)}</span> : null}
              </>
            ) : null}
          </Field>
          <Field label="Representante legal" doc={camara}>
            {reading?.legalRep}
          </Field>
          <Field label="Actividad CIIU" doc={rut}>
            {reading ? (
              <>
                <span className="num">{reading.ciiu}</span> · {reading.activity}
              </>
            ) : null}
          </Field>
        </dl>
      </section>
    </div>
  );
}

function Field({ label, doc, children }: { label: string; doc: DocFile; children: ReactNode }) {
  return (
    <div>
      <dt className="text-[12.5px] text-niebla">{label}</dt>
      <dd className="mt-1 text-[14.5px] leading-snug font-medium text-tinta">
        {!doc ? (
          <span className="font-normal text-niebla/70">Falta el documento</span>
        ) : !doc.read ? (
          <>
            <span aria-hidden className="block h-4 w-3/4 animate-pulse rounded-full bg-linea" />
            <span className="sr-only">Leyendo…</span>
          </>
        ) : (
          <span className="block animate-aparece">{children}</span>
        )}
      </dd>
    </div>
  );
}
