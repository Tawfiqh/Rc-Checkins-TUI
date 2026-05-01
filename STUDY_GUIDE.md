# Study guide — Rc Checkins TUI

## What we're building

A small Ink (React-in-the-terminal) CLI in `my-ink-cli` that greets the user and loads **check-in pair** topics from a local API (`http://localhost:8000/api/checkin-pair`). The list can be long, so users **scroll** inside a fixed viewport with the keyboard instead of dumping the whole list or paging fixed-size chunks manually.

## How it works (high level)

1. `cli.tsx` parses flags with `meow` and calls `render(<App />, { interactive: true, alternateScreen: true })` so the TUI draws on the terminal’s **alternate screen** (like vim/htop): on exit, the previous scrollback is restored instead of leaving the session output mixed with the UI.
2. `App` fetches JSON from the API; `parseTopicKeyedCheckins` (in `parse-checkin-payload.ts`) turns the body into a flat list and stores it in React state.
3. Topics render inside **[ink-scroll-view](https://github.com/ByteLandTechnology/ink-scroll-view)** `ScrollView`: a bordered viewport that clips overflow and shifts content with `marginTop` (see that project’s README diagram).
4. Ink’s `useInput` drives scrolling: **↑/↓** move one line, **PgUp/PgDn** move by viewport height (same pattern as the library’s docs).
5. `useStdout` supplies terminal row count so the scroll area height is `rows − reservedHeaderFooter`. A `resize` listener calls `scrollRef.current?.remeasure()` so layout stays correct after the user resizes the terminal.
6. A dim footer shows key hints and the current scroll offset from `onScroll`.

## Key decisions and why

- **`ink-scroll-view` instead of hand-rolled paging in the UI** — Smooth line/page scrolling, stable measurement, and a clear viewport (bordered box). The older `paging.ts` helpers remain in the repo for unit-tested page math if you ever need server-side or non-UI paging again; the main screen no longer uses them.
- **Ink **v7** + React **19** + Node **≥22** — `alternateScreen` (and the current Ink README options like `interactive`) ship in Ink 7; Ink 7 requires React ≥19.2 and Node ≥22. **`ink-scroll-view`** still lists peer `ink: ^5 || ^6`, so `my-ink-cli/.npmrc` sets **`legacy-peer-deps=true`** so npm installs Ink 7 anyway; the component has worked in practice, but if something breaks, check for an `ink-scroll-view` release that adds Ink 7 to peers.
- **`alternateScreen: true`** — Keeps the main shell scrollback clean while the app runs; tradeoff: no scrollback inside the TUI session (normal for full-screen TUIs). Ignored when stdout is not a TTY (CI, pipes).
- **`useInput` + ref methods** — The scroll component does not capture stdin; the app calls `scrollBy` / `scrollToTop` on `ScrollViewRef` (per library design).
- **Separate `paging.ts`** — Page math is still easy to unit test without rendering Ink (AVA runs `dist/**/*.test.js` after `tsc`).

## How each piece works

- **`source/parse-checkin-payload.ts`** — Accepts a **topic-keyed map** (each value is an **array** of rows). Extra non-array keys (metadata) are ignored; the map may also live under `items`, `data`, `pairs`, `topics`, or `checkins`. Each row is normalized from the Zulip-style API (`name` required; `user_id` / `timestamp` as number or numeric string; other string fields default to `''`). The parser adds `topic` from the bucket key. `invalidShape` is set when the body is not a usable object or when non-array keys sit beside buckets (metadata warning while still showing rows).
- **`source/app.tsx`** — Fetches data; keeps `scrollOffset` from `onScroll` for the footer; wires `useInput` to `scrollRef`; wraps the list in a round cyan border; subscribes to `stdout` resize for `remeasure()`. Each entry shows `topic: name` and a wrapped preview line.
- **`source/paging.ts`** — `getTopicsPage` returns `{ slice, totalPages, pageIndex }` with clamped page index. Helpers `nextPageIndex` / `previousPageIndex` are unchanged. **Not imported by `app.tsx` anymore**; tests still cover this module.

**Example:** Twenty topics in a 12-row-high viewport: you see ~12 lines at once, scroll down with ↓ or PgDn to reveal the rest; resizing the terminal changes viewport height and triggers remeasure.

## Things that don't work well

- **API must be up** — If `localhost:8000` is down, the user sees the error next to the greeting; the scroll panel only appears after a successful load with at least one item.
- **Response shape is strict** — Top level must be an object mapping topic → array of check-ins. A JSON array at the top level, `null`, or a topic whose value is not an array yields `invalidShape` (yellow hint); well-formed entries are still shown when some keys are wrong.
- **`reservedRows` is a heuristic** — The constant subtracted from `stdout.rows` approximates space for the greeting, border, and footer; very small terminals might look tight until you tweak `reservedRows` or padding.
- **Alternate screen** — You cannot scroll the terminal buffer to see past frames of the UI; that is expected terminal behavior, not an Ink bug.

## Key metrics and results

- **Unit tests:** AVA covers `paging.ts` and `parse-checkin-payload.ts` (compiled to `dist/*.test.js`).
- **Stack:** `ink` ^7, `ink-scroll-view` ^0.3.x, `react` ^19 (see `.npmrc` for peer-deps note).
