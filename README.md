# Annotation Activity Console

An internal console for tracking annotation task status, assignments, and
live activity, built as a frontend take-home assignment. See
[`DECISIONS.md`](./DECISIONS.md) for the reasoning behind everything below.

## Requirements

- Node.js 18+ (tested on Node 22)

## Running it

Two servers are needed: the mock backend and the Next.js app.

**1. Start the mock server** (REST + WebSocket + SSE streaming, serves on
`http://localhost:4000`):

```bash
cd mock-server
npm install
npm run mock
```

**2. In a separate terminal, start the app** (from the repo root):

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The app expects the
mock server at `http://localhost:4000` / `ws://localhost:4000/ws` by
default; override with `NEXT_PUBLIC_API_BASE_URL` / `NEXT_PUBLIC_WS_URL`
env vars if you run the mock elsewhere.

## Tests

```bash
npm test
```

Runs the Jest + React Testing Library suite (normalizer unit tests, a
selector suite, an RTL filtering-interaction test, and a regression test for
the Part 2 bug fixes).

## What's here

- `src/` — the Next.js App Router app (feature-based architecture; see
  `src/features/tasks` for the domain logic and `src/store` for the Redux
  setup).
- `mock-server/` — the provided mock backend, unmodified.
- `buggy/TaskTicker.tsx` — Part 2 bug-hunt file, fixed; see `DECISIONS.md`
  for a bug-by-bug explanation.
- `tests/` — normalizer, selector, and RTL component tests.

## Things worth knowing

- The mock's `/api/tasks` endpoint ignores its `type`/`status` query
  params (see appendix comment "server-side paginate only" in
  `mock-server/server.js`), so type/status/search filtering happens
  client-side over whatever pages have been loaded so far. A "Load more"
  button fetches additional server pages on demand; see `DECISIONS.md` for
  why this two-layer pagination was the deliberate choice.
- The AI summary panel streams markdown incrementally as it arrives and
  sanitizes it before rendering. The mock deliberately includes a raw
  `<script>` tag and an `<img onerror=...>` payload — neither executes;
  see `DECISIONS.md` for exactly where and how that's guaranteed safe.
- On reload, the last loaded task list is shown immediately from an
  IndexedDB cache (via `localforage`) while the app revalidates against the
  server in the background; a banner makes it clear when you're looking at
  cached vs. fresh data.
