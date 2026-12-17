# UI notes

`src/styles/tokens.css` is the shared source for the dark palette, lime action color, spacing, type, radii, borders, and elevation. The Tailwind theme in `src/styles.css` maps utilities to those tokens; shared buttons, inputs, and cards keep their existing APIs.

Muted text uses `#b6bec8` on the dark surfaces for WCAG AA contrast. Keep lime for primary actions, active states, and focus. The portal sign-in backdrop animates only when reduced motion is not requested.
