# Emoji grammar

A tiny visual language where a URL is a sentence, and every valid sentence is a picture.
Try it at **[emoj.fyi](https://emoj.fyi)**.

![A fox in the rain by lantern light, saying "Ship it on Friday"](docs/example.png)

    https://emoj.fyi/🦊🌧️🏮/💬Ship it on Friday

Pasted into a chat app, a link like that is designed to preview as the picture. Opened in a browser, it
starts the playground on that scene, so whoever receives it can change it and reply with their own.

## The language

| Part        | Needed   | Choices                                                                                              |
|-------------|----------|------------------------------------------------------------------------------------------------------|
| Characters  | 1 or 2   | 🦊 🐕 🐈 🐇 🦔 🐢 🦉 🦆 🐧 🐘 🦌 🐿️ 🦖 🐓 🐖 🐄 🐌 🦩 🦚 🤖 🐅 🐆 🐎 🐑 🐐 🐪 🦒 🦛 🦬 🦘 🐊 🦕 🐉 🐁 🦨 🦫 🦭 🐳 🐙 🦀 🐥 🦃 🦢 🦜 🦤 🐝 🦋 🦇 👻 ⛄ |
| Environment | optional | 🌧️ ❄️ 🌫️ ⛈️ ☁️ 💨 🌪️ 🏜️ 🌊 🌲 🏙️ 🍂 🌸 🌋 🫧 🪐 🏰 🏠                                                          |
| Lighting    | optional | ☀️ 🌙 🌅 🏮 🪩 🌈 🎆 🔥 🌌 🔦                                                                                 |
| Speech      | optional | 💬 followed by up to 140 characters of anything                                                       |

- Two characters stand left and right in the order given, facing each other: `/🐈🐁🏠/💬Hello lunch/💬Think again`.
  The second `/💬` is the second character's reply. Leave the first one empty for only the second to speak.
- Each emoji has one fixed role, so otherwise order does not matter: `/🏮/🌧️/🦊` redirects to `/🦊🌧️🏮`.
- Everything after 💬 is speech, including emoji and slashes. When typing a URL by hand, percent-encode
  `#`, `%` and any `?` that is not at the end. The playground does this for you.
- Emoji variation selectors are ignored and left out of URLs, where browsers show them as `%EF%B8%8F`. A few near-synonyms (🐶, 🌛) redirect to the main emoji.
- An emoji outside the vocabulary gives a 404. No character, more than two, or two of any other part gives a 400.
  Image URLs return a picture explaining the mistake.
- The same sentence always draws the same scene, until the code or art changes.

That makes 9,000 full scenes with one character and 450,000 with two, before anyone says anything.

## URLs

| URL         | Returns                                                               |
|-------------|-----------------------------------------------------------------------|
| `/🦊🌧️🏮`     | An animated SVG inside an `<img>`; otherwise a page with preview tags |
| `/svg/🦊🌧️🏮` | Always the animated SVG                                               |
| `/png/🦊🌧️🏮` | Always a still 1200×900 PNG                                           |

## Embedding

Any site can use the pictures directly, and scripts can fetch them too (CORS is open for images):

    <img src="https://emoj.fyi/svg/🦊🌧🏮/💬Hello" alt="A fox in the rain saying hello">

SVGs are animated; use `/png/` where SVG is not accepted. In Markdown, write spaces as `%20`.

Safari sometimes freezes the animation of an SVG in an `<img>`. If the movement matters, use an `<object>` instead:

    <object type="image/svg+xml" data="https://emoj.fyi/svg/🦊🌧🏮/💬Hello" role="img" aria-label="A fox in the rain saying hello"></object>

## Run it

Needs Node 20 or later. It uses `sharp` for PNGs and `obscenity` for the word filter.

    npm install
    npm start        # http://127.0.0.1:8033/
    npm test
    npx playwright install firefox chromium && npm run test:browser

To see a scene in a whole Firefox window, address bar included (needs `xvfb` and ImageMagick):

    npm run window -- '🦊🍂☀️/💬Hello' out.png

| Variable     | Default            | Purpose                                                  |
|--------------|--------------------|----------------------------------------------------------|
| `PORT`       | `8033`             | Port to listen on                                        |
| `HOST`       | `127.0.0.1`        | Address to listen on                                     |
| `PUBLIC_URL` | the request's host | Base of the image links in previews; set it when hosting |

PNG text uses the machine's own fonts. On Debian or Ubuntu, this covers most scripts and emoji:

    apt install fontconfig fonts-noto-core fonts-noto-cjk fonts-noto-color-emoji

## Hosting

`emoj.service` is the systemd unit behind emoj.fyi, and `./deploy.sh [ssh-host]` installs or updates it over
SSH as root. For your own copy, change `PUBLIC_URL` and `PORT` in the unit, and the port in `deploy.sh`.

- Each client can request 30 new PNGs a minute, drawn one at a time. Clients are told apart by Cloudflare's
  `cf-connecting-ip` header, so keep the app on localhost behind Cloudflare, or change `clientOf` in `limit.mjs`.
- Scenes are marked `noindex`, to keep what people write out of search results.
- `filter.mjs` refuses English slurs and sexual violence with a 422, and lets ordinary swearing through. It stops the
  obvious cases, not determined people. To block more words privately, put `BLOCKED_WORDS=one,two` in `/etc/emoj.env`.

## Code

| File          | Purpose                                                        |
|---------------|----------------------------------------------------------------|
| `grammar.mjs` | Vocabulary, parser and canonical form; shared with the browser |
| `render.mjs`  | Draws a scene as layered SVG                                   |
| `png.mjs`     | Turns a scene into a PNG, with a small in-memory cache         |
| `filter.mjs`  | Refuses hateful words                                          |
| `limit.mjs`   | Rate limit for new PNGs                                        |
| `server.mjs`  | HTTP routes and preview tags                                   |
| `index.html`  | Playground                                                     |
| `art/`        | Subject art                                                    |

To add a subject, put its Twemoji SVG in `art/`, named by codepoint, and add a line to `LEXICON` in `grammar.mjs`.
Its `mouth` is where the speech bubble points and `top` is the top of its head, in the art's 36×36 coordinates. If it
faces right, `facesRight` is the tip of its face. `lift` makes it hover. A new environment or lighting also
needs an entry in `render.mjs`.

## Licence

The code is under the [MIT licence](LICENSE).

The subject art in `art/` is from [Twemoji](https://github.com/jdecked/twemoji) 15.1.0, © Twitter, Inc and other
contributors, under [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/) (see `art/LICENSE-GRAPHICS`).
The fox, deer and robot have added bodies. Pictures made with it need that credit too.
