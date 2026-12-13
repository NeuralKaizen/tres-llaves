import { PanelShell } from "@/components/shell/panel-shell";

// El menú de este panel se arma en src/lib/menus.ts, según la cuenta que entró.
export default function InterventoriaLayout({ children }: { children: React.ReactNode }) {
  return <PanelShell role="interventoria">{children}</PanelShell>;
}
