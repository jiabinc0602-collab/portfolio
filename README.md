# Jia Bin Chen’s portfolio

A Vite portfolio with a playable neural chess evaluator, a project gallery, four Playground experiments, and a separate About page.

## Run locally

Use Node.js 22.12 or newer.

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

The build in `dist/` uses relative asset paths. The tests cover the chess rules and browser-model reference scores, GitHub calendar parsing, the Playground calculations, and Mini GPT and Fashion-MNIST inference against the Python fixtures. See the [model and media guide](docs/portfolio-assets.md) for training/export commands, tolerances, and asset replacements.

## Publish a build

For a Git-connected Vercel deployment, import the repository, use the **Vite** preset, set the build command to `npm run build`, and set the output directory to `dist`. Set the project’s production branch to the branch containing the approved site. Vercel also deploys `api/github-activity.js`, which uses the public profile without credentials.

From the repository root, sign in and deploy the site and its function together:

```sh
npx vercel login
npx vercel --prod
```

For the first CLI deployment, link the repository to your portfolio project. The settings in `vercel.json` point Vercel to the Vite build. When you own a domain, add it under the project’s **Settings → Domains**, then copy the DNS records Vercel shows into your registrar’s DNS settings. [Vercel deploy guide](https://vercel.com/docs/cli/deploy) · [Custom-domain guide](https://vercel.com/docs/domains/working-with-domains/add-a-domain)

## Update the site

- Edit the homepage intro, employment and education summary, tools, and project links in `index.html`. Edit the short bio and the dated `#now` entry in `about.html`. Change both the text and the `datetime` attribute on that entry’s `<time>` element.
- Update the public course list by year and term in `src/data/coursework.json`. The homepage supports an academic year and an individual semester or all semesters in that year.
- On Vercel, the calendar fetches the public GitHub contribution graph on page load. Vercel caches successful responses for 15 minutes before revalidation. The site labels and displays a bundled snapshot if the feed is unavailable or when you serve a static-only preview. `npm run update:github` updates that optional fallback. Run `npx vercel dev` to test the function locally.
- Replace `public/jia-bin-chen-resume.pdf` with the public copy when the résumé changes.
- Keep the bundled chess ONNX export and `src/chess.js` encoder aligned with the original training repo. Update its reference fixtures in `tests/chess.test.mjs` if the model changes.
- Tool and link icons come from [Devicon](https://github.com/devicons/devicon) and [Simple Icons](https://github.com/simple-icons/simple-icons). Their license files are in `public/icons/`.
