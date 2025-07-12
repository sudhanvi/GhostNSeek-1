# **App Name**: Ghost N Seek

## Core Features:

- Anonymous Sign-In: Automatically sign users in anonymously on first load. Clear session on page unload (so every visit is a fresh ghost).
- Matchmaking Lobby: On Start Chat, atomically either: 1. Join an existing lobby with exactly 1 participant, or 2. Create a fresh lobby and show “Waiting for partner…” When a second user arrives, both see “Partner connected! Say hi 👻”
- Real-Time Chat Flow: Firestore onSnapshot on `/lobbies/{lobbyId}`: Triggers chat-UI reveal (modal slides up) once two participants present. Firestore onSnapshot on `/lobbies/{lobbyId}/messages`: Streams messages in real time with smooth scroll & fade-in. Chat UI (centered modal box): Semi-opaque background (`bg-black bg-opacity-70`) with a soft drop-shadow
- Chat UI: Header bar with: Countdown timer (Roboto Mono) that starts when chat opens, “+3m” quick-add button (purple gradient), PayPal “Extend Chat (+$0.99)” button (pink gradient), “End Chat” button (white text on red background). Message area: scrollable, auto-scroll on new message. Input row: disabled until chat starts, then simple rounded text field + Send button
- Clue-Card Generation: When timer reaches zero or “End Chat” clicked, send transcript (array of `"UID: message"`) to /api/clue. The LLM tool analyzes the conversation to come up with suitable content. ClueCardPage (`/clue/{lobbyId}`) shows: Unique Code: e.g. #GH-12345 (Roboto Mono). 3–5 Tags: stylized pills (purple background, white text). 3–5 Bullet Points: concise hints in a clean list. Generated At timestamp in footer (small, gray)
- Clue Card Display: Social-Share-Ready Layout Card container sized 1:1 (e.g. 1080×1080px) with optional 2:3 variant (1080×1620px). Background: semi-transparent black overlay on a spooky gradient or image. Fonts: Tags & headings: Creepster, white, Body/bullets: Inter, white. A subtle vignette or glow effect around the card edge. “Share Clue Card” button below—launches native share dialog or copies image link. “Generate NFT Art” placeholder button for future premium feature
- Ads and Support: Ads: Banner placeholder beneath the header on every page (728×90 or 320×50), Inline slot on ClueCardPage sidebar or beneath tags (300×250). Support Buttons: In-chat header: PayPal “Extend Chat (+$0.99)”, On ClueCardPage footer: “Support Developer” PayPal/Stripe/Crypto button (rounded, pink gradient), Text: “Enjoying Ghost N Seek? Support development!”

## Style Guidelines:

- Full-screen gradient: top `#000000` → mid `#1A002E` → bottom `#3B0060`.
- Purple `#9B59B6`, Pink `#E91E63`, White `#FFFFFF`.
- Headings & Tags: Creepster (spooky display)
- Body & Bullet Text: Inter (clean sans-serif)
- Timer & Codes: Roboto Mono (monospace)
- Rounded corners (`rounded-full`), subtle drop-shadows, gradient backgrounds matching accent palette
- Semi-opaque black (`bg-black bg-opacity-70`) with white text, soft border radius, and inner padding
- Smooth fade/slide when opening chat modal and revealing messages.