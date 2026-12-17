# Design checklist

The landing page was rebuilt in `apps/web/app/page.tsx` and `editorial-landing.css`. The post-login app has not received a complete redesign or visual accessibility audit.

| # | Control | Status | Evidence and remaining work |
|---|---|---|---|
| 1 | Flat palette | NEEDS HUMAN | The new landing uses flat teal and off-white surfaces; existing app styles still include gradients. |
| 2 | Icon set | NEEDS HUMAN | The landing uses text, but existing custom icon paths in `components/ui-icon.tsx` need an attribution and consistency review. |
| 3 | No sparkle marks | NEEDS HUMAN | Chatbot and auth sparkle marks were changed to a chat mark; other pages and unused components still need review. |
| 4 | No three equal cards | NEEDS HUMAN | The new landing uses editorial rows; existing app pages need review. |
| 5 | No bento grids | NEEDS HUMAN | The new landing has none; existing app pages need review. |
| 6 | No glass or blur | NEEDS HUMAN | The new landing has none; existing app styles need review. |
| 7 | No orbs, particles or cursor glow | NEEDS HUMAN | The new landing does not mount the cinematic scene, and global `LivingEffects` was removed; unused source and app styles need review. |
| 8 | No coloured card stripes | NEEDS HUMAN | New landing sections use simple borders; existing app pages need review. |
| 9 | Open-source font pair | FIXED | Manrope and Newsreader are self-hosted via `next/font/local` in `app/layout.tsx`; both font packages are OFL licensed. Audit remaining unused component styles separately. |
| 10 | No emoji | NEEDS HUMAN | The new landing uses no emoji. Audit the rest of the UI. |
| 11 | No em dashes | NEEDS HUMAN | Root metadata was updated, but other UI and documentation still need a full search and replacement. |
| 12 | Honest pricing | NEEDS HUMAN | The landing describes fee categories and removes invented tiers. A real contact destination for current rates is still needed. |
| 13 | No invented proof | NEEDS HUMAN | The new landing has no testimonials, customer logos or fake statistics and labels the chat illustrative. Audit remaining routes and unused source. |
| 14 | No grid backgrounds | NEEDS HUMAN | The new landing has no decorative grid; existing app pages need review. |
| 15 | Restrained motion and hover | NEEDS HUMAN | Global cursor effects were removed. Existing app pages still require a motion and hover audit; the requested scroll showcase is not implemented. |
| 16 | Page metadata and OG | FIXED | Root metadata, an OG image and unique titles and descriptions for workspace and authentication pages were added. Unknown routes display the 404 page. |
| 17 | Icons and manifest | FIXED | `app/icon.svg`, `apple-icon.tsx` and `manifest.ts` use the Anra mark. |
| 18 | Placeholder copy | NEEDS HUMAN | The new landing has no placeholder pricing. Other UI, source and docs need the requested search and copy review. |

Real seeded-app screenshots, a full responsive and AA contrast audit, and browser verification have not been completed. Custom 404 and error pages are in `app/not-found.tsx` and `app/error.tsx`. No contact address was invented.
