# spheres/store — API Reference

State management that separates application logic (rules over state tokens) from the storage system
(persistence, fetching, async I/O).

## Concepts

- **State Token** — a handle to a value managed by a `Store`. Four kinds: `Derived`, `Container`,
  `Supplied`, `Meta`.
- **Store** — holds values for registered tokens and processes `StoreMessage`s.
- **Storage system** — optional; defined via `ContainerHooks` (lifecycle hooks on a container) or
  `Commands` (explicit messages handled by a `CommandManager`).

## GetState

```ts
type GetState = <T>(state: State<T>) => T
```

A function that reads a token's current value. Only available inside reactive contexts: `derived`
queries, `Stateful` bindings in views, `useEffect` functions, `CommandManager.exec`,
`ContainerHooks` actions, and store `init`.

## State tokens

All token initializers accept an optional `name` for debug output (`token.toString()`).

### derived

```ts
interface DerivedStateInitializer<T> {
  name?: string
  query: (get: GetState) => T
  reconciler?: Reconciler<T>
}
function derived<T>(init: DerivedStateInitializer<T> | ((get: GetState) => T)): DerivedState<T>
```

A reactive calculation over other tokens. Recomputed when any read token changes.

### container

```ts
interface UpdateResult<T> {
  value: T
  message?: StoreMessage<any>
}
interface StateWithCells {
  cell<S>(initial: S): Cell<S>
}
interface ContainerInitializer<T, M> {
  name?: string
  initialValue: T | ((this: StateWithCells, get: GetState) => T)
  update?: (this: StateWithCells, message: M, current: T) => UpdateResult<T>
  reconciler?: Reconciler<T>
}
function container<T, M = T, E = any>(init: ContainerInitializer<T, M>): Container<T, M, E>
```

Program input. Value changes via messages dispatched to the store. Without `update`, messages _are_
the new values (type `M` = type `T`). With `update`, you define how incoming messages of type `M`
transform the current value.

`initialValue` may be a function. It is run (with `get` for reading other tokens) each time the
container is initialized or reset, so the initial value is created fresh for every store.

`meta(container)` accesses the container's `Meta` token.

### Cell

```ts
const people = container<Array<Cell<string>>, string>({
  initialValue() {
    return [this.cell("Cool Dude")]
  },
  update(name, current) {
    return { value: [...current, this.cell(name)] }
  },
})

people.at(($) => $[0]) // a writable reference to the first cell
```

A `Cell<T>` is an independently subscribable, writable part of a container's value. Cells can only
be created with `this.cell(...)` inside a container's `initialValue` or `update` function — so these
must be written as regular functions or methods, not arrow functions. Use `container.at(locator)` to
target a cell as if it were its own writable token; writing to a cell notifies only that cell's
subscribers, not the container's. Useful for forms, lists of records, and other cases where parts of
a container update independently.

When `update` returns a new value, reuse existing cells from `current` rather than creating new ones
for the same data, so subscribers to those cells stay connected.

### supplied

```ts
interface SuppliedStateInitializer<T> {
  name?: string
  initialValue: T
  reconciler?: Reconciler<T>
}
function supplied<T, E = any>(init: SuppliedStateInitializer<T>): SuppliedState<T, E>
```

Read-only values provided by the storage system. The `initialValue` is used until the storage system
supplies another. Set the `E` generic to type the error reason in the meta state.

`meta(supplied)` accesses the supplied state's `Meta` token.

### collection

```ts
interface CollectionInitializer<Key, S extends State<any>> {
  name?: string
  generator: (id: Key) => S
}
function collection<Key, S extends State<any>>(
  init: CollectionInitializer<Key, S> | ((id: Key) => S),
): Collection<Key, S>

// on Collection
token(key: Key): StateTokenHandle<S>
```

A keyed family of tokens. `token(key)` returns a `StateTokenHandle` for the token at that key; the
generator creates the token the first time a key is used in a store. A handle can be read,
subscribed to, written to, reset, and passed to `meta` like the token it stands for.

### Meta state

