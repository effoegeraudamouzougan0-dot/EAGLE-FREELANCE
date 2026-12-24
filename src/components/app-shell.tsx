import type { ReactNode } from "react";
import { Sidebar } from "@/components/sidebar";

type AppShellProps = {
  children: ReactNode;
  preview?: boolean;
};

export function AppShell({ children, preview = false }: AppShellProps) {
  return (
    <div className="app-shell">
      <Sidebar />
      <main className="main-content">
        <header className="topbar">
          <div className="topbar-context">
            <span className="eyebrow">LEADPILOT AI</span>
            <span className="topbar-divider" aria-hidden="true" />
            <span className="topbar-page">Vue d’ensemble</span>
          </div>
          <div className="topbar-actions">
            <span className="preview-chip">
              <span className="status-dot" aria-hidden="true" />
              {preview ? "Aperçu sans données" : "Espace sécurisé"}
            </span>
            <a className="avatar-link" href="/login" aria-label="Se connecter">
              <span className="avatar-placeholder" aria-hidden="true">
                LP
              </span>
            </a>
          </div>
        </header>
        <div className="page-content">{children}</div>
      </main>
    </div>
  );
}
