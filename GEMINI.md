# LeadPilot AI — guide du projet pour les futurs assistants IA

## Mission du produit

LeadPilot AI est un SaaS destiné aux freelances, en particulier au Bénin. Il
permet de configurer son activité et ses offres, de rechercher des entreprises
locales à partir de données réelles, de préparer des propositions commerciales,
puis de suivre les prospects, contrats et acomptes dans un espace privé.

Site Vercel correspondant à la capture la plus récente :
<https://eagle-saas.vercel.app>. L'ancien projet Vercel
<https://eagle-freelance.vercel.app> et le site Netlify
<https://eagle-freelance.netlify.app> existent séparément.
Le dépôt
source connecté est
`https://github.com/effoegeraudamouzougan0-dot/EAGLE-FREELANCE` (branche
`master`). Un déploiement Vercel a été observé en état Ready, mais l'authentification
Supabase et l'envoi d'e-mails restent à valider en production.
La capture du 2026-12-28 17:20 montre le domaine de déploiement
`eagle-saas-ehd5ak7af-...vercel.app` et l'erreur « Les variables publiques
Supabase sont absentes du build Vercel ». Le domaine stable
`https://eagle-saas.vercel.app` répond aussi, mais son bundle ne contient pas la
référence du projet Supabase. Ajouter les variables au **projet Vercel
eagle-saas**, pas au projet `eagle-freelance`, au scope Production, puis créer
un nouveau build après sauvegarde. Vérifier aussi Preview si l'URL utilisée
est une Preview.
L'utilisateur confirme que GitHub est connecté à Vercel. Les commits `3c56ccc`
(correctif Auth), `9d60970` (diagnostic), `67fc85a` (statut du déploiement),
`e0029b0` (noms de variables) et `0b7453e` (délai Auth 10 secondes) sont sur
`origin/master`. Toutefois, après ces
pushs, le bundle public Vercel sert toujours l'ancien code et GitHub n'indique
aucun déploiement pour ces commits : l'autodéploiement n'est donc pas
effectif/confirmé pour la source ou la branche sélectionnée.
Dans Vercel **Settings > Git**, vérifier le dépôt exact
`effoegeraudamouzougan0-dot/EAGLE-FREELANCE` et la branche de production
`master`, puis redéployer le commit le plus récent et vérifier le nouveau hash
du bundle avant d'affirmer que le correctif est en production.
La capture Vercel du 2026-12-28 16:09 UTC montre les déploiements Production
nommés « Commit initial », lancés comme redéploiements d'anciens déploiements.
Ce n'est pas une preuve que le commit Git `0b7453e` (correctif Auth) a été
construit. Après le push d'un nouveau commit sur `master`, vérifier qu'un
déploiement **Git** apparaît avec le hash correspondant ; ne pas redéployer un
ancien « Commit initial » en pensant récupérer les derniers fichiers.
Au contrôle du 2026-12-28 15:59 UTC, le domaine stable Vercel inclut la
référence Supabase `lwaktmiwkbcsksfpzwrt`, mais le bundle de connexion n'est pas
celui du build local avec le délai Auth de 10 secondes. L'URL éphémère affichée
dans la capture retourne HTTP 404 ; utiliser le domaine stable
`https://eagle-freelance.vercel.app`. Un test Auth avec des identifiants
volontairement invalides retourne HTTP 400 en 2,6 secondes depuis
l'environnement de diagnostic : l'API Supabase répond, sans tester le compte
Gmail, le SMTP ou la connectivité depuis le navigateur de l'utilisateur.
La capture Vercel du 2026-12-28 montre des variables nommées `tavily_key`,
`renvoyer`, `grok_api`, `chasseur`, `URL` et `sb_publishable`. Ces noms ne
correspondent pas à ceux lus dans `process.env` par le code : Vercel ne
transforme pas automatiquement les noms en minuscules ou des alias. L'écran
masque les valeurs, il ne permet donc pas de déduire avec certitude à quoi
chaque valeur correspond. Ajouter les variables officielles listées ci-dessous
avec les valeurs issues du bon fournisseur, puis redéployer en Production.
Ne supprimer les anciens alias qu'après vérification de leur usage.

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
- Authentication > URL Configuration : définir
  `https://eagle-saas.vercel.app` comme Site URL. Ajouter aux Redirect
  URLs `https://eagle-saas.vercel.app/auth/callback` et
  `https://eagle-saas.vercel.app/auth/callback?next=%2Freset-password`.
  Garder les URL Netlify aussi longtemps que l'ancien site reste utilisé.
