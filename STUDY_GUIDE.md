# Study guide — Rc Checkins TUI

## What we're building

A small Ink (React-in-the-terminal) CLI in `rcAskZulip` that greets the user and loads **check-in pair** topics from a local API (`http://localhost:8000/api/checkin-pair`). The UI uses **two panels**: a **category** list (one row per API topic bucket) and a **people** list for the **selected category only**. Each panel has its own `ScrollView` viewport; keyboard focus picks which panel reacts to arrow keys.

## Repository layout

- **Repo root** — `README.md` is the public landing page (summary and links). `LICENSE` is MIT. This study guide is the long-form architecture doc.
- **`rcAskZulip/`** — The npm package (`rcaskzulip`): `package.json`, TypeScript sources under `source/`, compiled `dist/` (gitignored), and `readme.md` for install, run, and tests.

## How it works (high level)

1. `cli.tsx` calls `render(<App />, { interactive: true, alternateScreen: true })`, then **`await waitUntilExit()`** so the Node process stays attached until Ink unmounts. If **stdin is not a TTY** (some IDE runners), Ink cannot use raw mode; a long-interval **`setInterval` keep-alive** stops the event loop from going idle right after `fetch` rejects—otherwise Node fires **`beforeExit`**, Ink tears down, and the API error never stays on screen. Real terminals use **raw stdin** (via `useInput` with `isActive: isRawModeSupported`) instead.
2. `App` fetches JSON from the API; `parseTopicKeyedCheckins` turns the body into a flat list and stores it in React state.
3. `groupCheckinsByTopicInFirstSeenOrder` (in `group-checkins-by-topic.ts`) rebuilds **topic groups** in first-seen order (same order as the flattened list walk) so the category panel matches API ordering without re-parsing the raw map.
4. Two side-by-side bordered panels (Ink `Box`): **Categories** (~36% width) and **People & check-ins** (remaining width). Each wraps an **ink-scroll-view** `ScrollView`.
5. **Focus** (`categories` | `people`): **Tab** or **←/→** switches focus. The active panel’s border is **cyan**; the inactive panel is **gray**. With focus on **categories**, **↑/↓** moves the **selected topic** (and the right panel shows only that topic’s rows). The category list auto-scrolls so the selected row stays visible (`getItemPosition` + `scrollTo`). With focus on **people**, **↑/↓** and **PgUp/PgDn** scroll the people list; changing the category resets that list to the top.
6. `useStdout` supplies terminal row count so both panels share the same height: `rows − reservedHeaderFooter`. A `resize` listener calls `remeasure()` on **both** scroll refs.
7. A dim footer shows key hints and the people list’s scroll offset.

## Key decisions and why

- **`ink-scroll-view` instead of hand-rolled paging in the UI** — Smooth line/page scrolling, stable measurement, and a clear viewport (bordered box). The older `paging.ts` helpers remain in the repo for unit-tested page math if you ever need server-side or non-UI paging again; the main screen does not use them for the primary layout.
- **Two panels + topic grouping** — Users pick a **category** first, then read **people** in that bucket only (large APIs stay navigable). Grouping lives in a tiny pure module with AVA tests so interviewers can reason about ordering without reading Ink layout code.
- **Ink **v7** + React **19** + Node **≥22** — `alternateScreen` (and the current Ink README options like `interactive`) ship in Ink 7; Ink 7 requires React ≥19.2 and Node ≥22. **`ink-scroll-view`** still lists peer `ink: ^5 || ^6`, so `rcAskZulip/.npmrc` sets **`legacy-peer-deps=true`** so npm installs Ink 7 anyway; the component has worked in practice, but if something breaks, check for an `ink-scroll-view` release that adds Ink 7 to peers.
- **`alternateScreen: true`** — Keeps the main shell scrollback clean while the app runs; tradeoff: no scrollback inside the TUI session (normal for full-screen TUIs). Ignored when stdout is not a TTY (CI, pipes).
- **`useInput` + ref methods** — The scroll component does not capture stdin; the app calls `scrollBy` / `scrollToTop` on `ScrollViewRef` (per library design). **`isActive` is `useStdin().isRawModeSupported`**, not hard-coded `true`: calling `setRawMode(true)` when stdin is not a TTY **throws**, Ink’s error boundary exits, and the user never sees the fetch error. When the API fails but stdin **is** a TTY, raw mode keeps stdin **ref’d** so the process does not go idle and unmount as soon as the failed `fetch` completes.
- **Separate `paging.ts`** — Page math is still easy to unit test without rendering Ink (AVA runs `dist/**/*.test.js` after `tsc`).

## How each piece works

- **`source/parse-checkin-payload.ts`** — Accepts a **topic-keyed map** (each value is an **array** of rows). Extra non-array keys (metadata) are ignored; the map may also live under `items`, `data`, `pairs`, `topics`, or `checkins`. Each row is normalized from the Zulip-style API (`name` required; `user_id` / `timestamp` as number or numeric string; other string fields default to `''`). The parser adds `topic` from the bucket key. `invalidShape` is set when the body is not a usable object or when non-array keys sit beside buckets (metadata warning while still showing rows).
- **`source/app.tsx`** — Fetches data; derives `topicGroups`; tracks `selectedTopicIndex` and `panelFocus`; two `ScrollView` refs; `useInput` routes arrows to either category selection or people scrolling; category selection uses `scrollItemIntoView` helper; people panel shows `name` + preview (topic is in the header, not repeated on every row).
- **`source/group-checkins-by-topic.ts`** — `groupCheckinsByTopicInFirstSeenOrder(items)` returns `{ topic, items }[]` preserving the order topics **first appear** in the flat `items` array.
- **`source/paging.ts`** — `getTopicsPage` returns `{ slice, totalPages, pageIndex }` with clamped page index. Helpers `nextPageIndex` / `previousPageIndex` are unchanged. **Not imported by `app.tsx`**; tests still cover this module.

**Example:** Three API topics and dozens of people: the left column lists the three topic names with counts; **↑/↓** (categories focused) highlights `#general`, then `#random`; the right column only lists check-ins for the highlighted topic. **Tab** then **↓** scrolls within that list.

## Things that don't work well

- **API must be up** — If `localhost:8000` is down, the UI shows a **red/yellow error block** (and a loading line while the request is in flight). The two-panel layout only appears after a successful load with at least one item. **`q`** exits when raw mode works and an error is shown; otherwise use **Ctrl+C** (or kill the process if stdin is not interactive).
- **Response shape is strict** — Top level must be an object mapping topic → array of check-ins. A JSON array at the top level, `null`, or a topic whose value is not an array yields `invalidShape` (yellow hint); well-formed entries are still shown when some keys are wrong.
- **`reservedRows` is a heuristic** — The constant subtracted from `stdout.rows` approximates space for the greeting, border, and footer; very small terminals might look tight until you tweak `reservedRows` or padding.
- **Alternate screen** — You cannot scroll the terminal buffer to see past frames of the UI; that is expected terminal behavior, not an Ink bug.

## Key metrics and results

- **Unit tests:** AVA covers `paging.ts`, `parse-checkin-payload.ts`, and `group-checkins-by-topic.ts` (compiled to `dist/*.test.js`).
- **Stack:** `ink` ^7, `ink-scroll-view` ^0.3.x, `react` ^19 (see `.npmrc` for peer-deps note).
