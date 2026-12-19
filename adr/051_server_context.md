# Server Context

When rendering HTML on the server, references to client assets (scripts, stylesheets, activation
scripts) need to change based on how the app is run. In a production build, they need to refer to
the assets produced by Vite, which we can find via the asset manifest. When using the Vite dev
server, they should stay as they are, but we need to add the Vite client to the `HEAD` element.

In ADR 39, we decided that our Vite plugin would handle this. It replaced any import of
`spheres/server` with a virtual module that wrapped each function and passed in a private option
with the command Vite was running and the asset manifest. This worked well, but it meant that the
server had to be built by Vite. If one wanted to build the server with something else, like using
`bun` to compile an executable from the typescript source, then there was no way to provide the
manifest and so the page would link to the source files.

## Decision

We will expose a function from `spheres/server` called `setServerContext`. It takes a
`ServerContext` that describes how the server is being run:

- `serve` means that we're using the Vite dev server, so the Vite client is added to the page and
  asset references are not changed.
- `build` means that the client has been built by Vite. It requires the asset manifest, which is
  used to replace asset references. It also accepts the `base` for those assets.

This is a discriminated union so that it's not possible to provide a manifest when serving or to
forget the manifest for a build.

If no context is set, then asset references are not changed and the Vite client is not added. So, as
before, spheres works as expected without any build tool.

The server's entry point should call this function. The rest of the application doesn't need to know
anything about the manifest.

### The context is read on the first render

We used to generate the template for a view when its renderer was created. But renderers are often
created at the top level of a module, and imported modules are evaluated before the body of the
entry point that calls `setServerContext`. So, we now wait to generate the template until the first
render and then reuse it after that. Zones work the same way.

### The Vite plugin sets the context

The Vite plugin no longer needs to wrap the functions exposed by `spheres/server`. Instead, it adds
an import to any module that imports `spheres/server`. That import is a virtual module that calls
`setServerContext` with the context provided by Vite. Since imports are evaluated before the body of
a module, the context is set before any code in that module runs. It also means that if the app
calls `setServerContext` itself then the app's context is used.

This resolves one of the caveats from ADR 39: we can expose other functions from `spheres/server`
without changing the plugin. The plugin still looks for the string `"spheres/server"`, but now
finding it somewhere unexpected just results in an extra import. The exception is the source of the
plugin itself, which must not contain that string. When Vite processes spheres along with the app,
the plugin would otherwise add the import to itself and create a circular import.

## Alternatives

- _Expose a `setManifest` function._ This would be enough to build a server without Vite. But the
  plugin also needs to say that it's running the dev server, so we would need another, internal
  function for that. With one function that covers both cases, the plugin just uses the public API.
- _Pass the manifest as an option to the renderers._ This avoids global state, but the manifest
  would need to be passed through application code that shouldn't need to know about it.
- _Provide a plugin for each bundler._ This keeps the manifest out of the app, but we would need to
  maintain a plugin for each bundler that someone might want to use.

## Caveats

- The context is global state, so there is one per process. This seems fine for a server, but tests
  that set the context need to be careful not to affect other tests.
- A renderer keeps the context from its first render. Calling `setServerContext` after that has no
  effect on that renderer.
- An error thrown while generating the template for a view now occurs on the first render rather
  than when the renderer is created.
- If someone builds a server without the plugin and forgets to call `setServerContext`, there is no
  error; the page just links to source files. We can't warn about this because rendering without a
  context is something we want to support.
