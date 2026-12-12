import { Suspense } from "react";

import { RegistroProveedores } from "@/components/registro/proveedores";

export const metadata = { title: "Registro de proveedores" };

export default function Page() {
  return (
    <Suspense>
      <RegistroProveedores />
    </Suspense>
  );
}
