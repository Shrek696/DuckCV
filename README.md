<p align="center">
  <img src="assets/duck.png" width="110" alt="DuckCV’s yellow duck wearing sunglasses">
</p>

<h1 align="center">DuckCV</h1>

<p align="center">Design your own CV. Completely free.</p>
<p align="center"><a href="https://shrek696.github.io/DuckCV/"><strong>Open DuckCV</strong></a></p>

![Twelve CV templates on the DuckCV start page](docs/screenshots/start-1440.png)

## How it works

1. **Pick a template**, or press **Try example** to see a finished CV.
2. **Write on the left.** The page in the middle is your real CV, updated while you type.
3. **Change the design on the right:** fonts, colors, columns, spacing and more. You can also ask the design agent.
4. **Press Download PDF.** There is no account, no payment and no watermark.

![The editor, with the text on the left, the CV in the middle and the design on the right](docs/screenshots/editor-1920.png)

## What you can do

- Choose between 12 templates and switch at any time. Your text always stays.
- Add a photo, your own sections and links. Rename, hide or drag sections into any order.
- Use 30 included fonts, search about 2,000 Google Fonts, or use a font file from your computer.
- Undo and redo everything.
- Get a PDF with real text that can be selected and searched. It is A4 or US Letter.
- See a warning when your text spills onto a new page, or when a font lacks a letter you use.
- Press **Save design** to get a `.duckcv.json` file. Open it later to continue, on any computer.

## The design agent

Write a wish in Swedish or English, such as “modern, blue, for an IT job” or “klassisk och svartvit”. You get three designs of your own CV. Apply one, then ask for changes such as “less color” or “make it fit one page”.

![Three designs suggested by the design agent](docs/screenshots/agent-designs.png)

- It uses a small open model, [Qwen3.5 0.8B](https://huggingface.co/onnx-community/Qwen3.5-0.8B-Text-ONNX), that runs on your own graphics card.
- Nothing is downloaded until you press **Start design agent**. The model is then fetched from Hugging Face once (489 MB, or 571 MB on some graphics cards) and saved in your browser.
- It only changes the design. It cannot see or change your text.
- It is a small model, so it sometimes misunderstands. You always choose what to apply, and Undo works. [See how it was tested.](docs/design-agent.md)

## Your privacy

Your CV text and photo stay in your browser. DuckCV has no server, no accounts and no tracking. Your work is saved in the browser so you can continue later, and **Delete everything** removes it.

DuckCV contacts other sites in two cases only, and never sends CV text or photos:

| When | Site | What is sent |
| --- | --- | --- |
| You choose a Google Font that is not included | jsDelivr (Fontsource) | The name of the font |
| You start the design agent | Hugging Face | A request for the model files |

As with any website, these sites and GitHub Pages can see your IP address.

## Browser

Use a recent version of Chrome, Edge, Firefox or Safari on a computer. The first visit to the editor downloads about 10 MB.

The design agent needs WebGPU, which works best in Chrome and Edge. Without it you get eight ready-made styles instead, and everything else works the same.

## Run it yourself

You need [Node.js](https://nodejs.org/) 24, [Rust](https://rustup.rs/) 1.100.1 and wasm-bindgen 0.2.130.

```sh
rustup target add wasm32-unknown-unknown
cargo install --locked wasm-bindgen-cli --version 0.2.130
npm ci
npm run build        # the finished site is in dist/
npx playwright install chromium
npm test
npx serve dist       # any static file server works
```

The page layout is made by [Typst](https://typst.app/), compiled from Rust to WebAssembly. The same engine draws the preview and the PDF, so they always match. The site itself is plain HTML, CSS and JavaScript.

## License

The code has the [MIT License](LICENSE). The duck logo is not included in that license.

| Part | License |
| --- | --- |
| Typst | Apache-2.0 |
| Transformers.js | Apache-2.0 |
| ONNX Runtime | MIT |
| Qwen3.5 0.8B | Apache-2.0 |
| The 30 included fonts, and Inter for the site | SIL Open Font License 1.1 |

The full list, with every license text, is in [THIRD_PARTY_NOTICES.txt](https://shrek696.github.io/DuckCV/THIRD_PARTY_NOTICES.txt).

DuckCV was built with AI. The person in the screenshots is invented.