```ts
interface PendingMessage<M> {
  type: "pending"
  message: M
}
interface OkMessage {
  type: "ok"
}
interface ErrorMessage<M, E> {
  type: "error"
  message: M
  reason: E
}
type Meta<M, E> = OkMessage | PendingMessage<M> | ErrorMessage<M, E>
```

Program authors don't create Meta tokens directly — they access them via `meta(container)` /
`meta(supplied)` and read them in queries, effects, or views. Meta reflects the storage-system
status of the underlying token.

### Nested state (`at`)

```ts
// on Container, SuppliedState, DerivedState, StateReference, and StateTokenHandle
at<S extends State<any>>(locator: (value: T) => S): StateReference<S>
```

When a token's value contains other tokens, `at` returns a `StateReference` to the nested token. A
`StateReference` can be read, subscribed to, written to, and reset like the token it locates. It
follows the outer token: if the outer value changes to hold a different nested token, the
`StateReference` switches to that token. Calls chain, and the locator may return a meta token.

```ts
get(team.at((t) => t.leader).at((l) => l.name))
get(person.at((p) => meta(p.name)))
get(people.token("person-1").at((p) => p.name))
```

### split

```ts
function split<T>(list: State<Array<T>>, key: (item: T) => string): State<Array<State<T>>>
```

Turns a token holding an array into a token holding an array of per-item tokens, one for each key.
The outer array only publishes when keys are added, removed, or reordered; an item that changes
publishes only through its own token. Keys must be unique.

Use it with `subviews` so that changing one item updates that row without the list rebuilding any
rows. Each item view receives a `State<T>` and reads it with `get`:

```ts
const taskStates = split(tasks, (task) => task.id)

el.children.subviews((get) => get(taskStates), taskView)

function taskView(useItem: UseItem<State<Task>>): HTMLView {
  return (root) => {
    root.li((el) => {
      el.children.textNode(useItem((item, get) => get(item.data).label))
    })
  }
}
```

The item tokens are derived, so they are read-only. Write changes to the original list token.

## Reconcilers

`container`, `derived`, and `supplied` all accept an optional `reconciler`, which decides how much
of a token's old value to keep when a new one arrives:

```ts
type Reconciler<T> = (current: T, next: T) => T
```

Returning `current` means "nothing changed" and the token does not publish at all. Returning
anything else publishes that value. Combinators live in a separate entry point:

```ts
import { reconcileArray } from "spheres/store/reconciler"

const visibleItems = derived({
  query: (get) => get(allItems).filter((item) => !get(hidden).has(item.id)),
  reconciler: reconcileArray({ key: (item) => item.id }),
})
```

Use one to stop a `derived` list from publishing when a `filter` or `map` rebuilt an equivalent
value, and to carry old element objects forward so `subviews` only rebuilds rows that genuinely
changed. See `reconcilers.md`.

## Store

```ts
interface StoreInitializerActions {
  get: GetState
  supply<T>(container: PublishableState<T>, value: T): void
}
interface StoreOptions {
  id?: string
  init?: (actions: StoreInitializerActions, store: Store) => Promise<void>
}
class Store {
  dispatch(message: StoreMessage<any>): void
  initialized: Promise<void>
}
function createStore(options?: StoreOptions): Store
```

- `id` — identifies the store; needed when serializing multiple stores.
- `init` — async initialization. `supply` set values -- including meta state -- before the app runs.
  Await `store.initialized` to know when init has completed.

## Store messages

Factory functions that build `StoreMessage` values for `store.dispatch` (or for returning from view
event handlers).

### write

```ts
write<T, M = T>(container: Container<T, M>, value: M): WriteMessage<T, M>
```

Send a message to a container.

### update

```ts
update<T, M = T>(container: Container<T, M>, generator: (current: T) => M): UpdateMessage<T, M>
```

Compute the message from the container's current value.

### reset

```ts
reset<T, M = T>(container: Container<T, M>): ResetMessage<T, M>
```

Restore the container's `initialValue`.

### run

```ts
run(effect: () => void): RunMessage
```

Run an arbitrary function. Most useful inside a `batch` to sequence a side effect between message
applications.

### batch

```ts
batch(messages: ReadonlyArray<StoreMessage<any>>): BatchMessage
```

