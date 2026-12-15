# Working on Chronica Omnium

Read `README.md`, `data/README.md`, and `docs/HANDOFF.md` before changing the workflow. Local-first historical catalog and static React reader.

## Source of truth

- Edit `data/events/event-NNNN.json`; IDs are permanent and never derived from order/titles. `data/content/` = cached Wikipedia provenance; `data/enrichment/` = attributed lead images (never override authored images); `data/reference/` = shared places, countries, time scales; `data/media/manifest.json` = `public/media/` links.
- Never hand-edit `src/generated/` or `public/data/` (`npm run data:build` regenerates offline). Preserve `src/resources/` legacy files and `data/migration.json`. `.local/` is ignored storage (never public).

## Data rules

- Missing data = `null` or `[]`; keep undated/unfinished (`stub` / `review` / `ready`) records without inventing dates or citations.
- **Dates:** `-1` = 1 BCE, `1` = 1 CE, no year zero (`event 179` keeps legacy note in `legacy.originalStart`). `date_kind` separates points, spans, uncertain bounds, and ongoing spans (`null` end stays `null` in data, resolves at render time; BP ages keep fixed reference). Optional `periods` keep stable IDs and must not conflate office terms with lifespans; all-period charts count periods separately while keeping event links.
- **Categories & priority:** `Polity` (states/empires/dynasties), `Organization` (parties/factions/institutions), `War` vs `Battle` (rebellions=War, campaigns/sieges=Battle; do not classify political campaigns, famines, or genocides as War), `Natural event`/`Natural history` (geological/climatic). `priority` is editorial prominence 1–5 (`docs/PRIORITY.md`). Time scales stay broad and approximate without inventing regional medieval sub-schemes.
- **Geography & prose:** Only reviewed, sourced places supply map coordinates; modern-country/continent tags need a source and do not reconstruct historical borders. Write `short_desc` as one plain summary sentence without encyclopedia boilerplate.
- **Sources & images:** Wikipedia extracts/infoboxes are research leads, not auto-approved facts; respect pinned `oldid` URLs. Cache only reusable licenses (hotlink sized remote images first with local fallback; never bulk-replace authored images). Ordinary dev/tests/builds must stay offline (`research` / `sources:sync` are explicit).

## Commands & reader UI

- Find/add IDs with `npm run catalog -- find ...` / `add "Title"`. Build & check: `npm run data:build`, then `npm test` and `npm run build` (avoid concurrent `data:build` + `build`).
- Reader (`src/styles/reader.css`, `src/utils/event-loader.js`): keep authoring status in Tools/closed Sources, show date uncertainty beside dates, reserve image space, use bounded intent prefetch, keep era colors off chronicle card backgrounds, and ensure geography/priority filters propagate through dated modes/exports and virtualizer scrolling (check 390px + desktop when touching UI/charts). Tests must assert archive invariants, not frozen counts. Update `README.md` / `docs/HANDOFF.md` after meaningful changes.
