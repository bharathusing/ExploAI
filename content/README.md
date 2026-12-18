# content/

All site content lives here as JSON, reviewed through pull requests.

| Folder | What | Schema |
|---|---|---|
| `tools/` | One file per tool (`claude-code.json`) | PLAN.md §6 |
| `cards/` | Feature / news / free / tip cards (`YYYY-MM-DD-tool-slug.json`) | PLAN.md §6 |
| `free/` | Free Radar entries | PLAN.md §6 |
| `battles/` | Battle Card comparisons | PLAN.md §6 |

Schemas live in `src/lib/schema.ts`. Check everything with:

```bash
npm run validate
```

It also runs automatically before every build, so CI fails on broken content.

## Review workflow

Every item has `status: "draft"` until a human checks it against its `source`.
To approve an item: open the source, fix anything that's wrong, then set
`"status": "verified"` and `"verifiedOn": "YYYY-MM-DD"`. For cards you actually ran, also set `"triedIt": true`.

## Rules

- Write summaries in your own words; never copy article text.
- Every card and free offer needs an official `source` where possible. Secondary sources must be flagged in `gotchas`.
- Label anything sponsored.
- Card file names: `YYYY-MM-DD-<toolId>-<slug>.json` (date = `publishedOn` for news, otherwise the day it was written).
