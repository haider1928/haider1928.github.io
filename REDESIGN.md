# Website redesign

## Direction

Make haidermohsin.com more persuasive for international clients while remaining welcoming to Lahore clients and students. Keep Haider Mohsin's personal brand and present custom software, custom AI systems, and pentesting/security reviews as three clear service lanes.

**Designed, not generated:** every visual and animation should feel deliberately art-directed and tied to real product behavior. Prefer authentic, sanitized project UI and custom composition over generic AI imagery, template-like effects, or decoration without a purpose. Never invent client outcomes, adoption, or performance metrics.

## Session 1 — Hero

Three headlines were considered: “I build software that works.”, “I build custom systems for businesses.”, and “Software, AI, and security—built to work together.” The plainest strong option is **“I build software / that works.”**

The hero is limited to the navigation, two-line headline, one sentence, one primary action, one work link, and product proof. It uses the user-supplied laptop image, a real Roast & Bean demo-page screenshot fitted to its display, and a rounded transparent cutout derived from the supplied BoardReady phone screenshot. The original source images remain unchanged. `ChatDemo.tsx` remains in the project for Session 3.

## Session 2 — Scroll story

Added a three-chapter, desktop-pinned GSAP ScrollTrigger sequence directly after the hero. Build scrolls a full-page Roast & Bean screenshot within the laptop display, Automate shows a sample booking desk and static social inbox, and Break transitions a local security-demo screenshot from one finding to its fixed state. Every chapter has a three-word title, one sentence, one link, and clearly labeled demo data. The same laptop image is used throughout; mobile and reduced-motion layouts stack the chapters without pinning.

## Six-point plan

1. **Strengthen the positioning and hero.** Lead with clear, credible value for international buyers and make the three service lanes easy to understand. The hero pairs the user-supplied laptop image with the latest supplied BoardReady phone image.
2. **Clarify the service paths.** Explain custom software, custom AI systems, and authorized security reviews as distinct offerings, with a relevant next step for each. Keep security-review authorization explicit and agree scope before any testing.
3. **Make selected work compelling and honest.** Present independent builds and demos as such, explain Haider's contribution, and use distinctive project/service covers grounded in real product interfaces. Do not imply client work or results that have not been verified.
4. **Simplify navigation and project intake.** Make Services, Work, Pricing, and About the primary navigation, with a prominent Start a project action. Keep secondary destinations accessible. Let guests submit a brief; require name, reply method, service lane, and a short description, with budget and timeline optional. Autofill profile details for signed-in users where available.
5. **Make pricing and scope transparent.** Show public prices in USD, allow Pakistan-based clients to request PKR quotes, and explain inclusions and that final scope and quote follow review of the brief.
6. **Use purposeful motion and finish the experience.** Keep one distinctive interaction supported by restrained scroll and hover motion. Ensure mobile behavior, keyboard access, and `prefers-reduced-motion` support; avoid animation that competes with the content.

The authenticated client portal and admin experience are a separate later phase, not part of this public-site redesign slice.

## Progress

### Done in the current work

- Replaced the crowded homepage hero with a two-line headline, concise service sentence, one main action, one work link, and the supplied laptop and BoardReady phone images.
- Enlarged the laptop about 20%, restored the desktop-only navigation CTA, and removed the empty bottom rule.
- Kept the user-supplied source images unchanged; the hero now uses a transparent rounded PNG cutout derived from the BoardReady phone JPEG.
- Replaced the first supplied phone visual with the user's latest BoardReady phone image, also copied unchanged.
- Captured and reviewed the hero at 1366x650 and 390x844; the laptop remains visible at both sizes.
- `bun run typecheck` and `bun run build` pass.
- Kept the Instagram-style scripted conversation replay in `ChatDemo.tsx` for Session 3; it is no longer part of the hero.
- Added a guest-friendly project brief form with optional budget/timeline, signed-in profile autofill, and an authorization confirmation for security-review requests; authorization is validated server-side.
- Simplified the primary header navigation and made Start a project the prominent action; retained secondary destinations in More and updated footer labels.
- Changed the featured-work heading to “Selected builds,” added a project-cover hover treatment, and made page-header eyebrows visible.
- Clarified on the packages page that prices are in USD and PKR quotes are available on request.
- Updated the contact page to lead with the project brief while retaining direct contact alternatives.
- Replaced the hero's dot grid with a solid `#15181D` field and a restrained lime radial glow behind the laptop.
- Built an interactive, clearly labeled Roast & Bean storefront demo with sample coffee products and a non-checkout cart interaction; captured its desktop page for the laptop display.
- Fit the storefront screenshot to the laptop's screen area and enlarged the BoardReady phone while keeping its source JPEG intact and the derived PNG's outside pixels transparent.
- Captured and reviewed the hero at 1366×650 and 390×844; verified the 390px document has no horizontal overflow.
- Shifted the hero phone clear of the main screen content at desktop and mobile sizes while keeping it fully in-frame on mobile.
- Added the pinned Build / Automate / Break story, full-page storefront scroll, sample booking dashboard, static scripted chat, and local-only security finding/fix.
- Added real screenshots of the local demo pages to the laptop and phone displays; no external site is tested.

