# rcAskZulip

Terminal UI (Ink + React) for browsing **check-in pair** data from a local API. It shows **categories** (Zulip-style topic buckets) beside a **people** list for the selected topic.

## Requirements

- **Node.js** ≥ 22
- A running API that serves **`GET http://localhost:8000/api/checkin-pair`** with a JSON object mapping topic names to arrays of check-in rows (see `source/parse-checkin-payload.ts` for accepted shapes)

## Setup

```bash
cd rcAskZulip
npm install
npm run build
```

Ink 7 is used with **`ink-scroll-view`**, which still declares older Ink peers; this repo’s **`.npmrc`** sets `legacy-peer-deps=true` so `npm install` succeeds.

## Run

From the package directory after a build:

```bash
node dist/cli.js
```

Or install the CLI globally (package name **`rcaskzulip`**, command **`rcAskZulip`**):

```bash
npm install --global rcaskzulip
rcAskZulip
```

For local development without publishing:

```bash
npm link
rcAskZulip
```

## Controls

| Key                    | Action                                                                              |
| ---------------------- | ----------------------------------------------------------------------------------- |
| **Tab**, **←** / **→** | Switch focus between **Categories** and **People**                                  |
| **↑** / **↓**          | Move selected topic (categories focused) or scroll the people list (people focused) |
| **PgUp** / **PgDn**    | Scroll the people list (people focused)                                             |
| **q**                  | Quit when an error screen is shown and raw input works; otherwise use **Ctrl+C**    |

The app uses the terminal **alternate screen** (full-screen TUI). Use a real TTY for keyboard input; non-TTY environments (some IDE terminals) may not support raw mode.

## Tests

```bash
npm test
```

Runs Prettier, XO, TypeScript, and AVA tests on the compiled `dist/**/*.test.js` output.
