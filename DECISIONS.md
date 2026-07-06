# Decisions

## Thunks vs. RTK Query

I used `createAsyncThunk` + a hand-rolled `tasksSlice`/`summarySlice` rather
than RTK Query. Two reasons:

1. The three real-time surfaces this app needs — a WebSocket stream that
   patches entities in place, an SSE stream that appends text chunk by
   chunk, and an IndexedDB-backed "show stale, then revalidate" flow — don't
   map onto RTK Query's cache-invalidation model (`providesTags`/
   `invalidatesTags`) at all. RTK Query is built around "refetch the whole
   query result," not "mutate one field of one cached entity because a
   socket event said so." I would have ended up fighting the cache to force
   manual patches (`updateQueryData`) for almost every write, which is more
   code than just writing the reducers directly.
2. `createEntityAdapter` gives me the normalized-by-id storage and CRUD
   helpers I actually wanted, without an opinionated fetch/cache layer wrapped
   around it. Thunks are simple to reason about and easy to unit test since
   `fetchTasksPage`/`fetchTaskById` are thin, tested-in-isolation wrappers
   over `fetch` in `services/tasksApi.ts`.

If the app only did request/response REST fetching, RTK Query would be the
better default (less boilerplate, built-in caching/polling). It stopped being
the better fit as soon as three different asynchronous sources needed to
write into the same normalized store.

## Typing the messy data

`src/features/tasks/types/task.ts` models the *clean* domain: `Task` is a
discriminated union on `type` (`ImageTask | AudioTask | TextTask |
UnknownTypeTask`), `TaskStatus` is a closed enum including `"unknown"` as a
real member (not an error state), and `RawTask`/`RawTasksResponse` model the
wire shape with every field `unknown`. Nothing outside `normalize.ts` is
allowed to touch `RawTask` — the normalizer is the only place that narrows
`unknown` into the domain types, so the rest of the app (selectors,
components) never has to defend against messy data again.

