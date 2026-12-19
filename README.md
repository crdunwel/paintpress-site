# paintpress.app

The website for PaintPress, a paint-by-numbers game for iPhone and iPad made from your own photos. Plain HTML, CSS and one small script. No build step, no cookies, no analytics, and nothing loaded from other companies.

- `index.html`: the home page. The hero is a picture you can paint: it paints itself slowly until a visitor taps it.
- `privacy/`: the privacy policy, the address given in App Store Connect. Its sections match the Privacy page in the app sentence for sentence where they cover the same thing. Change both together.
- `support/`: answers and how to get in touch, the support address for App Store Connect.
- `404.html`: shown for any address that does not exist.
- `styles.css`: the look of a paint-by-numbers kit. The hero and the close sit on a deep green box with a linen texture, the picture is a canvas board, and the paints are glossy pots like the app's wells. Everything else is plain paper. `site.js`: the hero painting, and films that play only while on screen.
- `assets/fonts/`: Lilita One, the app's numerals, with its licence.
- `assets/video/`: four films recorded from the app on the iPhone simulator, each with a poster frame. `assets/shots/`: screenshots. `assets/styles/`: the eleven Art Style samples from the app, shown one at a time. `assets/steps/`: Riviera as a photo, as numbered spaces and as a finished Medium painting, taken from the app.
- `assets/share/`: `wide.jpg` (1200 x 630) is the only picture each page's tags name, so Messages shows it whole. `square.jpg` is for posting by hand. `source.html` is the page they are pictures of.
- `robots.txt`, `sitemap.xml`: for search engines. Change `lastmod` when a page changes.
- `llms.txt`: the same facts in plain Markdown for AI assistants. Keep it true when the app changes.
- `site.webmanifest`: the name and icons for a browser that saves the site.
- `CNAME`: the domain, `paintpress.app`. `.nojekyll`: serve the files as they are.
- `tools/hero.py`: draws the hero picture. Not published.
- `.github/workflows/pages.yml`: publishes the site on every push to `main`.

## Publishing

Every push to `main` publishes the site with GitHub Actions. The workflow copies the site into `_site`, leaving out `tools/`, this README and the workflow itself, checks that every page exists and every local link and picture resolves, and deploys to GitHub Pages. A broken link stops the deploy.

Every local link is relative, so the same files work at the project address, `https://<owner>.github.io/paintpress-site/`, and at the domain. The 404 page is served for any missing address, so it sets its own base for either one. Keep new links relative: `assets/…` from the home page, `../assets/…` from a page in a folder.

Once, when the repository is created:

1. Push `main`. In the repository's **Settings → Pages**, set **Source** to **GitHub Actions**. The site appears at the project address after the first run.
2. When `paintpress.app` is registered, enter it under **Custom domain** and turn on **Enforce HTTPS** once the certificate is issued.
3. At the registrar, point the apex domain at GitHub Pages with four `A` records, `185.199.108.153`, `185.199.109.153`, `185.199.110.153` and `185.199.111.153`, and optionally four `AAAA` records, `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153` and `2606:50c0:8003::153`. Add a `CNAME` record for `www` pointing at `<owner>.github.io`.

With a workflow publishing the site, GitHub reads the custom domain from Settings, not from the `CNAME` file, which is kept as a record of the domain. If the domain changes, update `CNAME`, every `canonical`, `og:url`, `og:image` and JSON-LD address, `sitemap.xml`, `robots.txt` and `llms.txt`. Until the domain works, links shared from the project address show no share picture, because the share tags name the domain.

## When the app is on the App Store

The app has no App Store address yet. Each page says "Coming soon". When it is approved:

- Replace the `Coming soon to the App Store` note in `index.html` with a link to the App Store address, styled as `.store` without `.soon`.
- Add `<meta name="apple-itunes-app" content="app-id=…">` to the home page's head.
- Add `downloadUrl` and `installUrl` to the app in the home page's JSON-LD.
- Change the closing section's sentence in `index.html`, and the status line in `llms.txt`.

## The pictures

The films and screenshots are from the app's own gallery pictures, which are CC0 photographs, never from a private photo. If the gallery changes and Riviera leaves it, record the films again from a picture that stays. The conversion film is trimmed while the app prepares the paper. Everything else plays at the speed it was recorded.

To record a film, run the app on a simulator with `-testing`, which uses an empty library, and record with `xcrun simctl io <device> recordVideo --codec=h264 film.mov`. Convert to a constant 30 frames a second at 590 pixels wide before cutting, because the simulator records only when the screen changes:

```sh
ffmpeg -i film.mov -vf "fps=30,scale=590:-2:flags=lanczos" -c:v libx264 -crf 16 cfr.mp4
ffmpeg -i cfr.mp4 -c:v libx264 -preset slow -crf 27 -movflags +faststart -an assets/video/name.mp4
```

To draw the hero picture again after changing `tools/hero.py`, which needs numpy and Pillow on this computer:

```sh
python3 tools/hero.py
```

It writes the picture into `index.html` and `assets/share/source.html`, and refuses a scene with a space too small to number.

To make the share pictures again:

```sh
chrome="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
"$chrome" --headless=new --hide-scrollbars --force-device-scale-factor=1 --window-size=1200,630 --screenshot=wide.png "file://$PWD/assets/share/source.html"
"$chrome" --headless=new --hide-scrollbars --force-device-scale-factor=1 --window-size=1200,1200 --screenshot=square.png "file://$PWD/assets/share/source.html?square"
```

Save both as JPEGs over the old ones.

To look at it on this computer, at the root and under the project path:

```sh
python3 -m http.server 8765
```

Open `http://localhost:8765/`. To try the project path, serve the folder above it and open `http://localhost:8765/paintpress-site/`.
