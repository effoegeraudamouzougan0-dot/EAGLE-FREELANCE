# LeadPilot AI

LeadPilot AI prépare des opportunités commerciales locales pour les freelances au Bénin.

## Prérequis

- Node.js 20 ou 22
- Un projet Supabase
- Un compte Vercel et un accès GitHub au dépôt

## Installation

```bash
npm install
Copy-Item .env.example .env.local
npm run dev
```

Ouvrez http://localhost:3000.

## Supabase déjà connecté

Le projet actif est **EAGLE FREELANCE**. Sa migration est disponible dans
`supabase/migrations/202612240001_leadpilot_core.sql`.

Les variables publiques sont déjà renseignées dans `.env.local`.
Ne placez aucun secret avec le préfixe `NEXT_PUBLIC_`.

## Paiements SasPay

1. Copiez `.env.example` vers `.env.local` si ce fichier n'existe pas déjà.
2. Dans `.env.local`, configurez `SASPAY_API_KEY` avec une clé `sk_test_...`
   pour les essais. La clé reste côté serveur et n'est jamais affichée.
3. Configurez `SUPABASE_SERVICE_ROLE_KEY` côté serveur uniquement : elle sert
   aux pages publiques à retrouver le contrat par son jeton sécurisé. Ne la
   préfixez jamais par `NEXT_PUBLIC_`.
4. Configurez `APP_URL=http://localhost:3000` en local. En production, utilisez
   l'URL HTTPS de votre site.
5. Appliquez la migration
   `supabase/migrations/202612250001_saspay_support.sql` dans le SQL Editor
   Supabase avant de tester les paiements.

Le client accepte d'abord le contrat envoyé, puis peut ouvrir la page de
paiement SasPay. L'application vérifie ensuite l'état de la session et la
transaction auprès de SasPay ; une redirection seule ne confirme jamais un
paiement. Chaque versement n'est marqué payé qu'après vérification auprès de
SasPay. Les clés SasPay et la clé service-role doivent être configurées côté
serveur chez l'hébergeur actif (Netlify jusqu'à la migration, puis Vercel).
Les clés `sk_live_...` ne doivent être
utilisées qu'après validation des paiements de test.

## Configuration Auth

Dans Supabase :

1. Ouvrez **Authentication > Providers**.
2. Activez **Email** et activez **Confirm email**. La confirmation est
   obligatoire pour accéder au tableau de bord ; le middleware bloque aussi
   l’accès si Supabase renvoie une session sans `email_confirmed_at`.
3. Ouvrez **Authentication > Bot and Abuse Protection**.
4. Désactivez **CAPTCHA** tant que l’application n’intègre pas de widget CAPTCHA.
   Si cette protection reste activée, la connexion, l’inscription et la récupération
   de mot de passe échouent avec `captcha_failed`.
5. Ouvrez **Authentication > URL Configuration**.
6. Définissez le domaine Vercel utilisé comme **Site URL** après le
   déploiement Vercel. Gardez aussi le domaine Netlify dans Redirect URLs tant
   que l'ancien site reste utilisé.
7. Ajoutez dans **Redirect URLs** :
   - `http://localhost:3000/auth/callback`
   - `http://localhost:3000/auth/callback?next=%2Freset-password`
   - `https://eagle-freelance.netlify.app/auth/callback`
   - `https://eagle-freelance.netlify.app/auth/callback?next=%2Freset-password`
   - `https://eagle-saas.vercel.app/auth/callback`
   - `https://eagle-saas.vercel.app/auth/callback?next=%2Freset-password`

Après confirmation d'adresse, l'application crée la session puis ouvre
`/dashboard`. L’inscription affiche une confirmation et permet de renvoyer le
lien. La connexion d’une adresse non confirmée est refusée et propose aussi un
renvoi. Le lien doit être ouvert sur le domaine qui l'a envoyé pour que le callback
Supabase crée la session.

Supabase envoie le lien de confirmation à l’adresse saisie (par exemple une
adresse Gmail). Pour que les e-mails arrivent de façon fiable dans Gmail,
configurez un SMTP personnalisé dans **Authentication > SMTP Settings**,
vérifiez le domaine d’envoi chez le fournisseur SMTP (par exemple Resend), puis
utilisez une adresse expéditrice de ce domaine. Le SMTP d’authentification
Supabase est distinct de l’API Resend utilisée pour envoyer des propositions.
Pour l'intégration SMTP Resend, configurez l'hôte `smtp.resend.com`, le port
`465` ou `587`, l'utilisateur `resend`, un expéditeur vérifié et le secret SMTP
fourni par Resend (la clé API doit rester dans la console sécurisée, jamais
dans Git ou dans le chat).
Le service d’e-mail par défaut de Supabase limite le nombre d’envois. Si
`over_email_send_rate_limit` apparaît, attendez ou configurez un SMTP
personnalisé. Vérifiez aussi Spam et Promotions. Ne mettez jamais le mot de
passe SMTP ou une clé de fournisseur dans Git ni dans le chat.

