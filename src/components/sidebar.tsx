"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Activity,
  BarChart3,
  BriefcaseBusiness,
  ChevronDown,
  Command,
  FileText,
  LayoutDashboard,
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

export function Sidebar() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);

  function closeMenu() {
    setIsOpen(false);
  }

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

          <button className="workspace-switcher" type="button" disabled>
            <span className="workspace-avatar">L</span>
            <span className="workspace-label">
              <span className="workspace-title">Mon espace</span>
              <span className="workspace-subtitle">Cotonou, Bénin</span>
            </span>
            <ChevronDown size={15} aria-hidden="true" />
          </button>

          <button className="sidebar-search" type="button" disabled>
            <span className="search-icon">
              <Command size={14} aria-hidden="true" />
            </span>
            <span>Recherche</span>
            <kbd>⌘ K</kbd>
          </button>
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
                {href === "/prospects" && (
                  <span className="navigation-soon" aria-label="Les données seront affichées ici">
                    —
                  </span>
                )}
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
            <p className="setup-card-title">Tout commence ici</p>
            <p className="setup-card-description">
              Connectez votre espace Supabase pour afficher vos données réelles.
            </p>
            <Link className="setup-card-link" href="/login" onClick={closeMenu}>
              Configurer mon accès
              <span aria-hidden="true">↗</span>
            </Link>
          </div>

          <div className="sidebar-profile">
            <span className="profile-monogram" aria-hidden="true">
              LP
            </span>
            <span className="profile-copy">
              <span className="profile-name">Votre compte</span>
              <span className="profile-description">Non connecté</span>
            </span>
            <span className="profile-more" aria-hidden="true">
              ···
            </span>
          </div>
        </div>
      </aside>
    </>
  );
}