### Partly done

- **Later demo proof:** `ChatDemo.tsx` remains a clearly labeled scripted prototype, not a recording or live connection to the Instagram bot. Review approved, sanitized examples before Session 3.
- **Work visuals:** a hover treatment exists, but the final custom project/service covers and authentic UI-based thumbnails are still needed.
- **Intake and pricing:** the form behavior and USD/PKR note are in place; detailed service-path copy, package inclusions, and the broader public conversion flow still need review.
- **Motion:** the hero has been checked at 1366x650 and 390x844; the full site still needs keyboard and mobile-visual verification.

### Next

1. Review sanitized Telegram and Instagram bot screenshots or transcripts, then make the scripted replay accurate to the approved demo behavior without exposing customer or private framework data.
2. Confirm project labels and current status before presenting other builds.
3. Refine the three service pages and pricing details, keeping claims factual and security authorization clear.
4. Verify the complete public flow on mobile and desktop, including keyboard interaction and reduced-motion behavior; fix any issues found.
5. Keep the authenticated client portal for its separately scoped phase.

## Files changed in the current work

- `src/components/site/ChatDemo.tsx` — scripted conversation replay, pause control, and reduced-motion rendering.
- `src/components/site/ProjectBriefForm.tsx` — guest project brief, optional budget/timeline, profile autofill, and security authorization confirmation.
- `src/components/site/SiteHeader.tsx` — simplified primary navigation, More menu, and project CTA.
- `src/components/site/SiteFooter.tsx` — Work and Pricing destination labels.
- `src/components/site/cards.tsx` — project-cover hover treatment and page-header eyebrow rendering.
- `src/routes/index.tsx` — simplified homepage hero with the supplied laptop and BoardReady phone images; Selected builds heading and cover grouping.
- `src/components/site/ScrollStory.tsx` — three responsive demo chapters with reversible desktop ScrollTrigger motion.
- `src/styles.css` — hero composition, laptop screen fit, story pinning and scroll viewport, device layout, mobile stacking, and reduced-motion behavior.
- `src/lib/seed.ts` — plain two-line hero headline and concise service description.
- `public/media/hero-laptop-coffee.png` - user-supplied laptop image, copied unchanged.
- `public/media/hero-boardready-phone.jpeg` - latest user-supplied BoardReady phone image, copied unchanged.
- `public/media/hero-boardready-phone-cutout.png` — rounded transparent cutout derived from the unchanged BoardReady source JPEG.
- `public/media/roast-bean-screen.png` — desktop screenshot of the interactive Roast & Bean demo page.
- `public/media/roast-bean-fullpage.png` — full-page screenshot that scrolls inside the story laptop display.
- `public/media/bookings-dashboard.png`, `public/media/social-inbox-screen.png`, `public/media/security-finding.png`, and `public/media/security-fixed.png` — screenshots of the labeled local demos.
- `public/demos/roast-bean.html` — local, labeled storefront demo with sample products and a disabled checkout.
- `public/demos/bookings-dashboard.html`, `public/demos/social-inbox.html`, and `public/demos/security-lab.html` — local sample dashboard, static scripted chat, and a test fixture that never contacts an external site.
- Roast & Bean photos are from Unsplash under the [Unsplash License](https://unsplash.com/license): [photo 1498804103079-a6351b050096](https://images.unsplash.com/photo-1498804103079-a6351b050096), [photo 1559056199-641a0ac8b55e](https://images.unsplash.com/photo-1559056199-641a0ac8b55e), [photo 1447933601403-0c6688de566e](https://images.unsplash.com/photo-1447933601403-0c6688de566e), and [photo 1511920170033-f8396924c348](https://images.unsplash.com/photo-1511920170033-f8396924c348).
- `public/media/hero-laptop.png` and `public/media/hero-screen-art.svg` - earlier laptop visual assets retained but no longer used in the hero.
- `public/media/boardready-homescreen.png` and `public/media/boardready-quiz.png` — original phone screenshots from the public BoardReady repository, retained for later use.
- `src/routes/contact.tsx` — project brief as the primary contact path with direct alternatives retained.
- `src/routes/packages.tsx` — USD pricing and PKR-on-request clarification.
- `src/styles.css` — conversation, menu, cover, and motion styles.
- `src/lib/submission-schema.ts` — server-side security-review authorization fields and validation.
- `src/test/submission.test.ts` — authorization validation regression coverage.

No dependency manifests or live-site data were changed. The generated setup SQL is regenerated from `src/lib/seed.ts`.

## Decisions and reasons

- **International clients first; Lahore clients and students remain welcome:** reflects the agreed audience without excluding local inquiries.
- **Three service lanes, not a “jack of all trades” label:** makes the range legible without using wording that could undermine trust.
- **Project brief as the main conversion:** collects enough information to respond while allowing guest access and keeping budget/timeline optional.
- **USD publicly, PKR quote on request:** preserves the agreed international pricing presentation and local flexibility.
- **Selected builds and explicit demo labels:** provides proof without implying unverified client relationships or outcomes.
- **User-supplied product visuals:** use the laptop and BoardReady phone images exactly as provided rather than composing or editing screenshot artwork.
- **A distinctive scripted chat interaction, not a fake live chat:** gives the hero motion while staying honest until authentic bot material is reviewed.
- **Authorization confirmation for security requests:** establishes a server-validated guardrail; it does not authorize or initiate testing by itself.
- **Portal deferred:** keeps the current scope focused on public acquisition; authenticated portal workflows have not been reviewed in this phase.
- **Existing GSAP/CSS approach retained:** adds motion without installing another animation dependency or introducing a competing animation stack.

## Validation status

- `bun run typecheck` — passed on the current worktree.
- `bun run build` — passed; emitted existing route-export and `vite-tsconfig-paths` optimization/configuration notices.
- Chromium screenshots at 1366x650 and 390x844 were reviewed; mobile `scrollWidth` remains 390px.
- Desktop scroll positions verified Build → Automate → Verify/fixed, then reversed back to Automate. Mobile and reduced-motion modes show all chapters without pinning.
- Roast & Bean cart, booking request review, static chat state, and the local finding/fix flow were checked without contacting an external target.
- The Roast & Bean demo's Add to bag interaction was exercised locally; checkout remains disabled.
- Focused submission tests — passed (5 tests), including the security authorization requirement.
- Changed-file ESLint — passed with a fast-refresh warning in `src/components/site/cards.tsx`.
- `git diff --check` — passed.
- Full Vitest suite — did not complete: default fork workers timed out; a single-thread attempt also ran too long and was stopped.
- Full repository lint — not clean because of existing formatting errors under `oldgraphics`; changed files were linted directly.
- Browser visual verification — completed against the local preview at the requested desktop and mobile viewports.

## Still needed from Haider

- Sanitized screenshots or short transcripts from the Telegram demos (Acme Clinic and Bella Bridal) and the Instagram Haider Mohsin demo bot. Show only data approved for public use; remove patient/customer identifiers and private framework details. These will be references for accurate visuals, not automatically published screenshots.
- Confirmation of the current status and permitted public description of any project before it is featured. Do not promote Ozmed as a flagship project based on the current direction.

## Guardrails

- Do not deploy or otherwise change the live site as part of this work.
- Do not invent client results, testimonials, adoption, performance claims, or metrics.
- Keep demo and independent-build labels accurate; sanitize all public-facing examples.
- Do not expose private bot framework architecture, customer/patient data, or credentials.
- A security-review authorization checkbox is not permission to test a target; scope and authorization must still be confirmed separately.
