# LeadPilot AI — guide du projet pour les futurs assistants IA

## Mission du produit

LeadPilot AI est un SaaS destiné aux freelances, en particulier au Bénin. Il
permet de configurer son activité et ses offres, de rechercher des entreprises
locales à partir de données réelles, de préparer des propositions commerciales,
puis de suivre les prospects, contrats et acomptes dans un espace privé.

Site de production connu : <https://eagle-freelance.netlify.app>.
Le dépôt GitHub connecté à Netlify est
`effoegeraudamouzougan0-dot/EAGLE-FREELANCE`, branche `master`.

## Fonctionnalités présentes dans le code

- Authentification par e-mail/mot de passe Supabase : inscription, connexion,
  confirmation par lien, renvoi du lien, callback, récupération et
  réinitialisation du mot de passe, déconnexion.
- Les pages de l’espace et les API privées requièrent une session Supabase.
  La connexion refuse les comptes non confirmés ; le middleware bloque aussi
  leur accès aux routes privées.
- Profil professionnel et préférences enregistrés dans Supabase : nom,
  entreprise, téléphone, services/prix en FCFA, villes, catégories, score
  minimum et heure souhaitée.
- Tableau de bord avec métriques issues des tables Supabase.
- Liste filtrable de prospects réels, chargée par compte, avec fiche détaillée.
- Détection manuelle de prospects depuis Google Places lorsque la clé est
  présente, sinon OpenStreetMap/Nominatim/Overpass. Les résultats sont notés,
  enregistrés dans Supabase et audités. La limite appliquée est de trois
  détections manuelles par jour et par compte.
- Génération IA de brouillons de propositions en français (Gemini, puis Groq,
  puis OpenRouter selon la première clé configurée). Chaque brouillon utilise
  une offre/prix configuré par l’utilisateur, est enregistré dans Supabase et
  visible dans « Propositions ».
- Copie manuelle des brouillons WhatsApp et ouverture d’une conversation
  WhatsApp préremplie depuis le numéro public du prospect ; l’utilisateur doit
  confirmer/enregistrer l’échange manuellement, aucun message n’est envoyé
  automatiquement.
- Envoi manuel des brouillons e-mail par Resend vers l’adresse saisie. Le statut
  du prospect et la proposition sont mis à jour après l’envoi.
- Gestionnaire de contrats : création d’un brouillon associé à un prospect,
  calcul d’un acompte de 50 %, envoi manuel au client par Resend et lien public
  vers le contrat.
- Parcours de contrat public : visualisation par jeton, acceptation du client,
  puis paiement public par SasPay : acompte puis solde restant, session de paiement
  idempotente, vérification côté serveur de la transaction et du montant,
  totaux cumulés XOF et passage du prospect à « Soldé » après paiement intégral.
- AI Studio : génération de contenus écrits ou chargement sécurisé de fichiers
  (PDF, DOCX, XLSX, PNG, JPEG, WebP, TXT) associés à un contrat. Les fichiers
  résident dans Supabase Storage privé ; le lien de livraison est bloqué jusqu’à
  vérification du paiement intégral.
- Analytique de prospects/détections, propositions, contrats et paiements à
  partir des données Supabase.
- Historique Conversations pour propositions, contrats, notes, appels et
  échanges consignés manuellement.
- État des clés serveur visible dans Paramètres sans jamais exposer leurs
  valeurs.
- Pages publiques de confidentialité et conditions d’utilisation.

### Limites à ne pas masquer

- Les conversations sont consignées manuellement : elles ne sont pas
  synchronisées en direct avec Gmail ou WhatsApp.
- L’analytique reflète les données effectivement enregistrées, sans export CSV
  ni connecteur externe.
- Le gestionnaire de contrat crée et envoie les contrats, mais ne propose pas
  encore d’édition, de révocation ni de génération PDF. L’acceptation et le
  paiement sont disponibles sur le lien public.
- AI Studio produit du texte (et non des images ou des créations graphiques) ;
  les fichiers téléversés arbitraires ne sont pas encore pris en charge.
- L’heure de détection est enregistrée, mais aucun déclencheur planifié Netlify
  n’est livré.
- Les variables d’environnement et les réglages SMTP/Supabase des services
  distants ne sont pas inclus dans le dépôt. La présence d’un endpoint ne prouve
  pas que son fournisseur est configuré en production.

## Parcours d’authentification

1. `/register` crée un utilisateur via `supabase.auth.signUp`, avec
   `emailRedirectTo` pointant sur `/auth/callback`.
2. Supabase doit avoir **Email** activé et **Confirm email** activé. Le
   callback échange le code ou le token OTP, crée les cookies de session, puis
   redirige vers le tableau de bord.
3. La connexion utilise `signInWithPassword`. Elle vérifie également
   `email_confirmed_at` et ferme une session non confirmée.