Apply many messages as one update. Effects depending on multiple changed values fire only once.

### use

```ts
use(rule: (get: GetState) => StoreMessage<any> | undefined): UseMessage
```

Build a message from current state. The generated message is dispatched immediately after the
`UseMessage` is processed.

## Configuring the store

### useHooks — store-level lifecycle

```ts
interface RegisterHookActions {
  get: GetState
  supply(value: any): void
  pending(value?: any): void
  error(reason: any, value: any): void
}
interface StoreHooks {
  onRegister(container: Container<any>, actions: RegisterHookActions): void
}
function useHooks(store: Store, hooks: StoreHooks): void
```

Runs once per container when it's first registered with the store. Useful for attaching
`ContainerHooks` at runtime.

### useContainerHooks — per-container lifecycle

```ts
interface WriteHookActions<T, M, E> {
  get: GetState
  ok(value: M): void
  pending(value: M): void
  error(reason: E, value: M): void
  current: T
}
interface ContainerHooks<T, M, E = unknown> {
  onWrite(message: M, actions: WriteHookActions<T, M, E>): void
}
function useContainerHooks<T, M, E>(
  store: Store,
  container: Container<T, M, E> | StateTokenHandle<Container<T, M, E>>,
  hooks: ContainerHooks<T, M, E>,
): void
```

`onWrite` runs every time a message is written to the container. Use it to persist the message, set
meta state, or transform the value before it lands.

### command + useCommand

```ts
interface CommandInitializer<M> {
  trigger?: (get: GetState) => M
}
function command<M>(init?: CommandInitializer<M>): Command<M>

interface CommandActions {
  get<T>(state: State<T>): T
  supply<T>(state: PublishableState<T>, value: T): void
  dispatch(message: StoreMessage): void
}
interface CommandManager<M> {
  exec(message: M, actions: CommandActions): void
}
function useCommand<M>(store: Store, command: Command<M>, handler: CommandManager<M>): void
```

Commands are messages from app logic to the storage system. Invoke with `exec(command, message)` via
dispatch. If `trigger` is provided, the command fires automatically whenever the reactive query
produces a new message.

The handler can read tokens, set values -- including meta -- on `SuppliedState`, and dispatch store
messages.

### useEffect

```ts
interface ReactiveEffect {
  init?: (get: GetState) => void
  run: (get: GetState) => void
}
interface ReactiveEffectHandle {
  unsubscribe(): void
}
function useEffect(store: Store, effect: ReactiveEffect): ReactiveEffectHandle
```

`init` runs once when the effect is registered. `run` fires reactively when any token read inside it
changes. Returns a handle you can `unsubscribe()` to stop the effect.

## Persistence pattern (localStorage)

```ts
const counter = container({
  initialValue: 0,
  update: (msg: "increment", current) =>
    msg === "increment" ? { value: current + 1 } : { value: current },
})

const store = createStore({
  init: async ({ supply }) => {
    supply(counter, Number(localStorage.getItem("counter") ?? 0))
  },
})

useEffect(store, {
  run: (get) => localStorage.setItem("counter", String(get(counter))),
})
```

## When to reach for what

| Need                                                          | Use                                      |
| ------------------------------------------------------------- | ---------------------------------------- |
| Mutable app input                                             | `container`                              |
| Read-only value derived from others                           | `derived`                                |
| External data loaded into the store                           | `supplied` + `init` or `command`         |
| Track pending/error status of async ops                       | `meta(container)` / `meta(supplied)`     |
| Persist a container on every write                            | `useContainerHooks` with `onWrite`       |
| Trigger external calls from state changes                     | `command` with `trigger`, or `useEffect` |
| Side effect (log, persist, notify) reactive to state          | `useEffect`                              |
| Dispatch many messages as one update                          | `batch`                                  |
| Stop a rebuilt-but-equivalent `derived` value from publishing | `reconciler` (see `reconcilers.md`)      |
| Keep `subviews` from rebuilding rows that did not change      | `reconcileArray({ key })`                |
| Update one row of a list without re-rendering the others      | `split`                                  |
