"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Activity,
  BarChart3,
  BriefcaseBusiness,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  Settings2,
  Sparkles,
  UsersRound,
  X,
} from "lucide-react";

const navigation = [
  { label: "Vue d’ensemble", href: "/dashboard", icon: LayoutDashboard },
  { label: "Prospects", href: "/prospects", icon: UsersRound },
  { label: "Propositions", href: "/propositions", icon: FileText },
  { label: "Conversations", href: "/conversations", icon: MessageCircle },
  { label: "AI Studio", href: "/studio", icon: Sparkles },
  { label: "Analytique", href: "/analytics", icon: BarChart3 },
];

const workspaceNavigation = [
  { label: "Contrats", href: "/contrats", icon: BriefcaseBusiness },
  { label: "Paramètres", href: "/settings", icon: Settings2 },
];

type AccountState = {
  name: string;
  email: string;
  workspace: string;
  authenticated: boolean;
};

export function Sidebar() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [account, setAccount] = useState<AccountState>({
    name: "Vérification du compte…",
    email: "Connexion en cours",
    workspace: "LeadPilot AI",
    authenticated: false,
  });

  useEffect(() => {
    let isMounted = true;

    async function loadAccount() {
      try {
        const { createClient } = await import("@/lib/supabase/client");
        const {
          data: { user },
          error,
        } = await createClient().auth.getUser();

        if (error) throw error;
        if (!isMounted) return;

        if (!user) {
          setAccount({
            name: "Session non ouverte",
            email: "Connectez-vous pour continuer",
            workspace: "Connexion requise",
            authenticated: false,
          });
          return;
        }

        const metadataName = user.user_metadata.full_name;
        const name =
          typeof metadataName === "string" && metadataName.trim()
            ? metadataName.trim()
            : user.email ?? "Compte LeadPilot";

        setAccount({
          name,
          email: user.email ?? "Compte connecté",
          workspace: name,
          authenticated: true,
        });
      } catch {
        if (!isMounted) return;
        setAccount({
          name: "Session indisponible",
          email: "Vérifiez votre connexion",
          workspace: "Connexion Supabase à vérifier",
          authenticated: false,
        });
      }
    }

    void loadAccount();
    return () => {
      isMounted = false;
    };
  }, []);

  function closeMenu() {
    setIsOpen(false);
  }

  const initials = account.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  function isActive(href: string) {
    return href === "/dashboard"
      ? pathname === "/dashboard"
      : pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <>
      <div className="mobile-topbar">
        <Link className="brand-lockup" href="/" onClick={closeMenu}>
          <span className="brand-mark" aria-hidden="true">
            <Activity size={19} strokeWidth={2.5} />
          </span>
          <span className="brand-name">
            LeadPilot <span>AI</span>
          </span>
        </Link>
        <button
          aria-expanded={isOpen}
          aria-label={isOpen ? "Fermer le menu" : "Ouvrir le menu"}
          className="mobile-menu-button"
          onClick={() => setIsOpen(!isOpen)}
          type="button"
        >
          {isOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {isOpen && (
        <button
          aria-label="Fermer le menu"
          className="sidebar-backdrop"
          onClick={closeMenu}
          type="button"
        />
      )}

      <aside className={`sidebar ${isOpen ? "sidebar-open" : ""}`}>
        <div className="sidebar-top">
          <Link className="brand-lockup desktop-brand" href="/" onClick={closeMenu}>
            <span className="brand-mark" aria-hidden="true">
              <Activity size={19} strokeWidth={2.5} />
            </span>
            <span>
              <span className="brand-name">
                LeadPilot <span>AI</span>
              </span>
              <span className="brand-caption">VOTRE ESPACE DE PROSPECTION</span>
            </span>
          </Link>

          <div className="workspace-switcher">
            <span className="workspace-avatar">{initials || "LP"}</span>
            <span className="workspace-label">
              <span className="workspace-title">{account.workspace}</span>
              <span className="workspace-subtitle">Espace de travail</span>
            </span>
          </div>
        </div>

        <nav aria-label="Navigation principale" className="sidebar-navigation">
          <p className="navigation-label">Espace de travail</p>
          <div className="navigation-group">
            {navigation.map(({ href, icon: Icon, label }) => (
              <Link
                aria-current={isActive(href) ? "page" : undefined}
                className={`navigation-link ${isActive(href) ? "navigation-link-active" : ""}`}
                href={href}
                key={href}
                onClick={closeMenu}
              >
                <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
                <span>{label}</span>
              </Link>
            ))}
          </div>

          <p className="navigation-label navigation-label-spaced">Gestion</p>
          <div className="navigation-group">
            {workspaceNavigation.map(({ href, icon: Icon, label }) => (
              <Link
                aria-current={isActive(href) ? "page" : undefined}
                className={`navigation-link ${isActive(href) ? "navigation-link-active" : ""}`}
                href={href}
                key={href}
                onClick={closeMenu}
              >
                <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
                <span>{label}</span>
              </Link>
            ))}
          </div>
        </nav>

        <div className="sidebar-bottom">
          <div className="setup-card">
            <div className="setup-card-icon">
              <Sparkles size={17} aria-hidden="true" />
            </div>
            <p className="setup-card-title">
              {account.authenticated ? "Votre espace est connecté" : "Connexion à vérifier"}
            </p>
            <p className="setup-card-description">
              {account.authenticated
                ? "Consultez vos paramètres et vos intégrations."
                : "Connectez-vous pour accéder à vos données Supabase."}
            </p>
            <Link
              className="setup-card-link"
              href={account.authenticated ? "/settings" : "/login"}
              onClick={closeMenu}
            >
              {account.authenticated ? "Ouvrir les paramètres" : "Se connecter"}
              <span aria-hidden="true">↗</span>
            </Link>
          </div>

          <div className="sidebar-profile">
            <span className="profile-monogram" aria-hidden="true">
              {initials || "LP"}
            </span>
            <span className="profile-copy">
              <span className="profile-name">{account.name}</span>
              <span className="profile-description">{account.email}</span>
            </span>
            {account.authenticated && (
              <Link
                aria-label="Se déconnecter"
                className="profile-logout"
                href="/logout"
                onClick={closeMenu}
              >
                <LogOut size={15} aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
