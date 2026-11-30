import { getInitialValue, ResettableState } from "../message.js"
import {
  GetState,
  getStateHandler,
  resolveState,
  runQuery,
  State,
  StateBatch,
  StateHandler,
  StateMapToken,
  TokenRegistry,
} from "../tokenRegistry.js"

export type StateValue<S> = S extends State<infer V> ? V : never

export type Referenced<S> = Pick<
  S,
  Extract<keyof S, typeof getStateHandler | typeof getInitialValue>
>

export abstract class AbstractStateReference<S extends State<any>> implements State<StateValue<S>> {
  abstract target(registry: TokenRegistry): S

  [getStateHandler](registry: TokenRegistry): StateHandler<S> {
    return this.target(registry)[getStateHandler](registry) as StateHandler<S>
  }

  [getInitialValue](registry: TokenRegistry, batch?: StateBatch): StateValue<S> {
    const token = this.target(registry) as unknown as ResettableState<StateValue<S>>
    return token[getInitialValue](registry, batch)
  }
}

const handleSource = Symbol("handleSource")

export type StateTokenHandle<S> = Referenced<S> & { readonly [handleSource]: S }

class StateMapHandle<Key, S extends State<any>> extends AbstractStateReference<S> {
  constructor(
    private token: StateMapToken<Key, S>,
    private key: Key,
  ) {
    super()
  }

  target(registry: TokenRegistry): S {
    return registry.getStateMap(this.token).get(this.key)
  }

  toString() {
    return `${this.token}[${this.key}]`
  }
}

export function stateTokenHandle<Key, S extends State<any>>(
  token: StateMapToken<Key, S>,
  key: Key,
): StateTokenHandle<S> {
  return new StateMapHandle(token, key) as unknown as StateTokenHandle<S>
}

export function isStateTokenHandle(state: object): state is StateTokenHandle<any> {
  return state instanceof StateMapHandle || state instanceof MappedStateTokenHandle
}

export function resolveStateTokenHandle<S extends State<any>>(
  registry: TokenRegistry,
  state: StateTokenHandle<S>,
): S {
  return (state as unknown as StateMapHandle<unknown, S>).target(registry)
}

class MappedStateTokenHandle<
  S extends State<any>,
  R extends State<any>,
> extends AbstractStateReference<R> {
  constructor(
    private source: AbstractStateReference<S>,
    private map: (token: S) => R,
    private name: string,
  ) {
    super()
  }

  target(registry: TokenRegistry): R {
    return this.map(this.source.target(registry))
  }

  toString() {
    return `${this.name}[${this.source}]`
  }
}

export interface MapTokenOptions {
  name?: string
}

export function mapStateToken<S extends State<any>, R extends State<any>>(
  source: StateTokenHandle<S>,
  map: (token: S) => R,
  options: MapTokenOptions = {},
): StateTokenHandle<R> {
  return new MappedStateTokenHandle<S, R>(
    source as unknown as AbstractStateReference<S>,
    map,
    options.name ?? "mappedReference",
  ) as unknown as StateTokenHandle<R>
}

export type StateReference<S> = Referenced<S> & {
  at<R extends State<any>>(locator: (value: StateValue<S>) => R): StateReference<R>
}

class StateTokenReference<S extends State<any>> extends AbstractStateReference<S> {
  constructor(
    private parent: State<any>,
    private locator: (value: any) => S,
  ) {
    super()
  }

  target(registry: TokenRegistry): S {
    return runQuery(registry, (get) => this[resolveState](get))
  }

  [resolveState](get: GetState): S {
    return this.locator(get(this.parent))
  }

  at<R extends State<any>>(locator: (value: StateValue<S>) => R): StateReference<R> {
    return stateReference(this, locator)
  }

  toString() {
    return `StateReference[${this.parent}]`
  }
}

export function stateReference<S extends State<any>>(
  parent: State<any>,
  locator: (value: any) => S,
): StateReference<S> {
  return new StateTokenReference(parent, locator) as unknown as StateReference<S>
}
