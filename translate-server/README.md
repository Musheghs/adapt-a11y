# LibreTranslate for the Adapt demo

Chrome and Edge on computers translate on the device. Safari, Firefox and phones can't, so the demo sends their translations to a [LibreTranslate](https://libretranslate.com) server you run yourself: open source, free, and the page's text never leaves your machine.

The demo is already wired to it: `demo/index.html` and `demo/docs/index.html` load Adapt with `data-translate-url="http://localhost:5055"`.

## 1. Install Docker (once)

If Docker isn't installed yet, either:

```bash
brew install --cask docker
```

then open **Docker** from Applications and wait for the whale icon in the menu bar to stop animating. Or, without Docker Desktop:

```bash
brew install colima docker docker-compose
```

```bash
colima start --memory 4
```

## 2. Start the server

```bash
cd translate-server
```

```bash
docker compose up -d
```

The first start downloads the language models for the 15 languages in `docker-compose.yml` (about 2 GB, a few minutes). Watch it:

```bash
docker compose logs -f
```

It's ready when the log says `Running on http://0.0.0.0:5000` (that's inside the container; on your Mac it's port **5055**, because macOS's AirPlay Receiver already uses 5000). Later starts take seconds; the models stay in a Docker volume.

## 3. Check it answers

```bash
curl -s localhost:5055/translate -H 'content-type: application/json' -d '{"q":"Make any website readable","source":"en","target":"es"}'
```

You should get back `{"translatedText":"…"}` in Spanish.

## 4. Try it in the demo

Start the demo (`npm run dev`) and open the panel: **Adjust › Reading and Listening › Translate This Page**.

- **Safari or Firefox:** the card says "By LibreTranslate. The page's text is sent there." Choose a language.
- **Chrome:** Chrome translates on the device first. To show LibreTranslate in Chrome, open http://localhost:5699/?translate=service

With the server stopped, Adapt notices within a few seconds and falls back to explaining the browser's own Translate. Nothing breaks.

## Stop it

```bash
docker compose down
```

`docker compose down -v` also deletes the downloaded models.

## Languages

Edit `LT_LOAD_ONLY` in `docker-compose.yml` and run `docker compose up -d` again. Codes are LibreTranslate's (`en`, `es`, `zh`, `zt` for Traditional Chinese…); `curl -s localhost:5055/languages` lists what's installed. Adapt offers exactly those languages in its list.

## On a real site

Run the same container on a server behind HTTPS, then:

```html
<script
  src="/js/adapt.js"
  data-translate-url="https://translate.example.com"
  defer
></script>
```

For a public server, turn on API keys (`LT_API_KEYS=true`, then `data-translate-key`) or rate limits (`LT_REQ_LIMIT`), so others can't use it for free. See LibreTranslate's [installation guide](https://docs.libretranslate.com/guides/installation/).
