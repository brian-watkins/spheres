# Cells

Sometimes the value of a container is made up of parts that change independently. A list of records,
for example, or a form with many fields. If the whole container is the only thing that can be
subscribed to, then any change to one part notifies everything that depends on any other part. To
address this, we previously allowed a container's value to embed `Value` objects: small writable
pieces of state that could be subscribed to and written to on their own.

These were created by passing a function to `container` instead of an initializer object. That
function received a `value` generator and returned the initializer:

```ts
container((value) => ({
  initialValue: {
    name: value("Cool Dude"),
    age: value(38),
  },
}))
```

And a particular `Value` was targeted with `valueAt(container, ($) => $.name)`.

This approach had some problems:

1. It was a little awkward. The generator had to be threaded in from outside the initializer, and
   there was no way to use it from inside the container's `update` function.
2. The `Value` objects were created exactly once, when the container was defined. They were then
   part of the container's initial value, so they were shared by every store (token registry) that
   used the container -- for example, several stores in a test run, or separate requests during
   server side rendering. And when the container was reset, the same `Value` objects were published
   again, still holding whatever had last been written to them. So resetting the container did not
   actually reset its parts.
3. `valueAt` resolved the `Value` once and subscribed only to it. If the container ever produced a
   different `Value` for that part, a subscriber would stay attached to the old one.

### Decision

We will call these parts of a container's state _cells_, since that better describes what they are:
independently subscribable parts of some parent container's state. A cell only makes sense with
reference to a parent container.

Cells are created by calling `this.cell(initial)` from inside a container's `initialValue` function
or its `update` function. The `this` context of those functions is a `StateWithCells` object, which
provides the `cell` method:

```ts
container<Array<Cell<string>>, string>({
  initialValue() {
    return [this.cell("Cool Dude")]
  },
  update(name, current) {
    return { value: [...current, this.cell(name)] }
  },
})
```

In this way, it's very clear that cell-creation occurs within the context of a particular container.

Because cells can only be created inside a function, `initialValue` does not need to _always_ be a
function. A plain initial value cannot contain cells, so it is safe to share. When `initialValue` is
a function, it is run each time the container's state is created in a store and each time the
container is reset (it also receives `get`, so it can still derive the initial value from other
state). So each store, and each reset, gets fresh cells.

A cell is targeted via the existing `at` method on the container: `container.at(($) => $.name)`.

### Consequences

Using `this` means that `initialValue` and `update` must be written as regular functions or methods
(not arrow functions) if they need to create cells. TypeScript enforces this, since the `this`
parameter is typed. There is no meaningful performance cost: the functions are invoked with `call`
on a single shared context object, so no new functions or objects are created per message.

A reference created with `at` subscribes to the parent container as well as to the cell it resolves
to. This is what lets a subscriber follow the container to a fresh cell after a reset (or after an
update that replaces a cell). The cost is that such a subscriber runs again whenever the container
changes, even if its cell did not. In practice this should be small: views that render a list of
cells get each cell from the list item data and subscribe to the cell directly, and the list
subscribes to the container. We can revisit this if it shows up as a problem.

Since an `update` function can create cells, it can also accidentally replace them. An `update`
function should reuse the existing cells from the current value and only create cells for new data,
so that subscribers to the existing cells stay connected.
