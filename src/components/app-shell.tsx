"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sidebar } from "@/components/sidebar";

type AppShellProps = {
  children: ReactNode;
  preview?: boolean;
};

const pageTitles: Record<string, string> = {
  "/dashboard": "Vue d’ensemble",
  "/prospects": "Prospects",
  "/propositions": "Propositions",
  "/conversations": "Conversations",
  "/studio": "AI Studio",
  "/analytics": "Analytique",
  "/contrats": "Contrats",
  "/settings": "Paramètres",
};

export function AppShell({ children, preview = false }: AppShellProps) {
  const pathname = usePathname();
  const pageTitle = pageTitles[pathname] ?? "Espace de travail";

  return (
    <div className="app-shell">
      <Sidebar />
      <main className="main-content">
        <header className="topbar">
          <div className="topbar-context">
            <span className="eyebrow">LEADPILOT AI</span>
            <span className="topbar-divider" aria-hidden="true" />
            <span className="topbar-page">{pageTitle}</span>
          </div>
          <div className="topbar-actions">
            <span className="preview-chip">
              <span className="status-dot" aria-hidden="true" />
              {preview ? "Aperçu sans données" : "Espace sécurisé"}
            </span>
            <Link className="avatar-link" href="/settings" aria-label="Ouvrir les paramètres">
              <span className="avatar-placeholder" aria-hidden="true">
                LP
              </span>
            </Link>
          </div>
        </header>
        <div className="page-content">{children}</div>
      </main>
    </div>
  );
}