4. Le middleware protège l’espace privé. Il ne faut pas supprimer cette
   protection ni considérer une redirection de navigateur comme une preuve de
   confirmation.
5. Le renvoi de confirmation est fourni par
   `supabase.auth.resend({ type: "signup", ... })`.

Pour la production, configurer dans Supabase :

- Authentication > Providers > Email : activé, confirmation d’adresse activée.
- Authentication > URL Configuration : Site URL de production,
  `https://eagle-freelance.netlify.app/auth/callback` dans Redirect URLs et les
  URL locales nécessaires aux développements.
- Authentication > SMTP Settings : SMTP transactionnel configuré avec un
  expéditeur dont le domaine est vérifié. Les messages sont envoyés à l’adresse
  saisie par le nouvel utilisateur, y compris Gmail ; vérifier aussi Spam et
  Promotions.
- Le SMTP de Supabase Auth est distinct de l’API Resend des propositions.

Ne jamais demander ou inclure des secrets SMTP dans le chat, les fichiers
committés, les journaux ou les variables `NEXT_PUBLIC_*`.

## Routes API présentes

| Route | Rôle | Protection |
| --- | --- | --- |
| `POST /api/settings` | Valide et enregistre le profil/préférences | Session Supabase |
| `POST /api/detections` | Recherche, note et enregistre des prospects | Session Supabase, quota |
| `POST /api/proposals/generate` | Génère et persiste un brouillon IA | Session Supabase |
| `POST /api/proposals/[proposal_id]/send` | Envoi e-mail manuel avec Resend | Session, propriété de la proposition |
| `POST /api/contracts` | Crée un contrat brouillon, génère son jeton public | Session, propriété du prospect |
| `POST /api/managed-contracts/[contract_id]/send` | Envoie le contrat par Resend et marque le prospect | Session, propriété du contrat |
| `POST /api/conversations` | Consigne un échange dans l’historique | Session, propriété du prospect |
| `POST /api/studio/generate` | Génère un contenu, le stocke dans Storage et crée un livrable | Session, propriété du contrat |
| `POST /api/studio/upload` | Charge un fichier privé de 5 Mo max et crée un livrable | Session, propriété du contrat |
| `PATCH /api/leads/[lead_id]` | Modifie le statut manuel contacté/ignoré | Session, propriété du prospect |
| `POST /api/contracts/[public_token]/validate` | Accepte le contrat par le client | Jeton public signé aléatoirement |
| `POST /api/saspay/checkout` | Crée/reprend une session d’acompte ou de solde SasPay | Jeton, état du contrat, montant dû |
| `POST /api/saspay/status` | Vérifie la session et la transaction côté serveur | Jeton, SasPay, montant/currency |

Les appels externes utilisent des délais d’attente. Valider les entrées avec
Zod, contrôler la propriété utilisateur côté serveur, éviter les secrets dans
les réponses et enregistrer dans Supabase les actions financières seulement
après vérification par le prestataire.

## Stack technique

- Next.js 14 App Router, React 18, TypeScript strict.
- Supabase Auth, Postgres, Row Level Security et Storage privé.
- `@supabase/ssr` pour client navigateur et session SSR ; Supabase Admin
  (service role) uniquement pour les pages/actions publiques de contrat et de
  paiement.
- Zod pour validation, Lucide React pour les icônes.
- Netlify pour l’hébergement et le build Next.js ; GitHub est la source du
  déploiement.
- Google Places API ; OpenStreetMap Nominatim et Overpass comme source de
  secours.
- Fournisseurs IA : Gemini, Groq, OpenRouter ; e-mail de proposition : Resend ;
  paiement : SasPay.

## Organisation des fichiers

```text
src/
  middleware.ts                  Protection des routes et session
  app/
    page.tsx                     Page d’accueil
    dashboard/                   Métriques Supabase
    prospects/                   Recherche/chargement des prospects
    propositions/                Historique des propositions
    contrats/                    Gestionnaire des contrats
    conversations/               Historique des échanges consignés
    analytics/                    Indicateurs Supabase réels
    studio/                       Création IA et livrables sécurisés
    settings/                    Paramètres et état des intégrations
    login/, register/            Authentification
    auth/callback/                Callback de confirmation/récupération
    forgot-password/, reset-password/
    contrat/[public_token]/       Page publique de contrat
    livraison/[delivery_token]/   État de livraison
    api/                          Routes API décrites ci-dessus
    [section]/                    Pages d’espace encore génériques
    globals.css                   Styles globaux et composants
  components/
    app-shell.tsx, sidebar.tsx    Cadre privé et navigation
    dashboard.tsx                UI du tableau de bord
    prospects-table.tsx          Tableau, détection et brouillon IA
    proposals-list.tsx           Brouillons, copie et envoi e-mail
    contracts-manager.tsx        Création, envoi et suivi des contrats
    conversations-view.tsx       Historique et consignation d’échanges
    studio-workspace.tsx          Génération et suivi des livrables
    settings-form.tsx             Formulaire de configuration utilisateur
    public-contract-actions.tsx  Acceptation et paiement du contrat
  lib/
    supabase/                     Clients navigateur, serveur, admin, middleware
    saspay.ts                     Client serveur SasPay
    ai.ts                         Client serveur de génération texte IA
supabase/migrations/              Schéma et évolutions SQL/RLS
netlify.toml                      Configuration de build/secret scanner
README.md                         Installation, secrets et déploiement
GEMINI.md                         Ce guide du projet
```