- Authentication > SMTP Settings : SMTP transactionnel configuré avec un
  expéditeur dont le domaine est vérifié. Les messages sont envoyés à l’adresse
  saisie par le nouvel utilisateur, y compris Gmail ; vérifier aussi Spam et
  Promotions. Pour Resend SMTP, hôte `smtp.resend.com`, port `465` ou `587`,
  utilisateur `resend`, expéditeur validé et secret Resend configuré directement
  dans la console Supabase. L'API Resend dans Vercel ne configure pas à elle
  seule le SMTP de Supabase Auth.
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
- Netlify héberge le site actuellement publié avec le build Next.js ; Vercel
  est la cible de migration en cours. GitHub (`master`) est la source prévue
  pour les déploiements Vercel après l'import du dépôt.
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

Les valeurs réelles vivent dans `.env.local` ou dans les variables du projet
Vercel, jamais dans Git. Ajouter les variables au contexte Production (et aux
contextes Preview/Development si nécessaire) avant le déploiement. Redéployer
après toute modification des variables. `APP_URL` et `NEXT_PUBLIC_APP_URL`
doivent contenir le domaine Vercel attribué.

## Développement, vérification et publication

Depuis le dossier du projet :

```powershell
npm install
npm run dev
npx tsc --noEmit
npx eslint --no-cache src
npm run build
```

Le projet Vercel à configurer pour la capture la plus récente est `eagle-saas`,
avec le domaine stable <https://eagle-saas.vercel.app>. L'ancien projet
`eagle-freelance` est distinct. Configurer les variables sur le même projet
Vercel que le domaine utilisé ; Vercel ne partage pas automatiquement les
variables entre projets. Pour les tests Auth, utiliser le domaine stable, pas
l'URL de déploiement unique affichée dans la barre du navigateur, qui peut ne
pas être autorisée par Supabase. Le dépôt source est
`https://github.com/effoegeraudamouzougan0-dot/EAGLE-FREELANCE`, branche
`master`. Vérifier les variables, redéployer, puis mettre à jour les URL Auth
Supabase comme décrit ci-dessous. Le déploiement Ready confirme le build, pas
la disponibilité des intégrations. Netlify reste un ancien hébergement; ne pas
le présenter comme site actif sans nouvelle vérification.

Les pushs sur `master` devraient déclencher un déploiement Vercel lorsque
l'intégration est configurée. Ce comportement n'a pas été observé pour les
derniers commits même si l'utilisateur indique que GitHub est connecté.
Vérifier **Settings > Git**, le dépôt source et la branche Production; si
nécessaire, redéployer manuellement le dernier commit depuis **Deployments**.
Vérifier le commit source affiché et le bundle du site avant d'annoncer que le
correctif est publié.

Pour le projet `eagle-saas`, le panneau des variables est
<https://vercel.com/amouzougangerau284-9305/eagle-saas/settings/environment-variables>.
Si l'assistant n'a pas accès à la session Vercel, l'utilisateur doit ouvrir ce
lien dans son navigateur connecté. Définir les clés au minimum pour le scope
**Production**, sauvegarder, puis redéployer le dernier commit.

Pour que l'authentification Supabase fonctionne sur le domaine Vercel :

