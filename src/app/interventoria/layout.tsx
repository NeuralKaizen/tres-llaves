import { PanelShell } from "@/components/shell/panel-shell";

const TABS = [{ href: "/interventoria", label: "Por confirmar", exact: true }];

export default function InterventoriaLayout({ children }: { children: React.ReactNode }) {
  return (
    <PanelShell role="interventoria" tabs={TABS}>
      {children}
    </PanelShell>
  );
}