The one place I judged the union to be structurally "thin": the mock
payload has no type-specific fields beyond the shared ones, so
`ImageTask`/`AudioTask`/`TextTask` differ only in their `type` literal today.
I kept the union anyway (rather than a single `Task` with a `type: TaskType`
field) because it's the correct shape for how this domain will actually
grow — the moment an image task gets an `imageUrl` or a text task gets a
`wordCount`, those fields belong on the specific member, not bolted onto
`BaseTask` as optional props that don't apply to the others. `UnknownTypeTask`
carries `rawType: string` so an unrecognized type (the mock's `"video"`)
is never silently coerced into one of the known three or thrown away.

`any` does not appear anywhere in `src/` outside of `.d.ts`-free third-party
edges; the network boundary is typed `unknown` and narrowed explicitly.

## Normalization approach (`normalize.ts`)

Policy, applied consistently: **never throw, never drop a record, default
explicitly and document the default.**

- **Status**: lower-cased and separator-normalized, then matched against a
  known-key map (`todo`, `in_progress`/`inprogress`, `done`, `qa`,
  `blocked`). Anything else becomes `status: "unknown"` with the original
  string preserved in `rawStatus` — so "unknown" is visible and debuggable
  in the UI, not a silent failure.
- **Type**: matched against the three known literals; anything else
  (`"video"`) becomes `type: "unknown"` with `rawType` preserving what the
  backend actually sent.
- **Assignee**: `null`/`undefined` → `null` (unassigned, a real state, not
  an error). Anything that isn't a well-formed `{ id: string; name: string
  }` also normalizes to `null` rather than rendering a broken assignee chip.
- **annotationCount**: numeric strings are coerced with `Number(...)`;
  anything unparsable defaults to `0`.
- **updatedAt**: accepts epoch-ms or ISO strings, normalizes to epoch ms.
  A value that's neither, or an ISO string that fails to parse, falls back
  to `0` — deliberately *not* `Date.now()`. Defaulting to "now" would make a
  task with a genuinely broken timestamp look freshly updated and float to
  the top of a "most recently updated" sort; falling back to the epoch makes
  the bad data visibly sink to the bottom instead of lying about recency.
- **id/title**: the mock always sends both, but if either were missing I
  fall back to a generated id (`unknown-id-N`) / `"Untitled task"` rather
  than crash or produce an entity-adapter key collision.

## Real-time merge strategy

`useTaskFeed` (a `useEffect`-based hook, not tied to component state) opens
the WebSocket, reconnects with exponential backoff (1s → 2s → 4s… capped at
15s) on unexpected close, and reports connection status
(`idle|connecting|open|reconnecting|closed`) into `tasksSlice` so the header
badge reflects it honestly instead of silently going stale.

Each event is dispatched to a thunk (`applyTaskUpdatedEvent` /
`applyTaskAssignedEvent` / `applyAnnotationCreatedEvent`) rather than a
plain reducer, because the "task not loaded yet" case needs an async step:
if the referenced id isn't in the entity adapter, the thunk first dispatches
`fetchTaskById(id)` (the mock's per-task GET always has it — it's a static
array of 137 tasks, and even the WS events that reference `t120..t136` are
inside that range) and only *then* applies the live event's fields on top.
That ordering matters: `GET /api/tasks/:id` returns the mock's static,
deterministic snapshot, which knows nothing about the event that just
arrived, so the event must win once both are merged, not the other way
round. If the fetch genuinely 404s, the event is dropped — there's nothing
sensible to merge it into.

Realtime status/timestamp values go through the *same* `normalizeStatus`/
`normalizeTimestamp` helpers as REST data, since the WS payload reuses the
identical messy status strings.

## Pagination vs. client-side filtering

The mock's comment is explicit: `GET /api/tasks` is "server-side paginate
only" — it accepts `type`/`status` query params but never reads them. So
server-side filtered pagination isn't actually on offer; filtering has to
happen over whatever's been loaded into the client. I accumulate loaded
pages in the entity adapter (`upsertMany` on page > 1, `setAll` on a page-1
refresh) and run search/type/status/sort entirely client-side via a
memoized selector (`selectFilteredSortedTasks`). A "Load more" button pages
through the server (`fetchTasksPage(nextPage)`) to widen the loaded set.

I deliberately avoided building a second, independent client-side pagination
layer (e.g., "page 3 of the filtered results") on top of that — with only
137 rows total and no server-side filter support, jumping between two
different notions of "page" (server page vs. filtered-view page) would
confuse more than it'd help. Rendering the full filtered/sorted list is fine
at this scale; virtualization is the natural next step if the loaded set got
much larger (see "What I'd do differently").

## Rendering the streamed markdown safely

The summary is rendered with `react-markdown` (`Markdown` component) and
`rehype-sanitize`, in `src/features/tasks/components/TaskSummary.tsx`. That
is the *only* place summary content touches the DOM, and it never uses
`dangerouslySetInnerHTML` — `react-markdown` renders parsed markdown to real
React elements, so anything not turned into an element by the parser simply
cannot execute.

Two layers, and it matters which one is doing the work for *this*
payload:

1. **The raw `<script>` and `<img onerror=...>` in the mock's stream are
   HTML embedded directly in the markdown source, not produced by markdown
   syntax.** `react-markdown`/`remark-rehype` only convert that into a
   renderable node if you pass `allowDangerousHtml: true` *and* add the
   `rehype-raw` plugin to re-parse it. I do neither. I confirmed in
   `node_modules/mdast-util-to-hast/lib/handlers/html.js` that without
   `allowDangerousHtml`, an `html` mdast node's handler returns `undefined`
   — the raw HTML is dropped from the tree before rendering, full stop. So
   for this exact payload, the raw HTML is inert by construction, not
   because of a sanitizer pass.
2. **`rehype-sanitize` (with `hast-util-sanitize`'s `defaultSchema`,
   extended only to allow `className` on `<code>` for language classes) is
   the defense-in-depth layer for anything *markdown syntax itself* can
   produce** — e.g. a `[link](javascript:alert(1))` or an
   `![img](javascript:...)` written in real markdown syntax, which *does*
   reach the hast tree as a normal element. The schema strips disallowed
   attributes/protocols there.

I looked at using `rehype-raw` to parse the embedded HTML into real elements
and then relying on `rehype-sanitize` to strip the dangerous parts of it
(the more common "handle untrusted raw HTML in markdown" pattern) — that
would be the more complete answer if I ever needed real embedded HTML
(e.g. an intentional `<br>` from the model) to render. I didn't add it
because `rehype-raw` isn't an existing dependency and I was told not to
touch `package.json`; given that constraint, relying on `react-markdown`'s
default (raw HTML off) is both sufficient for this payload and arguably
the more conservative choice for untrusted model output in general — content
that never becomes an element can't be a sanitizer bug away from becoming
one.

`dompurify` is installed (from the initial project setup) but intentionally
unused in this path. I considered running it over the raw streamed text
before handing it to `react-markdown`, but rejected that: DOMPurify has no
concept of markdown, so sanitizing the *raw markdown string* risks mangling
legitimate content inside fenced code blocks that contains angle brackets
(e.g. a TypeScript generic like `Array<string>`) by treating them as HTML
tags to strip. Given `react-markdown`'s default posture already makes the
embedded-HTML attack inert, adding a string-level HTML sanitizer in front of
the markdown parser would add real risk (corrupting code samples) for no
safety benefit.

**Verification**: I drove the running app with Playwright, selected a task,
watched the summary stream in and complete, and confirmed (a) no `alert()`
dialog fired, (b) the rendered page HTML contains no literal `<script>`
tag, and (c) zero console errors — see the Verification section below.

## Streaming rendered incrementally

`useTaskSummaryStream` opens a native `EventSource` (the mock speaks plain
SSE) and dispatches `summaryChunkReceived` on every `message` event, so
`summarySlice.byTaskId[id].text` grows chunk by chunk and `TaskSummary`
re-renders on each append — the markdown visibly builds up, matching the
requirement "render it incrementally... not only when the stream finishes."

- **Switching tasks mid-stream**: the effect's cleanup function closes the
  `EventSource` whenever `taskId` changes (or the component unmounts),
  before the new effect body runs — that's what cancels the old stream. No
  manual `AbortController` needed since `EventSource.close()` is synchronous
  and immediate.
- **Stream errors**: `onerror` dispatches a `"error"` status with a message
  and calls `source.close()` *inside* the handler. Closing immediately is
  what stops the browser's built-in EventSource auto-reconnect from kicking
  in — otherwise you'd get a silent retry loop instead of one clear error
  state the user can act on. The UI shows an `ErrorBanner` with a Retry
  button that bumps a `retryToken` counter, which re-runs the effect and
  opens a fresh connection.

## IndexedDB caching (`src/lib/taskCache.ts`)

**What's cached**: the full set of currently-loaded, normalized `Task[]`
(whatever's in the entity adapter after the most recent successful fetch),
plus a `cachedAt` timestamp. Written via `localforage` (IndexedDB-backed)
after every successful `fetchTasksPage` fulfillment.

**When it's read**: once, at bootstrap (`useTasksBootstrap`), before the
first network request — `hydrateTasksFromCache()` populates the store
immediately (IndexedDB reads are fast) so the UI has something to render on
reload instead of a blank loading spinner, then `fetchTasksPage(1)` fires
right after to revalidate.

**Staying honest about staleness**: `tasksSlice.dataSource` is
`"none" | "cache" | "network"` and `isRevalidating` is a separate boolean.
`CacheStatusBanner` shows "Showing cached data from Xs ago — refreshing…"
whenever `dataSource === "cache"` or a fetch is in flight, and disappears
the instant real network data lands (`dataSource` flips to `"network"`).
This was verified visually: reloading the page shows the banner immediately,
then it clears once the fresh page-1 response arrives.

**Avoiding stale-data bugs**: the cache is never treated as a second source
of truth once network data exists — `fetchTasksPage.fulfilled` always wins
and overwrites/`upsertMany`s over whatever was hydrated from cache, and a
fresh cache write happens on every successful fetch, so the cache
self-corrects on every load rather than accumulating drift.

**Not blocking the main thread**: the write is wrapped in
`requestIdleCallback` (falling back to a macrotask via `setTimeout` where
unavailable, e.g. some Safari versions or jsdom in tests) so JSON
serialization of a large task list happens when the browser is idle rather
than synchronously in the middle of a render-triggering dispatch. The
IndexedDB transaction itself is already asynchronous by nature.

**A known limitation**: I cache the whole loaded set on every successful
fetch, not just page 1. That's the right call for "show me what I had last
time" across a session where the user had loaded several pages, but it does
mean the cache can grow if a user loads many pages across many sessions
without ever revisiting page 1 to reset it. Given the mock's 137-row ceiling
this never becomes a real problem here, but at a larger scale I'd cap what's
persisted (e.g. only the first N pages, or evict on a TTL).

## Messy/edge data: handled vs. deliberately skipped

**Handled**: every messy shape the mock actually produces — mixed
status casing/spelling, unknown `type` ("video"), null vs. present
`assignee`, string vs. number `annotationCount`, epoch-ms vs. ISO
`updatedAt`, the free-form `meta` bag, a WS event referencing a task beyond
the currently-loaded page, WS reconnects, an SSE stream that errors mid-way,
and reloading with a stale IndexedDB cache.

**Deliberately not handled** (out of scope for the two-day budget, and the
mock doesn't exercise them):
- Malformed WebSocket frames that aren't valid JSON, or valid JSON with an
  unrecognized `kind` — both are guarded (`try/catch` around `JSON.parse`,
  a `kind` allow-list in `isRawWsEvent`) but I didn't build any user-facing
  affordance for "we silently ignored N unrecognized events"; they're just
  dropped.
- Pagination beyond simple "load more" — no jump-to-page, no page-size
  picker in the UI (the mock caps `pageSize` at 100 server-side anyway).
- Optimistic "assign to me," redux-persist for UI state, virtualization,
  and a tasks-per-status chart — all listed as explicitly optional bonus
  items in the prompt; I chose to spend the time budget hardening the core
  data path and the sanitization/caching stories instead of adding these on
  top. Given more time these would be the first three additions (see next
  section).

## What I'd do differently / next

- **Virtualize the table** once the loaded set gets large — at 137 rows a
  plain `<table>` is fine, but if "load more" pulled in thousands of rows
  I'd reach for `@tanstack/react-virtual` or similar rather than rendering
  every row.
- **Optimistic "assign to me"** with rollback: the entity adapter already
  makes this easy (`updateOne` immediately, revert to the previous entity
  snapshot in a `.catch`), I just didn't have a real assignment endpoint to
  wire it to in the mock.
- **Cache streamed summaries** in IndexedDB too, keyed by task id, so
  revisiting a task shows the last summary instantly while a fresh one
  streams in behind it (mirrors the task-list caching strategy).
- **Structured logging for dropped/unknown data** — right now unknown
  statuses/types are visible in the UI (labelled "Unknown (...)"), but
  malformed WS frames and events with unrecognized `kind` are silently
  dropped with no visibility at all; a lightweight dev-only console warning
  would make that easier to debug from the console rather than by reading
  the hook's source.

## AI usage

I used Claude Code (this session) to write the implementation from the
assignment spec and to research exact library behavior I needed to get
right rather than assume — in particular:
- Confirmed `react-markdown`'s actual behavior for embedded raw HTML by
  reading `mdast-util-to-hast`'s `html` node handler in
  `node_modules/mdast-util-to-hast/lib/handlers/html.js` directly, rather
  than trusting a remembered claim about "safe by default" — this is the
  basis for the sanitization write-up above.
- Checked `rehype-sanitize`'s and `react-markdown`'s actual exported API
  (`defaultSchema`, prop names) against the installed `node_modules`
  version rather than assuming an API shape from a different major version.
- Ran the app end-to-end with Playwright (headless Chromium) against the
  real mock server to verify, not assert: initial load, search/type
  filtering, row selection, the summary stream building up incrementally
  and completing, absence of any `alert()` dialog or literal `<script>` tag
  in the rendered DOM, a live WebSocket-driven table update appearing
  without a manual refresh, and the "showing cached data" banner appearing
  on reload before fresh data replaced it. All of this is described with
  the actual observed output above, not inferred from reading the code.
- Every test in `tests/` was run (`npm test`) and passes; nothing here is
  asserted without having actually executed it.

# Part 2: Bug hunt (`buggy/TaskTicker.tsx`)

**(A) Stale closure in the "seconds ago" clock.** The tick interval called
`setTick(tick + 1)`, closing over `tick` from the single render where the
effect ran (its dependency array was `[]`). Every interval firing recomputed
`0 + 1 = 1`; after the first update, React saw the new value equal the
current one and bailed out of re-rendering, so the "x seconds ago" display
froze permanently after one second. Fix: I replaced the counter entirely
with a `now` timestamp state (`setNow(Date.now())`), which doesn't depend on
previous state at all, so there's no closure to go stale — and it
simultaneously fixes bug (E) below.

**(B1) Fetching `/api/tasks/null` on mount.** `selectedId` starts `null`,
and the refetch effect had no guard, so it fired a real request for a task
literally named `"null"` before any row was ever clicked. Fix: `if
(!selectedId) return;` at the top of the effect.

**(B2) No `response.ok` check.** A 404/500 response body (e.g. `{ error:
"not found" }`) was parsed as JSON and pushed into the list as if it were a
valid `Task`, corrupting the UI with a blank/`NaN` row. Fix: throw before
parsing further when `!r.ok`, and the `.catch` at the end of the chain drops
the failure instead of touching state.

**(B3) Always appending instead of upserting.** Re-selecting the same (or
any already-loaded) task pushed another copy into `tasks` every time,
without checking whether that id was already present — the list would grow
with duplicate entries indefinitely. Fix: filter out any existing entry
with the same id before appending the fresh one.

**(B4) Race condition on rapid selection changes.** If the user selected a
second task before the first request resolved, whichever response arrived
last would win, regardless of which selection was actually current — an
older, now-irrelevant response could clobber the newer task into the list.
Fix: a `cancelled` flag set in the effect's cleanup, checked before the
`setTasks` call in the `.then`.

**(B5) Direct mutation of state (`prev.push(t)`).** The original updater
pushed into `prev` (the actual current state array) and returned the same
reference. React's contract assumes state updates return new references;
mutating the previous array in place breaks memoization/equality checks
elsewhere and is exactly the kind of bug that "happens to work" until it
doesn't (e.g. under concurrent features, or if the array were memoized
upstream). Fix: build a new array (`[...withoutExisting, t]`) instead of
mutating `prev`.

**(C) `tasks.sort(...)` mutating state during render.**
`Array.prototype.sort` sorts in place; calling it directly on `tasks` (the
actual state array) inside the render body mutates state outside of
`setTasks`, which is invalid — component render should be a pure function
of state and props, and this mutates the very state it's reading. Fix:
sort a shallow copy — `[...tasks].sort(...)`.

**(D) `key={i}` instead of `key={t.id}`.** The list is both reordered (by
the sort) and appended to over time; index-based keys cause React to match
the wrong DOM node/component instance to the wrong task as the order
shifts, which can misattribute click handlers or internal state to the
wrong row. Fix: use the task's stable `id` as the key.

**(E) `Date.now()` called during render (found via lint, not in the
original bug list).** `eslint-config-next`'s `react-hooks/purity` rule
flagged the original `Math.floor((Date.now() - t.updatedAt) / 1000)` call
inside the JSX as an impure function call during render — a real defect
(render should be deterministic given the same state/props, and `Date.now()`
isn't). Folding the elapsed-time computation into the `now` state fix from
(A) resolves this at the same time: render now only reads `now` (a plain
state value), which is pure.
