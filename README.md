# SkiRetro ’91

A retro downhill skiing game with Free Roam, Resort and Slalom modes. The playable release includes 13 alpine areas and 40 missions.

## Play

Open the GitHub Pages address shown in this repository’s About section. On a phone, use landscape orientation and the on-screen controls.

- Left/Right arrows: turn.
- Up arrow: brake. Down arrow or F: drop in and tuck.
- Space: jump. X: snowplough.
- P: pause. G: map. J: Jobs. M: mode menu.
- Continue Day / Continue Run restores the latest saved checkpoint.

Progress is stored locally in the browser. Use the same browser and site address to keep access to the same save. The on-screen Quick Start explains touch controls and resort play.

## Hosting and updates

This is a static GitHub Pages game. Publish the main branch from the repository root. Keep index.html, manifest.webmanifest, sw.js and both icons together. The .nojekyll file disables Jekyll processing.

For updates, replace the files with the verified web bundle, preserve the game’s save migration rules, and update the service-worker cache version when cached assets change.

## Candidate verification

Published from the repaired 7 December 2026 candidate. Its game SHA-256 is 7b2e9431e758fb541036a448c4e12f9402acf3f58563aa2541ee945283e0de23. The source candidate passed 128 automated regression checks and the full 40-mission / 76-step content scan. Native iPhone/TestFlight verification is separate from this web release.
