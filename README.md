# Curtain call

A murder logic puzzle for the browser. Place everyone on the floor plan, one per row and column, then name the murderer. It works on phones and offline, and needs no account or server.

## Play it on your computer

```
npm start
```

Then open http://localhost:8000. Opening `index.html` directly does not work, because browsers block the puzzle files that way.

## Put it online with GitHub Pages

1. Create a GitHub repository and push this folder to its `main` branch.
2. In the repository, open Settings, then Pages, and set Source to "GitHub Actions".
3. In the Actions tab, run "Test and publish" again if its first run failed because Pages was not on yet.

After that, every push to `main` runs the tests and updates the site. If a test fails, the site stays as it was.

To install it on an iPhone, open the site in Safari, tap Share, then Add to Home Screen.

## Add a case

```
npm run new-case -- grand-theatre-1 grand-theatre-3 "Final night at the Grand Theatre" 42
npm test
```

This keeps the floor plan, cast and house rule of `grand-theatre-1` and finds new positions and clues. The last number is a seed: change it to get another case. Generated cases have one solution, but nobody has judged how hard they are, and their hints only reveal positions. Write reasoning into `hints` to improve them.

For a new floor plan, copy a file in `puzzles/`, edit it, and add it to `puzzles/index.json`.

- `areas`: one letter per square, matching `areaInfo`
- `objects`: `.` floor, `C` chair, `R` rug, `T` table, `S` shelf, `K` crate, `L` plant, `B` barrel, `M` mirror, `N` microphone, `~` water (use `~` in `areas` too)
- `rule`: the house rule as shown on the page. `ruleType` says how it is checked: leave it out for "starred people were in starred areas", or use `balance` for "as many starred people west of the middle column as east of it", `liar` for "one starred person's statement is false, and that person is the murderer", or `swap` for "exactly two starred people changed places"
- `event`: only for `swap`, the moment they changed places, as in "the blackout". Clues then take `"when": "before"` or `"after"`, and one without it must hold at both times. `answer` gives the squares after the event, plus `swap` with the two ids
- `marks`: optional words on the plan, each as text, x and y
- `people`: names run A, B, C and so on in order, and the victim's starts with V. Each `id` is the first letter of the name
- `answer`: row times grid size plus column, both counted from 0

## Where things are

| Path | What it does |
|---|---|
| `src/engine.js` | Rules, clue wording and solver, with no screen code |
| `src/app.js` | The game on screen |
| `src/art.js` | Drawings of objects and faces |
| `puzzles/` | One file per case |
| `tests/` | Checks that each case has exactly one solution and needs its house rule |
| `tools/generate.mjs` | Makes new cases |
| `sw.js` | Offline play |

## Good to know

- Answers are in the puzzle files, so a curious player can look them up.
- Progress is saved in each player's own browser.
- The two fonts in `assets/` are under the SIL Open Font License, included beside them. The project itself has no licence yet: choose one before inviting others to reuse it.
