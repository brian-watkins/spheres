import {
  createStateHandler,
  GetState,
  StateListenerType,
  StatePublisher,
  TokenRegistry,
  getStateHandler,
  PublishableState,
  StateToken,
  StateDerivation,
  State,
  initListener,
  TokenOrigin,
  tokenOrigin,
} from "../tokenRegistry.js"
import type { Container } from "./container.js"
import { Publisher } from "./handler/publisher.js"
import type { SuppliedState } from "./supplied.js"
import { isStateTokenHandle, mapStateToken, type StateTokenHandle } from "./stateReference.js"

export interface PendingMessage<M> {
  type: "pending"
  message: M
}

export interface OkMessage {
  type: "ok"
}

export interface ErrorMessage<M, E> {
  type: "error"
  message: M
  reason: E
}

export type Meta<M, E> = OkMessage | PendingMessage<M> | ErrorMessage<M, E>

const okMessage: OkMessage = { type: "ok" }

export function ok(): OkMessage {
  return okMessage
}

export function pending(): PendingMessage<undefined>
export function pending<M>(message: M): PendingMessage<M>
export function pending<M>(message?: M): PendingMessage<M | undefined> {
  return {
    type: "pending",
    message,
  }
}

export function error<E>(reason: E): ErrorMessage<undefined, E>
export function error<M, E>(reason: E, message: M): ErrorMessage<M, E>
export function error<M, E>(reason: E, message?: M): ErrorMessage<M | undefined, E> {
  return {
    type: "error",
    message,
    reason,
  }
}

const metaTokenRegistry = new WeakMap<State<any>, MetaState<any, any, any>>()

export function meta<T, M, E>(state: Container<T, M, E>): MetaState<T, M, E>
export function meta<T, M, E>(
  state: StateTokenHandle<Container<T, M, E>>,
): PublishableState<Meta<M, E>>
export function meta<T, E>(state: SuppliedState<T, E>): MetaState<T, undefined, E>
export function meta<T, E>(
  state: StateTokenHandle<SuppliedState<T, E>>,
): PublishableState<Meta<undefined, E>>
export function meta<T, M, E>(state: Container<T, M, E> | SuppliedState<T, E>): MetaState<T, M, E>
export function meta<T, M, E>(
  state:
    | Container<T, M, E>
    | SuppliedState<T, E>
    | StateTokenHandle<Container<T, M, E>>
    | StateTokenHandle<SuppliedState<T, E>>,
): PublishableState<Meta<M, E>> {
  if (isStateTokenHandle(state)) {
    return mapStateToken(state, (token: Container<T, M, E> | SuppliedState<T, E>) => meta(token), {
      name: "meta",
    })
  }

  let metaToken = metaTokenRegistry.get(state)
  if (metaToken === undefined) {
    metaToken = new MetaState(state)
    metaTokenRegistry.set(state, metaToken)
  }
  return metaToken
}

export class MetaState<T, M, E = unknown> implements PublishableState<Meta<M, E>> {
  readonly name: string;
  [tokenOrigin]: TokenOrigin | undefined

  constructor(private token: StateToken<T>) {
    this.name = `meta[${token}]`
    this[tokenOrigin] = token[tokenOrigin]
  }

  [getStateHandler](registry: TokenRegistry): StatePublisher<Meta<M, E>> {
    return registry.getState(this)
  }

  [createStateHandler](
    registry: TokenRegistry,
    serializedState?: Meta<M, E>,
  ): StatePublisher<Meta<M, E>> {
    const reader = new MetaStateReader<M, E>(this.token, serializedState ?? ok())
    initListener(registry, reader)
    return reader
  }

  toString() {
    return this.name
  }
}

class MetaStateReader<M, E> extends Publisher<Meta<M, E>> implements StateDerivation {
  readonly type = StateListenerType.Derivation

  constructor(
    private token: StateToken<any>,
    initialValue: Meta<M, E>,
  ) {
    super(initialValue)
  }

  didDetach() {}

  get willUpdate(): boolean {
    return this.isPending
  }

  hasSubscribers(): boolean {
    // always assert we have subscribers so we are never detached from
    // our dependency (the token) since we wouldn't know how to rebuild
    // the state if we had to re-initialize
    return true
  }

  init(get: GetState): void {
    // Subscribe to state updates on the token
    get(this.token)
  }

  run(get: GetState): void {
    // Resubscribe to state updates on this token
    get(this.token)

    if (this.value === ok()) {
      this.notifyStable()
      return
    }

    this.value = ok()

    this.runSubscribers()
  }
}
