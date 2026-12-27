# Curtain call: notes for Claude

A murder logic puzzle for the browser: plain HTML, CSS and JavaScript modules, no dependencies and no build step. The README covers running, publishing and adding cases.

## Decisions so far

- Website on GitHub Pages first. An iOS app comes later, only if people keep playing.
- Original theme, title, characters and art. Do not use the Murdoku name, characters or book pages.
- Every case has exactly one solution, and its house rule must be needed to reach it.
- The house rule is always shown on the page.

## Working on it

- Run `npm test` before each push. A push to `main` publishes the site.
- Keep rules and clue wording in `src/engine.js`, screen code in `src/app.js`, drawings in `src/art.js`.
- A new clue type needs both its wording (`clueText`) and its logic (`rules`) in `src/engine.js`, and an entry in `tools/generate.mjs` if generated cases should use it.
- A new file the game loads must be added to the lists in `sw.js` and, if it is outside the copied folders, in `.github/workflows/pages.yml`.
- Progress is saved under `case:<id>`, so do not rename the id of a published case.
- Check changes at phone width (375 px) as well as on desktop.

## Known gaps

- `grand-theatre-2` was generated: its difficulty is unjudged and its hints only reveal positions.
- The project has no licence yet.