## Build

```bash
npm run build
npm run start
```

## Déploiement Vercel

Le domaine Vercel du déploiement montré dans la capture la plus récente est
<https://eagle-saas.vercel.app>. L'ancien projet `eagle-freelance` est distinct.
Les variables doivent être définies dans le projet Vercel correspondant au
domaine utilisé.

1. Ouvrez https://vercel.com/new.
2. Dans **Import Git Repository**, collez
   `https://github.com/effoegeraudamouzougan0-dot/EAGLE-FREELANCE`.
3. Sélectionnez la branche `master` et autorisez Vercel à accéder au dépôt si
   cela est demandé. Le projet de la capture actuelle s'appelle `eagle-saas`.
   Vercel
   détecte Next.js ; gardez la commande `npm run build`.
4. Dans **Project Settings > Environment Variables**, ajoutez les variables
   du tableau ci-dessous au contexte **Production** avant le premier déploiement.
   Ajoutez aussi Preview/Development si nécessaire.
5. Pour le projet montré dans la capture, utiliser
   `https://eagle-saas.vercel.app` dans `APP_URL` et
   `NEXT_PUBLIC_APP_URL`.
6. Déployez/redéployez après l'ajout des variables. Les valeurs
   `NEXT_PUBLIC_SUPABASE_URL` et `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` sont
   intégrées au build : les ajouter après coup ne corrige pas un déploiement
   existant tant qu'un nouveau build n'a pas été effectué.
7. Dans Supabase, définir `https://eagle-saas.vercel.app` comme **Site URL** et ajouter ses
   deux callbacks dans **Redirect URLs**, en gardant Netlify dans la liste.
   Tester inscription, confirmation et connexion.
8. Testez les e-mails, l'IA, SasPay en sandbox et la livraison privée avant de
   considérer la migration comme entièrement validée. Gardez le domaine Netlify
   dans Supabase pendant cette période de transition.
9. Après connexion du dépôt à Vercel, les pushs sur `master` devraient
   déclencher un déploiement. Vérifiez dans **Settings > Git** que le dépôt
   `effoegeraudamouzougan0-dot/EAGLE-FREELANCE` et la branche Production
   `master` sont liés. Confirmez que le déploiement a bien le commit poussé et
   l'état **Ready** avant de partager la nouvelle version.

### Variables d’environnement

| Variable | Valeur à mettre dans le projet Vercel `eagle-saas` |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | URL du projet Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Clé publishable du projet Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Clé `service_role` Supabase, serveur uniquement |
| `NEXT_PUBLIC_APP_URL` | `https://eagle-saas.vercel.app` |
| `APP_URL` | `https://eagle-saas.vercel.app` |
| `SASPAY_API_KEY` | Clé `sk_test_...` pour les essais, puis `sk_live_...` après validation |
| `GOOGLE_PLACES_API_KEY` | Facultative : recherche Google Places ; OpenStreetMap est utilisé en secours |
| `GEMINI_API_KEY`, `GROQ_API_KEY` ou `OPENROUTER_API_KEY` | Au moins une clé pour générer les propositions par IA |
| `RESEND_API_KEY` et `RESEND_FROM` | Nécessaires pour envoyer propositions et contrats par e-mail ; l’expéditeur doit être validé chez Resend |

**Noms exacts obligatoires :** les noms sont sensibles à la casse. Les noms
vus dans l'écran Vercel (`sb_publishable`, `URL`, `grok_api`, `renvoyer`,
`chasseur`, `tavily_key`) ne sont pas ceux lus par l'application et ne sont
pas des alias reconnus. Créez les entrées avec les noms du tableau, en
réutilisant chaque valeur seulement si elle provient bien du fournisseur prévu :

