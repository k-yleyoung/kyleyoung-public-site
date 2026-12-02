# Chillicothe CTA

[Play the game](https://kyleyoung.dev/cta) · [Controls and map credits](https://kyleyoung.dev/cta/about)

## Publish a change

Edit a file under `public/golf/` on the `cta-live` branch. Commit directly, or open a pull request targeting `cta-live` and merge it when it is ready. GitHub checks the browser code and builds the release. The production host checks for passing commits every two minutes and packages the map and assets. During a major GitHub Actions outage it can run the same website checks on the exact commit in an isolated container. Before publishing, it runs the candidate in isolated browsers and verifies movement between guests, reconnection, and admission from the waiting line. A failed check leaves the current game online.

| Change | Files |
| --- | --- |
| Loading screen and page layout | `public/golf/index.html`, `public/golf/golf.css`, `public/golf/artwork/` |
| Gameplay and rendering | `public/golf/js/` |
| City, houses and terrain | `public/golf/data2/` |
| Golf course | `public/golf/data/` |
| Controls, credits and notices | `public/golf/about.html`, `public/golf/licenses/` |

Edit the source files in those directories. The publisher generates the versioned asset URLs and the downloadable map ZIP. Existing sessions can keep loading their original asset versions.
