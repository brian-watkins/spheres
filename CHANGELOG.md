# spheres

## 0.33.0

### Minor Changes

- 63c760d: Collections defined in a view function are garbage collected when the view is unmounted.
- ad5a06c: Streaming zones works with a content security policy that blocks inline scripts.
- 6be99b8: Removed "value" concept. Containers can create "cells" for independently subscribable
  state via "this.cell('my-state')"

### Patch Changes

- c6e5141: Streamed zone html is properly escaped to avoid potential script execution
- 6636d9e: Streaming now works for pages without a head element.
- 05a62d2: Allow non-vite server builds to set the vite manifest for use in SSR
- cc86d58: Access state nested within state via the 'at' method on Containers, DerivedState, and
  SuppliedState

## 0.32.6

### Patch Changes

- 0f904cd: Escape state and html attributes and text streamed from the server
- f90dbbf: Add split function for creating array of state tokens from a list
- 6a4818f: Derived state stops updating when nothing subscribes to it

## 0.32.5

### Patch Changes

- 62697ec: Fix bug with conditional subviews losing subscriptions

## 0.32.4

### Patch Changes

- ad97c4c: fix meta state in conditional and list views

## 0.32.3

### Patch Changes

- 05141b3: Reset works inside a batch

## 0.32.2

### Patch Changes

- f475f0b: Support for controlled textarea elements via value config property

## 0.32.1

### Patch Changes

- 4c4f2fc: Match views reset internal state on render to fix potential memory leaks

## 0.32.0

### Minor Changes

- bd84931: Support for attaching shadow dom to elements declaratively

## 0.31.0

### Minor Changes

- 6244b72: Reconciler functions prevent unnecessary state updates

### Patch Changes

- 2a16447: Support for matching subviews with view tokens inside lists
- 1c43543: Improved batch message handling

## 0.30.2

### Patch Changes

- c63aa82: Support for ReadonlyArray state in html and svg list views (subviews)

## 0.30.1

### Patch Changes

- 04a2399: Upgrade dependencies and allow Vite 8 as peer dependency

## 0.30.0

### Minor Changes

- 70ed140: Command managers can dispatch store messages via `dispatch` on `CommandActions`.
- 70ed140: Access meta state via the `meta(token)` function instead of a `.meta` property on
  containers and supplied state. `pending`/`error` methods on command and store initializer actions
  have been removed in favor of supplying values directly to `meta(token)`.
- 70ed140: Introduce `ElementIdentifier` for referencing DOM elements from a command manager. Custom
  command managers can now resolve elements via `withDomActions`/`DomCommandManager`/`GetElement`.
- 70ed140: `activateZone` accepts a `configureStore` option and returns a promise that resolves once
  the store has initialized, to avoid race conditions during streaming. The `view` option has been
  renamed to `setupView`.

## 0.29.0

### Minor Changes

- d2d5895: Rename subviewFrom to subviewMatching

## 0.28.0

### Minor Changes

- c19d889: Support for fragments on view roots

### Patch Changes

- 876f502: Improved list patching algorithm

## 0.27.3

### Patch Changes

- 67407d7: Support native methods on events in event handlers

## 0.27.2

### Patch Changes

- c908c2b: Fixed bugs with list item reactive state handling

## 0.27.1

### Patch Changes

- 39a68de: Publish skill with package and add link in README

## 0.27.0

### Minor Changes

- b79201d: Value generator is provided to container initializer so that values are only used within
  containers
- 54ec021: UseCase provides data for union case selector templates

### Patch Changes

- c16c948: Make vite a peer dependency
- 6f36f50: Fix dropped effects when parent dependency does not update but others do

## 0.26.6

### Patch Changes

- 80379fe: Fix import extensions

## 0.26.5

### Patch Changes

- 368e0eb: Batched state changes are applied in one pass

## 0.26.4

### Patch Changes

- beba653: Improvements for streaming multiple zones

## 0.26.3

### Patch Changes

- d56cffe: Streaming works with bundled code

## 0.26.2

### Patch Changes

- 8ffe100: Ensure initial state is processed before streamed state

## 0.26.1

### Patch Changes

- bc9b095: Fix import extensions

## 0.26.0

### Minor Changes

- 993f626: Stream messages written to tokens in the state manifest
- 71d82ec: Internal view tokens trigger onRegister hook; added optional id token to container

### Patch Changes

- 2f7cfe2: Allow onRegister hook to add hooks to containers
- b4020f0: Wait to deserialize streamed data until the chunk has been fully streamed

## 0.25.2

### Patch Changes

- a680a06: Fix dropped subscriptions with union type view selector

## 0.25.1

### Patch Changes

- 2d82d17: Select view no longer loses subscriptions

## 0.25.0

### Minor Changes

- 43eed2c: Performance improvements; better memory management; new subviews api

## 0.24.0

