# Brandon Washington's portfolio

The site at [brandonnassir.github.io](https://brandonnassir.github.io). It's plain HTML, CSS and JavaScript, with no build step. GitHub Pages serves it from the `main` branch, so anything pushed to `main` is live a few minutes later.

## Where things are

| File | What it holds |
| --- | --- |
| `index.html` | The home page: the board, the project tiles, about, skills and contact |
| `projects/` | One page for each project |
| `assets/site.css` | Every style. Colors and fonts are set once at the top |
| `assets/site.js` | The Stratego replay |
| `income-and-schools/` | The Income and schools dashboard and its write-up of what changed. These are built files, copied from the `docs` folder of the [wca-project](https://github.com/brandonnassir/wca-project) repo. Change them there, then copy them here |
| `assets/speed-bumps/` | The map, charts, data and one-page summary for "NYC speed bumps" |
| `assets/img/` | Previews (880 by 560 pixels), the headshot, the tab icon and the share image |
| `resume/` | The resume behind the Resume link. Both files are the same, so that older links still open it. When it changes, replace both |
| `embedding_project.html` | The full analysis behind "How AI sees math problems". It uses the older `style.css` and `images/` |

## Updating a project

1. Open its page in `projects/`.
2. Keep the order: the problem, what I built, what came of it. If a part isn't written yet, leave it out. `projects/nyc-speed-bumps.html` has all three.
3. If the preview changes, save the new one over the old one in `assets/img/` at the same size.
4. If its one-line description changes, update its tile in `index.html` too.
5. To show a different Stratego game, replace the setups and moves at the top of `assets/site.js`.

## Updating the NYC speed bumps data

1. Run the notebook in [nyc-speed-bumps](https://github.com/brandonnassir/nyc-speed-bumps).
2. Copy `summary.json`, `map.json` and `waiting_list.csv` from its `results/` folder into `assets/speed-bumps/`. The map and charts read them.
3. Update the numbers in the page's text, its tables and the one-page summary by hand.

## Adding a project

1. Copy a page in `projects/`, rename it and fill it in.
2. Copy a `tile card` block in `index.html` and point it to the new page.
3. Add the page to `sitemap.xml`.

## Before pushing

- Open every link while signed out.
- Check the pages at phone and laptop widths.
