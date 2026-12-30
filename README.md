# Gran’s Inbox

**Safety & Accessibility**

Gran’s Inbox helps older women take a second look at a message that pressures them to send money. In this example, a 68-year-old woman is asked to pay that evening and keep it quiet. She worries about bothering her daughter and has been deleting the messages. Gran’s Inbox gives her specific words to point to and a plain-English note she can share with someone she trusts.

## Try it in 30 seconds

1. Open [Gran’s Inbox](https://driedsandwich.github.io/grans-inbox/) and press **Try an example** to fill in a clearly labeled sample message and see four signs. To try your own message right away, paste it in and press **Check message**. Sample mode checks for common phrases and needs no model download.
2. The page moves to **Signs to look at**, where the summary tells you how many signs were found. Read the quotes in the cards, then use **See family note** to see what you can share.
3. **Text to copy** shows the complete title, note, marked quotes, and reminder. **Copy annotated note** puts that exact text on your clipboard. You decide where to paste it.

## On-device AI

- **Model choice** — WebLLM 0.2.89 lists `Qwen3-0.6B-q4f16_1-MLC` at 1,403.34 MB of estimated VRAM for its default 4K context. We chose this instruction-following 0.6B checkpoint to fit near 1.5 GB and passed on `Qwen3-1.7B-q4f16_1-MLC` at roughly 2.0 GB and the 0.6B q4f32 variant at roughly 1.9 GB. [WebLLM model list](https://webllm.mlc.ai/models/)
- **Try live AI** — Press **Enable local AI** to let AI look for more signs on your device. This option needs a WebGPU browser with `shader-f16` support. The first download is about 335 MB for the model, plus runtime files and tokenizer assets. The browser caches model assets when available. Once **Local AI ready** appears, paste English text and press **Check message**. A sample message to try is “Could you send $85 for the rehearsal? Only the two of us need know.”
- **What the model does** — The shared phrase rules match explicit phrases. When a category is still unmarked, the model can suggest a quote. The app accepts a short exact substring for a known category and keeps preexisting rule matches. The model drafts a family note from the observed categories. That drafting prompt contains only the category descriptions. The app checks the draft format, accepts multiple sentences that start with “It asks me to”, and shows a rule-based note when a draft is unavailable.
- **Sample mode** — Check your own text with phrase rules while AI downloads or on devices without usable WebGPU. The example displays rule citations and a note prepared in advance using the CPU. It uses the same original Qwen3-0.6B checkpoint as the browser, with different quantizations. The example remains available after the model loads.

### Reproduce the saved note

Use the CPU binary `llama-completion` from llama.cpp **b13146** and the official Qwen3-0.6B Q8_0 GGUF. The tool verifies the weights’ SHA-256, uses the same note instructions and schema as the browser, disables GPU offload, and records the generated note verbatim in `src/core/sample-result.json`. It runs on the example only. Store the executable and weights outside this folder. [llama.cpp release](https://github.com/ggml-org/llama.cpp/releases/tag/b13146) · [Pinned GGUF revision](https://huggingface.co/Qwen/Qwen3-0.6B-GGUF/tree/23749fefcc72300e3a2ad315e1317431b06b590a)

```sh
curl -fL 'https://huggingface.co/Qwen/Qwen3-0.6B-GGUF/resolve/23749fefcc72300e3a2ad315e1317431b06b590a/Qwen3-0.6B-Q8_0.gguf' -o /tmp/Qwen3-0.6B-Q8_0.gguf
npm run sample:generate -- /path/to/llama-completion /tmp/Qwen3-0.6B-Q8_0.gguf
npm run build
```

## Build and publish

Vite builds a static TypeScript page. The WebLLM engine runs in a Web Worker. The browser and both agent entry points import the same JavaScript module for phrase matching, exact quotes, UTF-16 ranges, and the rule-based note.

```sh
npm ci
npm test
npm run build
npx playwright install chromium
npm run test:e2e
npm run preview
```

`npm run build` type-checks the TypeScript (`tsc --noEmit`) before Vite builds the site. The Playwright suite also checks a small touch-screen viewport.

Use Node.js 24 LTS. `npm run build` creates the files to serve in `dist/`. Relative asset paths let the same build run at a site root or at a GitHub Pages repository path such as `/<repo>/`. To publish your own copy, set **Settings → Pages → Source → GitHub Actions**, then manually run **Deploy Gran’s Inbox** in the Actions tab. The workflow builds and publishes only `dist/`. The Pages job reports the URL. [GitHub Pages workflow documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)

## Local tools for agents

```sh
node tools/check.mjs <<'EOF'
Could you send $85 for the lantern rehearsal? It has to be tonight.
EOF
```

For a local MCP client, start `node tools/mcp.mjs` using stdio from the source checkout. Use an absolute script path if your host starts the server from a different folder. Call `check_message` with `{"message":"..."}`. Both tools return `{ signals, familyNote }`. Each sign includes its kind, exact quote, inclusive start, exclusive end, and source. See [llms.txt](public/llms.txt) and [agent.json](public/agent.json).

## Privacy and limits

- Free to use. No account, analytics, advertising, external fonts, API keys, runtime backend, or automatic reports.
- Your message and results stay on your device. Closing or reloading the page, or pressing **Clear message**, clears them from the page. AI inference runs in the browser. Network traffic is for static files and the optional model assets. **Copy annotated note** writes the displayed preview to your clipboard only. The app keeps no saved copy. Your device controls how long the clipboard keeps the text.
- The tool marks possible signs. Ordinary messages can contain those signs, and pressure can also be present when the tool finds none. Read the full message with someone you trust before sending money. The tool cannot verify the sender or guarantee scam detection or safety. It provides no diagnosis or legal advice.
- The tool is designed for English and messages up to 1,800 UTF-16 code units. All examples are original. The app’s effects on decision-making and accessibility for the intended audience have yet to be tested with users.

## AI use disclosure and licenses

We used OpenAI Codex to help plan, implement, test, and document the app, and its built-in image generation to create interface concepts and the envelope illustration. Gran’s Inbox uses Qwen3-0.6B for on-device inference and for the saved CPU-generated note.

| Component | License |
| --- | --- |
| Gran’s Inbox source, original examples, docs, and project artwork | MIT |
| Qwen3-0.6B checkpoint, official Q8_0 GGUF and MLC conversion | Apache 2.0 |
| WebLLM, MLC TVM runtime, web-tokenizers, web-xgrammar | Apache 2.0 |
| MCP TypeScript SDK, Zod, Vite, loglevel | MIT |
| TypeScript 7, Playwright | Apache 2.0 |
| llama.cpp (optional CPU sample generator) | MIT |

See the project [LICENSE](LICENSE), the browser notices that `npm run build` writes to `dist/THIRD_PARTY_NOTICES.txt`, and the [Qwen model license](https://huggingface.co/Qwen/Qwen3-0.6B/blob/main/LICENSE).

## Submission description

**Category** — Safety & Accessibility

Gran’s Inbox is a free on-device reading aid for older women and their families. Paste an English message and it points to words that hurry you, ask for secrecy or money, or discourage you from checking who sent it. Copy the quotes and a short note to ask someone you trust for another pair of eyes before sending money. Phrase rules and optional browser AI run on the device. Try the original example in one click with any supported browser. A match is a reason to look closer and cannot tell you whether a message is a scam.
