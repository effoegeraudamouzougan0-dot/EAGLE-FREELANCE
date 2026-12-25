# LeadPilot AI

LeadPilot AI prépare des opportunités commerciales locales pour les freelances au Bénin.

## Prérequis

- Node.js 20 ou 22
- Un projet Supabase
- Un compte Netlify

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
paiement. Seul un acompte vérifié comme réussi est marqué payé. Les clés SasPay
et la clé service-role doivent aussi être configurées dans les variables
d'environnement serveur de Netlify. Les clés `sk_live_...` ne doivent être
utilisées qu'après validation des paiements de test.

## Configuration Auth

Dans Supabase :

1. Ouvrez **Authentication > Providers**.
2. Activez **Email**.
3. Ouvrez **Authentication > Bot and Abuse Protection**.
4. Désactivez **CAPTCHA** tant que l’application n’intègre pas de widget CAPTCHA.
   Si cette protection reste activée, la connexion, l’inscription et la récupération
   de mot de passe échouent avec `captcha_failed`.
5. Ouvrez **Authentication > URL Configuration**.
6. Gardez `http://localhost:3000` comme **Site URL** pendant les tests locaux.
7. Ajoutez les URL suivantes dans **Redirect URLs** :
   - `http://localhost:3000/auth/callback`
   - `http://localhost:3000/auth/callback?next=%2Freset-password`
8. Après le déploiement, ajoutez votre domaine Netlify avec `/auth/callback`.

Après confirmation d'adresse, l'application crée la session puis ouvre
`/dashboard`.

Pour recevoir les e-mails de récupération de façon fiable, configurez un
fournisseur SMTP dans **Authentication > SMTP Settings**. Après l'envoi,
ouvrez le lien reçu : il vous conduira à `/reset-password`, puis au dashboard.
Le service d'e-mail par défaut de Supabase limite le nombre d'envois. Si
`over_email_send_rate_limit` apparaît, cessez les demandes répétées, configurez
un SMTP personnalisé dans ce menu et réessayez après la levée de la limite.
N'inscrivez jamais votre mot de passe SMTP ou votre clé de fournisseur dans le
code ni dans le chat.

## Build

```bash
npm run build
npm run start
```

## Déploiement Netlify

1. Ouvrez https://app.netlify.com/start et connectez-vous à Netlify.
2. Choisissez **Add new project** puis **Import an existing project**.
3. Sélectionnez GitHub et autorisez Netlify à accéder au dépôt
   `effoegeraudamouzougan0-dot/EAGLE-FREELANCE`.
4. Sélectionnez la branche `master`. Netlify détecte Next.js ; gardez la
   configuration de build proposée (`npm run build`) et ne définissez pas
   manuellement un dossier de publication.
5. Avant le premier déploiement, ouvrez **Project configuration >
   Environment variables** et ajoutez les variables ci-dessous. Choisissez
   les contextes **Production** et **Deploy previews** selon vos besoins.
6. Déployez le site. Netlify vous fournira une adresse HTTPS en
   `*.netlify.app`.
7. Remplacez `http://localhost:3000` par cette adresse HTTPS dans
   `APP_URL` et `NEXT_PUBLIC_APP_URL`, puis relancez un déploiement.
8. Dans Supabase, définissez cette adresse comme **Authentication > URL
   Configuration > Site URL** et ajoutez-la aux **Redirect URLs**, avec
   `/auth/callback`.

### Variables requises pour le site et SasPay

| Variable | Valeur à mettre dans Netlify |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | URL du projet Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Clé publishable du projet Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Clé `service_role` Supabase, serveur uniquement |
| `NEXT_PUBLIC_APP_URL` | URL HTTPS attribuée par Netlify |
| `APP_URL` | La même URL HTTPS attribuée par Netlify |
| `SASPAY_API_KEY` | Clé `sk_test_...` pour les essais, puis `sk_live_...` après validation |

Ne préfixez jamais `SUPABASE_SERVICE_ROLE_KEY` ou `SASPAY_API_KEY` par
`NEXT_PUBLIC_`. Ne les ajoutez jamais à Git. `netlify.toml` exclut uniquement
les deux variables Supabase publiques de l'analyse de secrets, car Next.js les
intègre volontairement à son bundle. Les clés privées restent analysées. La migration
`supabase/migrations/202612250001_saspay_support.sql` doit être appliquée dans
Supabase avant de tester un paiement.

Les autres variables de `.env.example` correspondent à des intégrations
optionnelles. Elles ne sont pas nécessaires pour importer et déployer la
version actuelle.

Le planning défini dans `vercel.json` n'est pas activé par ce guide Netlify ;
la détection planifiée devra être configurée séparément sur Netlify.

Les données affichées proviennent uniquement de Supabase. Aucun lead fictif n'est inclus.
