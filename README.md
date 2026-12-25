# LeadPilot AI

LeadPilot AI prépare des opportunités commerciales locales pour les freelances au Bénin.

## Prérequis

- Node.js 20 ou 22
- Un projet Supabase
- Un compte Vercel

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
d'environnement serveur de Vercel. Les clés `sk_live_...` ne doivent être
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
8. Ajoutez votre futur domaine Vercel avec `/auth/callback`.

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

## Déploiement Vercel

1. Importez le dépôt GitHub depuis https://vercel.com/new.
2. Ajoutez les variables publiques Supabase dans les paramètres du projet.
3. Ajoutez les clés secrètes uniquement dans les variables serveur Vercel.
4. Configurez `NEXT_PUBLIC_APP_URL` et `APP_URL` avec votre domaine HTTPS.
5. Ajoutez `SUPABASE_SERVICE_ROLE_KEY` et `SASPAY_API_KEY` uniquement comme
   variables serveur protégées.
6. Configurez le cron dans `vercel.json`.

Les données affichées proviennent uniquement de Supabase. Aucun lead fictif n'est inclus.
