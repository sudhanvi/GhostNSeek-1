# Ghost N Seek 👻

Ghost N Seek is an anonymous, time-boxed chat experience. Two participants are matched, chat for a short session, and can generate private AI-written clue cards based on their conversation. Participants can optionally create an AI-generated digital artwork.

> **Deployment status:** This repository requires Firebase, Gemini and payment configuration before it can be deployed safely. Paid extensions and artwork purchases are disabled until a payment webhook and entitlement checks are implemented. Artwork generation is currently limited to one private generation per participant per lobby.

## Stack

- Next.js App Router and React
- Firebase Anonymous Authentication
- Cloud Firestore for lobby state and realtime messages
- Firebase Admin SDK for trusted server-side operations
- Genkit with Google AI for moderation, clue writing and artwork generation
- Firebase Cloud Storage for generated artwork

## Requirements

- Node.js 20.9 or later
- npm
- A Firebase project with Authentication (Anonymous) and Cloud Firestore enabled
- Firebase Admin service account credentials
- Google AI / Gemini API key

## Local setup

1. Clone the repository and install dependencies:

   ```bash
   npm ci
   ```

2. Copy the environment template:

   ```bash
   cp .env.example .env.local
   ```

3. Populate every variable in `.env.local`. Never commit this file or expose Admin credentials through a `NEXT_PUBLIC_*` variable.

4. Ensure Firestore rules are deployed:

   ```bash
   npx firebase-tools deploy --only firestore,storage
   ```

5. Run the app:

   ```bash
   npm run dev
   ```

The application is served at http://localhost:9002.

## Environment variables

| Variable | Purpose |
|---|---|
| `GEMINI_API_KEY` | Server-side Google AI access for Genkit |
| `FIREBASE_PROJECT_ID` | Firebase project identifier (Admin SDK) |
| `FIREBASE_CLIENT_EMAIL` | Service-account email |
| `FIREBASE_PRIVATE_KEY` | Service-account private key; preserve escaped newlines |
| `FIREBASE_STORAGE_BUCKET` | Storage bucket name |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Firebase web app API key |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Firebase Auth domain |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Firebase project identifier for browser SDK |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | Browser SDK storage bucket |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Firebase messaging sender ID |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | Firebase web app ID |

## Useful commands

- `npm run dev` — local development server
- `npm run typecheck` — TypeScript validation
- `npm run lint` — ESLint
- `npm run build` — production build
- `npm start` — serve a production build

## Security model

- Firebase anonymous ID tokens are verified by the server before lobby operations.
- Server actions must check lobby membership before reading or changing private state.
- Clients may subscribe to their own lobby and its messages; client writes are denied by Firestore rules.
- Message length and send rate are bounded. AI moderation fails closed.
- Each participant receives only their own clue-card result.
- Public Hall of Echoes content must be explicitly published as a curated public projection; never expose participant IDs or raw transcripts.
- Generated images are private storage objects. Participants receive short-lived signed URLs; browser Storage access is denied by `storage.rules`.
- Message and rate-limit documents carry an `expireAt` timestamp. Enable Firestore TTL policies for the `messages` and `rateLimits` collection groups before relying on automatic retention cleanup.

## Payments

The current payment UI is a payment-link / UPI handoff, not a payment processor integration. Opening a payment URL, returning to the app, or closing a QR dialog is **not proof of payment**. Do not enable paid functionality until a provider webhook verifies the transaction server-side, stores an idempotent entitlement, and the server checks that entitlement before granting the feature. Never trust a client-provided `paid=true` flag.

## Before production

- Configure and test Firebase Auth, Firestore, Storage and Gemini secrets.
- Implement provider webhook verification for paid actions.
- Add an explicit two-participant publish/consent workflow for Hall of Echoes content. The public gallery remains empty until this is implemented.
- Add moderation review, reporting, blocking and abuse response processes.
- Configure Firestore TTL policies for the `expireAt` field on `messages` and `rateLimits` collection groups; TTL deletion is asynchronous.
- Configure monitoring, budget alerts, retention/deletion policies and backups.
- Run integration and browser tests against a staging Firebase project.
- Deploy the committed Firestore composite indexes with `firebase deploy --only firestore`.
- Confirm Firestore indexes for every production query.

## License

No license has been specified. All rights reserved unless a license is added by the repository owner.
