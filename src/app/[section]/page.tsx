import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  BriefcaseBusiness,
  FileText,
  MessageCircle,
  Settings2,
  Sparkles,
  UsersRound,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";

const sections = {
  analytics: {
    icon: BarChart3,
    title: "Analytique",
    description: "Les indicateurs apparaîtront à partir de vos données enregistrées.",
  },
  conversations: {
    icon: MessageCircle,
    title: "Conversations",
    description: "Vos échanges apparaîtront ici lorsque vous les aurez reliés à un prospect.",
  },
  contrats: {
    icon: BriefcaseBusiness,
    title: "Contrats",
    description: "Retrouvez ici vos contrats créés et leur état de validation.",
  },
  prospects: {
    icon: UsersRound,
    title: "Prospects",
    description: "Vos prospects réels s’afficheront ici après une détection.",
  },
  propositions: {
    icon: FileText,
    title: "Propositions",
    description: "Vos propositions générées seront enregistrées dans cet espace.",
  },
  settings: {
    icon: Settings2,
    title: "Paramètres",
    description: "Configurez votre espace et vos intégrations avant le premier lancement.",
  },
  studio: {
    icon: Sparkles,
    title: "AI Studio",
    description: "Vos créations et livrables liés aux contrats seront réunis ici.",
  },
} as const;

type SectionSlug = keyof typeof sections;

export function generateStaticParams() {
  return Object.keys(sections).map((section) => ({ section }));
}

export default async function SectionPage({
  params,
}: {
  params: { section: string };
}) {
  const sectionName = params.section;

  if (!Object.prototype.hasOwnProperty.call(sections, sectionName)) {
    return (
      <AppShell>
        <div className="section-empty-page">
          <div className="section-empty-card">
            <span className="section-empty-icon">
              <Sparkles size={20} aria-hidden="true" />
            </span>
            <p className="eyebrow">ESPACE INTROUVABLE</p>
            <h1>Cette page n’existe pas.</h1>
            <Link className="section-empty-link" href="/">
              Retour au tableau de bord
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </AppShell>
    );
  }

  const section = sections[sectionName as SectionSlug];
  const Icon = section.icon;

  return (
    <AppShell>
      <div className="section-empty-page">
        <div className="section-empty-card">
          <span className="section-empty-icon">
            <Icon size={20} aria-hidden="true" />
          </span>
          <p className="eyebrow">VOTRE ESPACE LEADPILOT</p>
          <h1>{section.title}</h1>
          <p className="section-empty-description">{section.description}</p>
          <div className="section-empty-notice">
            <span className="status-dot" aria-hidden="true" />
            <span>Aucune donnée fictive affichée.</span>
          </div>
          <Link className="section-empty-link" href="/">
            Revenir au briefing
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </AppShell>
  );
}
