---
'shadcntable': minor
---

Move to shadcn/ui's UI SDK base. shadcntable no longer works with the Radix or Base UI base, so run `shadcn init --base ui-sdk` before you install it.

- `@ui-sdk/core` and `@ui-sdk/react` are now dependencies, at `0.1.0-beta.26`.
- A new date range applies after you pick its second day, not its first.
- Clicks inside a popup that is open in a row no longer trigger `onRowClick`.
