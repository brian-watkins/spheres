# Collection tokens per registry

(Note that the `collection` function described here is a keyed family of state tokens. It is not the
collection _container_ with `CollectionMessage`s described in [ADR 007](./007_collections.md).)

A `collection` lets us create state tokens on demand, one per key. You give it a generator function
and then ask it for the token at some key; the generator runs the first time a key is used, and the
same token is returned for that key from then on.

Previously, a collection was just a closure over a `Map`:

```ts
export function collection<Key, S extends State<any>>(generator: (id: Key) => S) {
  const registry = new Map<Key, S>()
  const origin = getTokenOrigin()

  return {
    at: (index: Key) => {
      let token = registry.get(index)
      if (token === undefined) {
        token = withTokenOrigin(origin, () => generator(index))
        registry.set(index, token)
      }
      return token
    },
  }
}
```

So the generated tokens were held by the collection object itself, created once when the collection
was defined. This had some problems:

1. The tokens were never released. Every token the collection ever generated stayed in its map for
   as long as the collection existed. For a collection defined at the top level of a module, that
   means forever.
2. This is especially bad for collections defined inside view functions. A list item view function
   is run once, as a template, and its tokens are reused by every item in the list (see
   [ADR 044](./044_register_hook_for_view_tokens.md)) and
   [ADR 046](./046_register_hook_for_view_tokens_again.md)). So a collection declared in a list item
   view was a single object shared by all the items. When an item was removed from the list, the
   tokens generated for that item stayed in the shared map, even though nothing could ever reference
   them again. Over time, a list with items coming and going would leak memory.
3. The tokens were shared by every store (token registry) that used the collection -- for example,
   several stores in a test run, or separate requests during server side rendering. This is the same
   kind of problem we had with `Value` objects embedded in container state (see
   [ADR 049](./049_cells.md)).

### Decision

Collection tokens will be stored on a per-registry basis, just like the state for any other token.

A `Collection` now holds a `CollectionToken`, which implements a new `StateMapToken` interface. A
`StateMapToken` knows how to create a `StateMap` -- an object that maps keys to tokens, running the
generator for keys it hasn't seen yet. The `TokenRegistry` interface gets a new method,
`getStateMap(token)`, which returns the `StateMap` for a `StateMapToken` in that registry, creating
it the first time it is requested.

Each registry stores its state maps alongside its state handlers:

- The root `WeakMapTokenRegistry` stores the state map in its `WeakMap`, keyed by the
  `CollectionToken`.
- The overlay registries used for list item views (`ItemState`) and conditional views
  (`ViewOverlayTokenRegistry`) store the state map themselves if the `CollectionToken` originated in
  that view (using the existing token origin mechanism), and otherwise defer to the parent registry.

This means a collection declared inside a list item view gets a separate state map for each list
item. When the item is removed, its overlay registry is discarded, and the state map and all the
tokens generated for that item can be garbage collected along with it. Similarly, each store gets
its own state map for a collection, and so its own tokens.

Since the actual token for a key now depends on the registry, a collection can no longer hand out
that token directly. Instead, `Collection#token(key)` returns a `StateTokenHandle`. A handle is a
_reference_ to a token that is resolved at read time: when it is used with some registry it looks up
the state map in that registry and gets the token for its key. A handle can be used wherever the
token it stands for could be used: it can be read with `get`, subscribed to, written to, reset,
passed to `meta`, and passed to `useContainerHooks`. It also supports `at` for targeting cells
nested in the referenced token's state.

Similarly, `StateTokenReference` provides access to a token nested inside the value of some parent
state (it's what `at` returns).

Finally, `Collection#at` was renamed to `Collection#token`. Since `at` is used on containers,
derived state, and supplied state to locate nested state, using the same name on collections for a
different purpose was confusing -- especially now that a collection token handle itself supports
`at`.

### Consequences

A `StateTokenHandle` is not the token itself. Two calls to `collection.token(key)` return different
handle objects, and a handle resolves to different tokens in different registries. So code should
not rely on the identity of the object returned by `token(key)` -- for example, as a key in a `Map`
-- to stand for a particular piece of state. Code that needs the underlying token (like
`useContainerHooks`) has to resolve the handle against a registry first.

Generated tokens are now created lazily per registry, so a generator may run more than once for the
same key: once in each store, and once in each list item view where the collection is declared. A
generator should therefore be a pure function of its key, and should not assume it runs only once.

Within a single registry, the state map holds its tokens strongly (`StrongStateMap`). So tokens for
a collection declared at the top level, or in a view that stays mounted, are still kept for the
lifetime of that registry, even if no view references a particular key any more. We get garbage
collection at the granularity of a registry (a store, a list item, a conditional view), not of
individual keys. If this becomes a problem, the `StateMap` abstraction gives us a place to try a
different strategy (for example, a state map that holds its tokens weakly) without changing the
collection API.
