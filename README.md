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

## Player feedback

The game menus and selected places on the city map link to `/golf/feedback.html`. The form sends suggestions, bug reports, and reference photos to the same-origin `POST /golf/feedback` route on the portfolio host. Deploy the portfolio feedback route and database migration before publishing the form. The host's `npm run feedback` command lists submissions and can export a selected photo for a map update.

## Social

Publish the updated `golf-server` relay from the portfolio host alongside the city assets. The relay advertises support for direct messages and session crews when admitting a guest. Golf invitations use the existing room connection.

## Graphics and local review

High quality requests WebGPU for nearby directional shadows, contact shading and the final color pass. The city retains WebGL 2 for its GLSL materials, interiors and cockpit views. The extra pass disengages under sustained load. Model previews and the school gallery use Three's WebGPU renderer when available. Append `?renderer=webgl` for the compatibility path. Use `?q=high&renderer=webgpu` to test WebGPU on supported hardware. Inspect `#view`'s `data-renderer` for the active city path.

On a local server, open `/golf/dev-world.html?at=-500,400,-1.52,1.9,0&q=high&hud=0` to check the Fairchild ranch. Drag to look around, use WASD to move and Q/E for height. Another view at `at=-501,379,-1.81,1.7,0.08` faces the split-level garage. Check the same locations with `&renderer=webgl`. Desktop reference images are review inputs and are not shipped.

The lazy renderer shares the vendored Three r187 core. To reproduce `vendor/three.webgpu.js`, run this in a temporary directory and copy only the generated file to `public/golf/vendor`, retaining the bundled license.

```sh
npm install --ignore-scripts --no-save three@0.187.0 esbuild@0.28.2
echo "export { WebGPURenderer } from './node_modules/three/build/three.webgpu.js';" > gpu-entry.js
node_modules/.bin/esbuild gpu-entry.js --bundle --format=esm --minify --external:./three.core.js --outfile=three.webgpu.js
```

## Local activities

The 2026 street references for views 0069–0084 informed twenty house fronts across Boyd, Borden, Deringer and Fairchild. Grand Drive uses views 0964 and 0966. The Graves Street store uses south frontage view 1531, the mapped entrances, the roof and lot orthophoto, and a supplied interior view. Most other residential details follow the shared material and geometry rules.

Street view in the MacBook preview asks its local server for nearby camera crops. The server only accepts same-origin requests, and the release contains no reference photographs or photo index. Direction and distance refer to the camera site. Coverage and viewing angles vary.

City Line is a fictional eight-stop express. Homes and land use the local wallet. The custom lot is an addition to that browser's map on reload and is not synchronized between players. Game day uses simulated games driven by the client clock. Local sky effects leave the room simulation unchanged. The airport exhibit, flyover and moored skiffs are scenery. The Fast Lane arcade and wildlife journal are independent of shared gameplay. Wildlife photos stay in memory until reloading unless downloaded.
