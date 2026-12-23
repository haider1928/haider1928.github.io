# haidermohsin.com: redesign master plan

Put this in the worktree next to REDESIGN.md and commit it. Run one session per step, in order. Where the two files differ on design or motion, this file wins.

## Context for Copilot

- Haider Mohsin, Lahore. Independent builder: custom software, custom AI systems, authorized security reviews. All three are equal lanes.
- Audience: international clients first; Lahore clients and students welcome.
- No client work yet. About 4 years of learning and building. Proof comes from real, working projects (github.com/haider1928).
- Already done on the branch: see REDESIGN.md (chat replay, brief form, simpler nav, USD/PKR note). Nothing is deployed.

## What is wrong now

- **No proof on screen.** Almost every visual is a flat SVG diagram, so nothing looks built or running.
- **Art that looks like fake results.** "+42% more leads", "9 days", "94 out of 100", "4 h saved every week" appear inside illustrations. Remove them all.
- **Crowded hero.** Giant headline, chat panel, status pill, tags and a skills strip compete.
- **Home:** six near-identical cards, a huge marquee, and an offers block and closing banner with little in them.
- **Services:** a very long wall of cards; the AI Chat Assistant image is broken.
- **Work:** repeated placeholder art and "No description yet". Sargoshi-Whisper (a remote admin payload demo) can read as malware to a client: hide it from this page.
- **Pricing:** every feature is listed twice, and each card says "No bundle discount applied".
- **Achievements:** many "coming soon" labels, which makes it look unfinished.
- **About:** a text wall with no photo of Haider.

## Competitors: what to beat

| Site | Strength | Our answer |
|---|---|---|
| UI Trax | Outcome headline, live demos, service videos, founder photo | Real recordings of our own builds, and Haider's photo |
| Sanestix | Clickable workflow explorer, real tool logos | One scroll story covering all three lanes |
| Range IT | Intro video, project form, clear process, results | Clear process and form; no results we can't prove |
| Ozyr | One product, real interface screenshots | Real interfaces, one idea per screen |
| AMEVIX | Voice and chat demos, pricing tools | Fewer things, each one working |

Do not copy their words, layouts or assets.

## The idea: "Watch it work"

A straight-on transparent laptop cutout is the hero frame, with original abstract system-map artwork on its screen - not a website from Haider's GitHub. BoardReady's real screenshots appear independently beside it, never on the laptop. As the visitor scrolls, the story progresses:

1. **Build:** real BoardReady screenshots shown independently from the laptop; no recording is needed.
2. **Automate:** a phone slides in beside it with the Instagram demo.
3. **Break:** a recording of a test against Haider's own lab app, with a finding highlighted and then fixed.

None of the competitor homepages opened for this plan shows a security test.

## Rules

- Use real photos, screenshots and recordings where specified. The Session 1 laptop must be a cutout with a transparent background; record its source and licence when externally sourced. Do not draw the laptop in SVG or CSS, or invent numbers, clients or reviews.
- One idea per screen. Short sentences. Lots of space.
- Big motion is allowed in the scroll story. Everywhere else, keep it small.
- GSAP + ScrollTrigger, already in the project. Animate transform and opacity only.
- Mobile: no pinning; stack the three chapters. Respect reduced motion.
- Compress images and video; lazy-load anything below the first screen.
- Label demos as demos. No customer data or private bot architecture. Never deploy.

## Haider supplies (put in `public/media/`)

- The supplied straight-on laptop cutout already has a transparent background. Its sample dashboard was replaced with original abstract artwork; no website or screenshot from Haider's GitHub belongs on the laptop.
- BoardReady screenshots: source them from [haider1928/BoardReady](https://github.com/haider1928/BoardReady), including [`images/homescreen.PNG`](https://github.com/haider1928/BoardReady/blob/main/images/homescreen.PNG) and [`images/quiz.PNG`](https://github.com/haider1928/BoardReady/blob/main/images/quiz.PNG). Show them independently from the laptop and animate between them if more than one is used.
- A 10-second recording of the lab security test (no real targets, no secrets).
- A good photo of yourself.
- Real screenshots of 4 projects you are proud of.

## Sessions

Start each with: "Read SITE_PLAN.md and REDESIGN.md, check git status, and read only the files needed for this step."
End each with: "Screenshot at 1366x650 and 390px, fix the weakest problem once, run typecheck and build, update REDESIGN.md, commit. Don't deploy."

**1. Hero**
"Redesign the first screen: nav, a 2-line headline, one sentence, one button, one link, and a transparent laptop cutout with original abstract artwork fitted accurately onto its screen. Do not use a website or screenshot from Haider's GitHub on the laptop. Show real BoardReady screenshots independently beside the laptop and animate between them if there is more than one. Remove the status pill, tags, chat panel and skills strip. Offer 3 headlines and use the plainest strong one."

**2. Scroll story**
"Build the three-chapter pinned laptop story under the hero. Each chapter: a 3-word title, one sentence, one link. Transitions should be smooth and reversible."

**3. Instagram demo (chapter 2)**
"A phone: the app opens, the keyboard appears, a customer's message is typed key by key and sent, typing dots show for 1-2 seconds, the reply arrives. Then 2 time buttons, one tapped, and a 'booking request, awaiting approval' card. Messages under 10 words. Instagram-like, no copied logo. Pause button, 'Scripted demo' label."

**4. Rest of home**
"After the story: three service lanes, three real projects, a four-step process, the project form link. Remove the marquee, offers block and card grid."

**5. Work**
"Show 4 projects large, each with a real screenshot, the problem, what I built, and its status. Move the rest to a GitHub link. Hide Sargoshi-Whisper."

**6. Services and pricing**
"Three lanes with tabs, at most 4 services visible each. Fix the broken image and the duplicated features. Remove 'No bundle discount applied'. Don't change prices."

**7. About and Achievements**
"Add my photo to About. Merge the strongest real achievements into it and remove every 'coming soon' item."

**8. Contact, assistant, final pass**
"Check the brief form end to end locally, tidy the assistant page, then test every page on mobile, keyboard and reduced motion."
