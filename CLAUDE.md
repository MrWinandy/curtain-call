# Curtain call: notes for Claude

A murder logic puzzle for the browser: plain HTML, CSS and JavaScript modules, no dependencies and no build step. The README covers running, publishing and adding cases.

## Decisions so far

- Website on GitHub Pages first. An iOS app comes later, only if people keep playing.
- Original theme, title, characters and art. Do not use the Murdoku name, characters or book pages.
- Every case has exactly one solution, and its house rule must be needed to reach it.
- The house rule is always shown on the page.
- Characters' names follow the alphabet: the first begins with A, the second with B, and so on. The victim's begins with V. A person's `id` is that letter.

## Working on it

- Run `npm test` before each push. A push to `main` publishes the site.
- Keep rules and clue wording in `src/engine.js`, screen code in `src/app.js`, drawings in `src/art.js`.
- House rules are checked in `src/engine.js` too, chosen by `ruleType` in the puzzle file. A new one needs its logic in `solve` and in `keepsHouseRule`.
- In `liar` cases, starred people make claims and the murderer's is false. Give them only clues whose opposite is one simple test (`CLAIMS` in `tools/generate.mjs`); `rules` throws on the others.
- In `swap` cases the board stores the squares after the event (`state.pos`). The before view is worked out from the chosen pair, never stored. Starred people's clues, and clues that mention them, always say when.
- A new clue type needs both its wording (`clueText`) and its logic (`rules`) in `src/engine.js`, and an entry in `tools/generate.mjs` if generated cases should use it.
- A new file the game loads must be added to the lists in `sw.js` and, if it is outside the copied folders, in `.github/workflows/pages.yml`.
- Progress is saved under `case:<id>`, so do not rename the id of a published case. It stores people by letter: `formerIds` in `marigold-1` maps its old letters to the new ones, so games started before the change still open.
- Check changes at phone width (375 px) as well as on desktop.

## Difficulty of the cases

Judged by working each case through by hand and with a solver that only uses human steps. No player has timed them yet, and the game does not show a difficulty.

- `grand-theatre-1`: hard. Direct deductions leave 69 possible squares across the nine people, so the first "suppose" comes early, on an open board.
- `grand-theatre-2`: medium. The key is that Greta, Agnes and Elise fill columns 1, 6 and 7. Direct deductions then leave 25 possible squares, and one "suppose" step settles it.
- `marigold-1`: meant to match `grand-theatre-1`. Its first version, never published, matched on squares left (64 against 68) but Jeff found it much harder. So squares left is a poor measure. Counting the cases a player must try, using only simple deductions, showed the gap: 9 for `grand-theatre-1`, more than 40 for that version. The current version has 9.
- `radio-1` and `magpie-1`: meant to match `grand-theatre-1`. Counting "suppose this suspect lied" as a case, they need 9 and 8 cases. Jeff played the preview that holds both and called it great.
- `meridian-1` and `palazzo-1`: meant to match `grand-theatre-1`. Same count, with "who changed places?" as one more unknown: 9 and 10. In `palazzo-1`, two of the three possible pairs fall to a short row argument. Jeff has played `meridian-1` and loved it. He has not played `palazzo-1` yet.

## Known gaps

- The project has no licence yet.