Les pages `/conversations`, `/contrats`, `/studio` et `/analytics` sont
actuellement rendues par `src/app/[section]/page.tsx`, sauf évolution ultérieure.

## Données et sécurité

- Le schéma principal est dans
  `supabase/migrations/202612240001_leadpilot_core.sql`.
- L’extension SasPay est dans
  `supabase/migrations/202612250001_saspay_support.sql`.
- Tables principales : `profiles`, `leads`, `proposals`, `contracts`,
  `payments`, `deliverables`, `detection_runs`, `audit_logs`.
- Les tables activent RLS avec règles de propriété `owner_id`. Toute nouvelle
  table contenant des données utilisateur doit avoir ses politiques RLS et des
  index cohérents.
- `SUPABASE_SERVICE_ROLE_KEY` contourne RLS : elle n’est autorisée que dans des
  modules serveurs restreints ; ne jamais l’importer dans un Client Component.
- Ne jamais marquer un paiement « payé » à partir du paramètre de redirection ;
  re-vérifier auprès de SasPay et comparer identifiant, statut, devise et
  montant.
- N’inventer aucune donnée de prospect et ne pas automatiser l’envoi de messages
  de prospection.

## Variables d’environnement

Voir `.env.example` pour les noms. Principales variables :

- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` :
  configuration publique Supabase.
- `SUPABASE_SERVICE_ROLE_KEY` : accès admin réservé au serveur.
- `GOOGLE_PLACES_API_KEY` (facultatif, OSM sert de secours).
- Une des clés `GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`.
- `RESEND_API_KEY`, `RESEND_FROM` pour l’envoi de propositions e-mail.
- `SASPAY_API_KEY` et `APP_URL` (ou `NEXT_PUBLIC_APP_URL`) pour les paiements.

Les valeurs réelles vivent dans `.env.local` ou dans Netlify Environment
Variables, jamais dans Git. Dans Netlify, les variables serveur doivent être
définies pour le contexte de production et le site doit être redéployé après
modification des variables.

## Développement, vérification et publication

Depuis le dossier du projet :

```powershell
npm install
npm run dev
npx tsc --noEmit
npx eslint --no-cache src
npm run build
```

Après une modification validée, pousser sur `master`. Si l’intégration GitHub
du site Netlify est active, chaque push déclenche le build Netlify et le
déploiement en production après réussite. Vérifier l’état **Published** dans
Netlify et tester le site avant d’annoncer la publication.

Ne jamais affirmer qu’un déploiement a réussi avant d’avoir vérifié le résultat
Netlify, ni affirmer qu’un fournisseur est opérationnel sans une configuration
serveur valide et un test réel.

## Décisions de conception

- Interface française, priorité au marché béninois ; FCFA et fuseau
  `Africa/Porto-Novo`.
- Thème sombre, accent violet, panneaux arrondis, densité modérée et états
  visibles pour les opérations asynchrones.
- Design responsive avec navigation latérale et menu mobile.
- Données réelles uniquement ; les pages vides expliquent explicitement
  l’absence de données plutôt que de présenter des exemples comme réels.
- Tout envoi de proposition est une action manuelle ; les brouillons restent
  relisibles et copiables.

## Consignes pour les prochains modèles IA

1. Lire ce guide, le `README.md`, les routes concernées et la migration Supabase
   avant de changer un comportement.
2. Garder les changements chirurgicaux, respecter les composants/styles/types
   existants et mettre à jour ce guide si l’architecture ou les capacités
   changent.
3. Ne pas inventer d’intégration, de secrets, de résultats API, de statut de
   production ou de déploiement. Distinguer « code présent » de « service
   configuré et testé ».
4. Pour toute nouvelle API : Zod, vérification de session/propriété, erreurs
   explicites, délais d’attente et audit lorsque l’action métier l’exige.
5. Préserver les politiques RLS et les migrations existantes ; ne pas élargir
   les droits sans besoin.
6. Faire attention aux actions qui ont un effet réel (e-mail, paiement,
   déploiement) et ne jamais utiliser une clé secrète côté client.
7. Après l’édition, lancer au minimum `npx tsc --noEmit`, le lint ciblé et
   `npm run build` si les ressources le permettent. Corriger les erreurs liées
   au changement.
8. Les fonctionnalités non encore implémentées sont listées dans « Limites » ;
   ne pas les présenter comme finies dans l’interface ou la documentation.
