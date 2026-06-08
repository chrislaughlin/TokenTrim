# TokenTrim

TokenTrim is a client-only web app for trimming noisy CLI and CI/CD output before sending it to an LLM.

## What it does

- Paste raw terminal or build output into the app.
- Strip common noise such as timestamps, ANSI escape codes, progress bars, prompts, and separator lines.
- Add custom find-and-remove patterns for project-specific log chatter.
- See before/after token estimates, a savings score, and estimated cost savings.
- Copy the cleaned output directly back into your prompt.

## Preview

![TokenTrim preview](./tokentrim-height-copy.png)

## Run locally

```bash
npm install
npm run dev
```

Open the app at `http://127.0.0.1:4173/`.

## Tests

```bash
npm test
npm run build
```
