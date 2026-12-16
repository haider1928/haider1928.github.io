# SVG Audit

Audited every SVG source in the project, including inline components and the public favicon. Ratings are an overall score for clarity, consistency, polish, and relevance to the service. The icon family target is a 24x24 grid, 1.5px stroke, round caps and joins, and `currentColor`.

| File / component | Used for | Rating | Verdict |
|---|---|---:|---|
| `public/favicon.svg` | Browser favicon and bookmarks | 4/5 | Keep |
| `src/components/site/BrandMark.tsx` | Header and brand identity | 4/5 | Keep |
| `src/components/site/hero/HeroScene.tsx` | Homepage connected-systems hero | 4/5 | Keep |
| `src/components/site/ProjectArt.tsx` | Project fallbacks without screenshots | 4/5 | Keep |
| `src/components/site/RepoThumbnail.tsx` | Repository/project thumbnails | 4/5 | Keep |
| `src/components/site/service-art/art.tsx` | 16:10 service-card illustrations | 4/5 | Keep |
| `src/components/site/service-art/index.tsx` | Responsive service-art SVG frame | 4/5 | Keep |
| `src/components/portal/Timeline.tsx` | Progress ring on project timelines | 4/5 | Keep |
| Lucide React icons across `src/components` and `src/routes` | Controls, navigation, status, and service icons | 4/5 | Keep |

## Before / after

- **Before:** service thumbnails used denser, inconsistent artwork; the favicon had filled shapes and a heavier keyhole stroke.
- **After:** service thumbnails share a 16:10 frame, a 24-grid 1.5px Lucide hero icon, a solid tinted surface, and a small set of supporting shapes. The favicon now uses the shield/keyhole mark with a 1.5px round stroke. Service thumbnails are decorative and hidden from assistive technology; the homepage hero has an accessible name.
