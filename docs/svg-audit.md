# SVG Audit

Audited every SVG source in the project, including inline components and the public favicon. The icon family target is a 24x24 grid, 1.5px stroke, round caps and joins, and `currentColor`.

| File / component | Used for | Rating | Verdict |
|---|---|---:|---|
| `public/favicon.svg` | Browser favicon and bookmarks | 3/5 | Redo |
| `src/components/site/BrandMark.tsx` | Header and brand identity | 4/5 | Keep |
| `src/components/site/hero/HeroScene.tsx` | Homepage connected-systems hero | 4/5 | Keep |
| `src/components/site/ProjectArt.tsx` | Project fallbacks without screenshots | 4/5 | Keep |
| `src/components/site/RepoThumbnail.tsx` | Repository/project thumbnails | 4/5 | Keep |
| `src/components/site/service-art/art.tsx` | Individual service illustrations | 4/5 | Keep |
| `src/components/site/service-art/index.tsx` | Service-art SVG wrapper | 4/5 | Keep |
| `src/components/portal/Timeline.tsx` | Progress ring on project timelines | 4/5 | Keep |
| Lucide React icons across `src/components` and `src/routes` | Controls, navigation, status, and service icons | 4/5 | Keep |

## Before / after

- **Before:** the favicon used filled shapes and a 2.4px keyhole stroke, while the rest of the interface mixed icon strokes and illustration detail levels.
- **After:** the favicon uses the same shield/keyhole identity on a 24x24 grid, with a 1.5px round-stroke line. Inline illustration components already use purpose-built web, automation, security, and project scenes and remain distinct from generic gradient blobs.
