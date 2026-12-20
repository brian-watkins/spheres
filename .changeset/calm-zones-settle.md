---
"spheres": minor
---

Streaming zones works with a content security policy that blocks inline scripts.

- The `zone` function now takes a store token and a view, and returns a view that renders the zone
  in place. Use it with `subview` when rendering a page on the server.
- The `zones` option for `createStreamRenderer` is now a list of objects with the `store`,
  `stateManifest`, and `activationScripts` for each zone.
- Removed the `mountPoint` option and the `Zone` type.