1. Dans Vercel, définir au scope **Production**
   `NEXT_PUBLIC_SUPABASE_URL=https://lwaktmiwkbcsksfpzwrt.supabase.co` et
   `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` avec la clé Publishable du même
   projet. Un contrôle des bundles JavaScript de production a trouvé les
   références de variables Supabase non remplacées au build : les deux clés
   publiques n'étaient donc pas injectées dans le déploiement contrôlé.
   Cette capture la plus récente concerne `eagle-saas`; des variables saisies
   dans `eagle-freelance` ne s'appliquent pas à ce projet.
2. Après avoir sauvegardé les valeurs, redéployer en production : `NEXT_PUBLIC_*`
   est injecté au build et un déploiement déjà créé ne reçoit pas les nouvelles
   valeurs rétroactivement.
3. Dans Supabase > Authentication > URL Configuration, définir
   `https://eagle-saas.vercel.app` comme Site URL et autoriser les URL
   `https://eagle-saas.vercel.app/auth/callback` et
   `https://eagle-saas.vercel.app/auth/callback?next=%2Freset-password`.
   Garder les Redirect URLs Netlify tant que l'ancien site est utilisé.
4. Vérifier Authentication > Providers > Email et l'état de confirmation
   d'adresse. Pour recevoir les liens de confirmation de façon fiable,
   configurer également un SMTP vérifié dans Supabase Auth.
5. Tester inscription, connexion et envoi de lien après configuration. Le projet
   Supabase `EAGLE FREELANCE` (`lwaktmiwkbcsksfpzwrt`) est `ACTIVE_HEALTHY` ;
   cela confirme que le projet existe et que sa base est active, pas que les
   valeurs Vercel/Auth/SMTP sont bien configurées.
   Une requête publique à `/auth/v1/settings`, avec la clé publishable du
   projet, a confirmé que les inscriptions sont autorisées et que
   `mailer_autoconfirm=false` (les e-mails doivent donc être confirmés). Cela ne
   révèle pas l'état du SMTP. La capture de dépannage montre `/forgot-password` :
   son bouton envoie un e-mail de réinitialisation, pas le lien de confirmation.
   Pour confirmer un compte existant, utiliser « Renvoyer le lien de confirmation »
   sur la page de connexion ; chercher les courriels aussi dans Spam/Promotions.

Les formulaires de connexion, inscription, renvoi de confirmation et récupération
du mot de passe annulent désormais leurs requêtes navigateur vers Supabase après
10 secondes et affichent une erreur au lieu de rester indéfiniment sur « Envoi… ».

Les autres intégrations utilisent `SUPABASE_SERVICE_ROLE_KEY`,
`APP_URL`/`NEXT_PUBLIC_APP_URL`, `RESEND_API_KEY` + `RESEND_FROM`,
`SASPAY_API_KEY` et au moins une clé IA (`GEMINI_API_KEY`, `GROQ_API_KEY` ou
`OPENROUTER_API_KEY`). `GOOGLE_PLACES_API_KEY` est facultative, avec OSM comme
solution de repli. Ne jamais coller les valeurs secrètes dans le chat.
Dans l'écran Vercel, `sb_publishable` doit être recréée/saisie comme
`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` et `URL` ne remplace aucune variable
spécifique sans vérifier sa valeur : ajouter explicitement `NEXT_PUBLIC_SUPABASE_URL`,
`APP_URL` et `NEXT_PUBLIC_APP_URL`. `grok_api` n'est pas nécessairement une clé
Groq : le code ne prend en charge que Gemini, Groq et OpenRouter. `tavily_key`,
`renvoyer` et `chasseur` ne sont pas lus par le code actuel; ils ne remplacent
respectivement pas automatiquement Google Places, Resend ou une autre API.
Utiliser exactement `GOOGLE_PLACES_API_KEY`, `RESEND_API_KEY`, `RESEND_FROM`,
et une clé fournisseur IA compatible. Le SMTP d'auth Supabase est séparé de
`RESEND_API_KEY` et se configure dans Supabase > Authentication > SMTP Settings.

Ne jamais affirmer qu’un déploiement a réussi avant d’avoir vérifié le résultat
chez l'hébergeur concerné, ni affirmer qu’un fournisseur est opérationnel sans
une configuration serveur valide et un test réel.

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