- Supabase : `NEXT_PUBLIC_SUPABASE_URL` doit être
  `https://lwaktmiwkbcsksfpzwrt.supabase.co`; `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
  est la clé Publishable de ce projet. Les opérations serveur exigent aussi
  `SUPABASE_SERVICE_ROLE_KEY`.
- URL de production : `APP_URL` et `NEXT_PUBLIC_APP_URL` =
  `https://eagle-saas.vercel.app`.
- E-mail : `RESEND_API_KEY` + `RESEND_FROM`; pour le lien de confirmation
  Supabase, configurer séparément le SMTP dans Supabase Auth. Une clé Resend
  API n'est pas la configuration SMTP.
- IA : au moins un vrai `GEMINI_API_KEY`, `GROQ_API_KEY` ou
  `OPENROUTER_API_KEY`. `grok_api` n'est pas un alias `GROQ_API_KEY` et Grok
  (xAI) n'est pas l'un des fournisseurs implémentés.
- Recherche Google facultative : `GOOGLE_PLACES_API_KEY`. `tavily_key` et
  `chasseur` ne sont pas lus par le code actuel.
- SasPay : `SASPAY_API_KEY`.

Ne préfixez jamais `SUPABASE_SERVICE_ROLE_KEY` ou `SASPAY_API_KEY` par
`NEXT_PUBLIC_`. Ne les ajoutez jamais à Git. `netlify.toml` ne règle que
l'analyse de secrets Netlify ; il n'est pas utilisé par Vercel. La migration
`supabase/migrations/202612250001_saspay_support.sql` doit être appliquée dans
Supabase avant de tester un paiement.

La détection de prospects et les brouillons de propositions nécessitent une
session Supabase. Un prospect peut aussi être ajouté manuellement depuis
`/prospects` si la détection n'a pas encore rapporté de résultat ; il peut alors
être sélectionné pour créer un contrat. AI Studio nécessite au moins un contrat
et une clé IA valide avec un quota disponible. L'indicateur d'intégration dans
Paramètres vérifie la présence d'une clé serveur, pas sa validité auprès du
fournisseur. Les envois e-mail utilisent Resend uniquement après une action
manuelle de l’utilisateur ; WhatsApp n’est pas envoyé automatiquement. Le
gestionnaire permet de créer un brouillon de contrat, puis de l’envoyer au client
et de suivre son acceptation, l’acompte puis le solde via SasPay. AI Studio
permet de produire des contenus écrits stockés dans le bucket privé Supabase ;
il permet aussi de charger des livrables PDF, documents, feuilles de calcul et
images dans ce stockage privé (5 Mo maximum). Le lien de livraison ne dévoile le
fichier qu’après vérification du paiement intégral. L’IA ne génère pas d’images
ou de fichiers graphiques.
SasPay nécessite une
clé marchande et une adresse publique correcte pour les retours de paiement. La
page Paramètres affiche l’état des clés serveur sans en révéler les valeurs.

La détection planifiée n'est pas implémentée : ne pas configurer Vercel Cron
tant qu'une route API dédiée n'existe pas.

Les commits `3c56ccc`, `9d60970`, `67fc85a`, `e0029b0` et `0b7453e` sont sur
`master`. Au contrôle du 2026-12-28 15:59 UTC, le domaine stable contenait la
référence Supabase attendue, mais son bundle login ne correspondait pas au build
local incluant le délai Auth de 10 secondes. Le domaine éphémère de la capture
répondait 404. Une requête Auth Supabase avec des identifiants volontairement
invalides a retourné HTTP 400 en 2,6 s depuis l'environnement de diagnostic :
l'API est joignable, mais ce test ne valide pas le compte, le SMTP ni le
navigateur de l'utilisateur. Vérifiez dans **Settings > Git**
le dépôt `effoegeraudamouzougan0-dot/EAGLE-FREELANCE` et la branche Production
`master`, puis redéployez le dernier commit et confirmez le bundle publié.

Le projet Supabase est actif (`lwaktmiwkbcsksfpzwrt`). La capture du
2026-12-28 montre l'erreur « Les variables publiques Supabase sont absentes du
build Vercel » sur le projet `eagle-saas`; le domaine stable répond, mais le
bundle n'inclut pas l'identifiant Supabase. Vérifiez que les deux variables
publiques du tableau sont définies dans le projet Vercel `eagle-saas` au scope
Production, puis redéployez. Les
formulaires Auth expirent les requêtes après 10 secondes et affichent une erreur
au lieu de rester bloqués sur « Envoi… » une fois le nouveau build publié.

Les données affichées proviennent uniquement de Supabase. Aucun lead fictif n'est inclus.
