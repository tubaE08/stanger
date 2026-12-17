# EFTY STRANGERS — Cloudflare temporary chat

Public topic-room prototype using Cloudflare Workers, Durable Objects and WebSockets.

## Safety scope
This is not random private 1-to-1 matching. Messages are public to everyone in the selected topic room. No chat transcript is written to a database. Live messages are held only by connected sockets and disappear when the room instance is restarted or users leave. This is a prototype, not a production moderation system. The Report button only acknowledges the report; it does not send it to a human moderator or save it. Do not launch publicly until staffed moderation, report handling, blocking/muting, abuse response and age-appropriate safeguards are implemented.

## Deploy
Requires Node.js 20+ and a Cloudflare account.

```bash
npm install
npx wrangler login
npm run dev
```

Open the local URL printed by Wrangler. To deploy:

```bash
npm run deploy
```

Wrangler prints your `workers.dev` URL. Open it on your iPhone.

## Files
- `src/index.ts`: Worker routes and Durable Object WebSocket server.
- `public/`: website UI and browser WebSocket client.
- `wrangler.jsonc`: static assets and Durable Object binding.

Each topic maps to a named Durable Object. Messages are broadcast live and are not persisted. Basic rate limiting and a small phrase filter are included; neither replaces human moderation.

## Production checklist
Add a real moderator dashboard and staffed report queue; mute/block/kick/ban and room shutdown; robust abuse detection and rate limits; privacy notice, community rules and safety contact; age-appropriate safeguards; operational monitoring. Do not enable private stranger matching.