### Minor Changes

- 4e2712e: Better support for special markup, like SVG

## 0.23.3

### Patch Changes

- 09086f4: Only stream changes to meta state

## 0.23.2

### Patch Changes

- dcc5fd3: SSR Store data is included in initial html when using built assets

## 0.23.1

### Patch Changes

- 05f9190: Streaming works even if there is no data to stream

## 0.23.0

### Minor Changes

- 00c0539: Support for streaming data during SSR
- 6035e21: Initializer works with multiple containers
- a0080ba: Define initializer when creating a store
- 2338bbf: Use record with serializing/deserializing tokens

### Patch Changes

- 16218bc: Default StoreMessage type to any

## 0.22.7

### Patch Changes

- 634dd9c: Performance improvements

## 0.22.6

### Patch Changes

- 2cd8e07: Run user-defined effects after all rendering is complete

## 0.22.5

### Patch Changes

- 053e9a5: Allow access to event subtype properties

## 0.22.4

### Patch Changes

- bb05d85: Support for event bubbling (and canceling via stopPropagation)

## 0.22.3

### Patch Changes

- 4b02a07: Fix events with union selectors

## 0.22.2

### Patch Changes

- 1fbb64e: Reset meta state value whenever a write hook sends an ok message

## 0.22.1

### Patch Changes

- 684bb85: Fix for when server rendered stateful text is empty

## 0.22.0

### Minor Changes

- 946d1d3: Support for selecting views by case of discriminated unions

### Patch Changes

- da69e16: Add DOCTYPE when rendering html tag to string
- de66acf: Fix possible glitches in nested effects with derived state

## 0.21.1

### Patch Changes

- be2ebe4: Fix esm imports

## 0.21.0

### Minor Changes

- 478fe1a: Enable tree shaking for SVG code

### Patch Changes

- 47cd3f9: Enable tree shaking for Store code

## 0.20.0

### Minor Changes

- ba54892: Use reusable string renderer for server-side rendering

## 0.19.3

### Patch Changes

- 48217c9: Add base path to assets when transformed by the plugin
- 48217c9: Set build options for each environment via the plugin

## 0.19.2

### Patch Changes

- 0276623: Vite plugin injects vite context automatically

## 0.19.1

### Patch Changes

- fbea9da: Move virtual module types into their own folder

## 0.19.0

### Minor Changes

- e1984ef: Plugin provides a virtual module with vite context

## 0.18.0

### Minor Changes

- 87e0f6b: Vite plugin for easy dev and build config

## 0.17.1

### Patch Changes

- 8594e0c: No longer escape quotes in text nodes renderer to string
- 7578448: Void elements are rendered to string without closing tag

## 0.17.0

### Minor Changes

- 6b0e308: Serialize meta values for containers
- 7a32b7f: Better type support for containers with supplied values

## 0.16.0

### Minor Changes

- 805e249: Easier API for initializing container state

## 0.15.5

### Patch Changes

- 27efc16: Fix for inserting new items in list

## 0.15.4

### Patch Changes

- a8093d6: Set prev link when activating items in list

## 0.15.3

### Patch Changes

- 24dadb7: Fix bug with reordering list items

## 0.15.2

### Patch Changes

- 1a4f687: Fixed list reordering bug

## 0.15.1

### Patch Changes

- cc1d18b: Export UpdateResult type

## 0.15.0

### Minor Changes

- Use collections to dynamically reference state tokens
- Serialize and deserialize state by providing a map from string id to token
- Removed id attribute from state; use name for debugging purposes
- Performance improvements

## 0.14.2

### Patch Changes

- f0f2bf7: Fix type of index token for subviews

## 0.14.1

### Patch Changes

- cbc3ecf: Performance improvements

## 0.14.0

### Minor Changes

- 15ed39e: More flexible serializable store

## 0.13.1

### Patch Changes

- cba3bcc: Initialize derived state with a query function
- 762d52a: Notify subscribers upon list item update instead of re-rendering
- eb31b08: Fix for activating stores with data that have store hooks

## 0.13.0

### Minor Changes

- 2cfd097: Support for defining state internal to views
- cc0b7e4: Support for activating multiple SSR stores

## 0.12.0

### Minor Changes

- 3b999bb: Serialize store for automatic state transfer from server to client
- a394d78: Provide parent element when activating a view
- 3b999bb: Remove onPublish container hook

## 0.11.1

### Patch Changes

- 9e36b8b: Fix extensions on imports

## 0.11.0

### Minor Changes

- adfca2f: Performance improvements

## 0.10.0

### Minor Changes

- dd6b980: Simplified, purely reactive view API

## 0.9.1

### Patch Changes

- a8bd20d: Fixed example in README

## 0.9.0

### Minor Changes

- 475734c: Fixed distribution

## 0.8.0

### Minor Changes

- 40c444a: Initial Release
