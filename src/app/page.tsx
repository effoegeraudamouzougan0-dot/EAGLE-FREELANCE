import Link from "next/link";
import { ArrowRight, Check, Radar, ShieldCheck, Zap } from "lucide-react";

export default function LandingPage() {
  return (
    <main className="landing-page">
      <nav className="landing-nav" aria-label="Navigation principale">
        <Link className="landing-brand" href="/">
          <span className="brand-mark">
            <Radar size={19} strokeWidth={2.4} />
          </span>
          <span className="brand-name">LeadPilot <span>AI</span></span>
        </Link>
        <div className="landing-nav-links">
          <a href="#fonctionnalites">Fonctionnalités</a>
          <a href="#tarifs">Tarifs</a>
          <a href="#faq">FAQ</a>
        </div>
        <div className="landing-nav-actions">
          <Link className="landing-login" href="/login">Se connecter</Link>
          <Link className="landing-primary" href="/register">
            Commencer <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>
      </nav>

      <section className="landing-hero">
        <div className="landing-orb landing-orb-one" />
        <div className="landing-orb landing-orb-two" />
        <div className="landing-hero-copy">
          <div className="landing-kicker">
            <span className="status-dot" />
            Prospection locale assistée par IA
          </div>
          <h1>
            Trouvez les entreprises
            <span>prêtes à investir.</span>
          </h1>
          <p>
            LeadPilot détecte les opportunités réelles autour de vous,
            prépare vos propositions et vous accompagne jusqu’au paiement.
          </p>
          <div className="landing-hero-actions">
            <Link className="landing-primary landing-primary-large" href="/register">
              Commencer gratuitement
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
            <Link className="landing-secondary" href="/login">Voir mon espace</Link>
          </div>
          <p className="landing-reassurance">
            <ShieldCheck size={14} aria-hidden="true" />
            Données réelles · Envoi humain · Paiement vérifié
          </p>
        </div>

        <div className="landing-preview" aria-label="Aperçu du tableau de bord">
          <div className="landing-preview-top">
            <span className="landing-preview-dots"><i /><i /><i /></span>
            <span>leadpilot.app/dashboard</span>
          </div>
          <div className="landing-preview-body">
            <aside>
              <span className="preview-brand">LP</span>
              <span className="preview-nav active" />
              <span className="preview-nav" />
              <span className="preview-nav" />
              <span className="preview-nav" />
            </aside>
            <div className="preview-main">
              <div className="preview-heading">
                <div>
                  <span>VOTRE BRIEFING</span>
                  <strong>Bonjour, bienvenue.</strong>
                </div>
                <span className="preview-chip">Donnees réelles</span>
              </div>
              <div className="preview-metrics">
                <div><span>Prospects</span><strong>—</strong></div>
                <div><span>Budget estimé</span><strong>— FCFA</strong></div>
                <div><span>Validés</span><strong>—</strong></div>
              </div>
              <div className="preview-chart">
                <div className="preview-chart-bars">
                  {[34, 48, 42, 68, 57, 78, 64, 86].map((height, index) => (
                    <i key={index} style={{ height: `${height}%` }} />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="landing-proof" aria-label="Avantages principaux">
        <span>DÉTECTION LOCALE</span>
        <span>PROPOSITIONS IA</span>
        <span>CONTRATS SÉCURISÉS</span>
        <span>MOBILE MONEY</span>
      </section>

      <section className="landing-section" id="fonctionnalites">
        <p className="landing-section-kicker">COMMENT LEADPILOT VOUS AIDE</p>
        <h2>De l’opportunité au livrable, <span>sans improviser.</span></h2>
        <div className="landing-feature-grid">
          <article>
            <span className="landing-feature-icon"><Radar size={20} /></span>
            <h3>Détection réelle</h3>
            <p>Repérez les entreprises locales selon les données disponibles et un score transparent.</p>
            <span className="landing-feature-number">01</span>
          </article>
          <article>
            <span className="landing-feature-icon"><Zap size={20} /></span>
            <h3>Propositions prêtes à envoyer</h3>
            <p>Générez un message personnalisé, relisez-le puis envoyez-le vous-même.</p>
            <span className="landing-feature-number">02</span>
          </article>
          <article>
            <span className="landing-feature-icon"><ShieldCheck size={20} /></span>
            <h3>Contrats et paiements vérifiés</h3>
            <p>Suivez la validation client puis l’acompte via FedaPay, sans passer à côté du vrai statut.</p>
            <span className="landing-feature-number">03</span>
          </article>
        </div>
      </section>

      <section className="landing-section landing-pricing" id="tarifs">
        <p className="landing-section-kicker">TARIFS SIMPLES</p>
        <h2>Commencez petit. <span>Grandissez à votre rythme.</span></h2>
        <div className="landing-pricing-grid">
          <article>
            <p>Essentiel</p>
            <strong>0 FCFA</strong>
            <span>Découverte gratuite</span>
            <ul>
              <li><Check size={14} /> Tableau de bord</li>
              <li><Check size={14} /> Prospects réels</li>
            </ul>
          </article>
          <article className="landing-price-featured">
            <p>Professionnel</p>
            <strong>Sur demande</strong>
            <span>Adapté à votre activité</span>
            <ul>
              <li><Check size={14} /> Détection avancée</li>
              <li><Check size={14} /> Contrats et paiements</li>
              <li><Check size={14} /> AI Studio</li>
            </ul>
          </article>
        </div>
      </section>

      <section className="landing-faq" id="faq">
        <h2>Questions fréquentes</h2>
        <details>
          <summary>LeadPilot envoie-t-il les messages tout seul ?</summary>
          <p>Non. LeadPilot prépare les propositions. Vous les relisez puis les envoyez vous-même.</p>
        </details>
        <details>
          <summary>Puis-je commencer sans clé API ?</summary>
          <p>Oui, l’interface reste utilisable. L’étape de détection vous indiquera clairement les clés à configurer.</p>
        </details>
      </section>

      <footer className="landing-footer">
        <div>
          <Link className="landing-brand" href="/">
            <span className="brand-mark"><Radar size={19} /></span>
            <span className="brand-name">LeadPilot <span>AI</span></span>
          </Link>
          <p>Prospection locale pour les professionnels au Bénin.</p>
        </div>
        <div className="landing-footer-links">
          <Link href="/politique-de-confidentialite">Confidentialité</Link>
          <Link href="/conditions-d-utilisation">Conditions</Link>
        </div>
      </footer>
    </main>
  );
}
