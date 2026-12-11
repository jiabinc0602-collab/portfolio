# Jia Bin Chen’s portfolio

A static portfolio with a playable chessboard and an in-browser ONNX demo of my neural chess evaluator.

## Run locally

Use Node.js 22.12 or newer.

```sh
npm ci
npm run dev
```

`npm test` checks chess rules and encoding, compares WebAssembly predictions with desktop reference scores, and validates GitHub calendar parsing. `npm run build` writes the static site to `dist/`. Run `npm run preview` to serve that build locally.

## Edit the site

- Update the homepage intro, repository links, tools, and experience in `index.html`. The chessboard and browser benchmark also live on the homepage. Edit the bio, current interests, and hobbies in `about.html`.
- Playground drafts live in `src/data/experiments.json`. The renderer in `src/playground.js` is disconnected from the site build.
- Update coursework by year and term in `src/data/coursework.json`. Each course has a `code`, `title`, short `summary`, and Stony Brook `source` URL, with an optional `tools` list. Keep grades and identifiers in the private transcript.
- Run `npm run update:github` to refresh the bundled activity snapshot from the public GitHub profile, then rebuild. The calendar shows the snapshot date and links to the current profile graph.
- Replace `public/jia-bin-chen-resume.pdf` with a public copy when the résumé changes. Both résumé links use this file.
- The V2 model in `public/models/chess-evaluator.onnx` includes the original ONNX export’s external weights. If the model changes, update the reference scores in `tests/chess.test.mjs` and keep the browser encoder aligned with the model’s training encoder.
- Local brand icons are sourced from Devicon and Simple Icons. License files are in `public/icons/`. [Devicon](https://github.com/devicons/devicon) · [Simple Icons](https://github.com/simple-icons/simple-icons)
