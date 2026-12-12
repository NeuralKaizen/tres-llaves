import { PanelShell } from "@/components/shell/panel-shell";

const TABS = [
  { href: "/proveedor", label: "Hoy", exact: true },
  { href: "/proveedor/convocatorias", label: "Convocatorias" },
  { href: "/proveedor/postulaciones", label: "Mis postulaciones" },
  { href: "/proveedor/entregas", label: "Entregas y facturas" },
  { href: "/proveedor/obra", label: "Bitácora de obra" },
  { href: "/proveedor/empresa", label: "Mi empresa" },
];

export default function ProveedorLayout({ children }: { children: React.ReactNode }) {
  return (
    <PanelShell role="proveedor" tabs={TABS}>
      {children}
    </PanelShell>
  );
}
