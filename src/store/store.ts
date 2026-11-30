import { Container } from "./state/container.js"
import {
  isStateTokenHandle,
  resolveStateTokenHandle,
  type StateTokenHandle,
} from "./state/stateReference.js"
import { dispatchMessage, StoreMessage } from "./message.js"
import { error, meta, ok, pending } from "./state/meta.js"
import { WeakMapTokenRegistry } from "./registry/weakMapTokenRegistry.js"
import {
  Command,
  getStateHandler,
  GetState,
  initializeCommand,
  initListener,
  StateEffect,
  StateListenerType,
  State,
  Subscriber,
  TokenRegistry,
  PublishableState,
  StateBatch,
  runQuery,
  resolveToken,
} from "./tokenRegistry.js"
import { CommandManager, ManagedCommandController } from "./command/managedCommandController.js"
import { RootTokenRegistry } from "./registry/rootTokenRegistry.js"
import { Writable, WritableTarget } from "./state/handler/writable.js"

export interface StoreInitializerActions {
  get: GetState
  supply<T>(container: PublishableState<T>, value: T): void
}

export interface StoreOptions {
  id?: string
  init?: (actions: StoreInitializerActions, store: Store) => Promise<void>
}

export function createStore(options: StoreOptions = {}): Store {
  return new Store(options)
}

export interface WriteHookActions<T, M, E> {
  get: GetState
  ok(value: M): void
  pending(value: M): void
  error(reason: E, value: M): void
  current: T
}

export interface ContainerHooks<T, M, E = unknown> {
  onWrite(message: M, actions: WriteHookActions<T, M, E>): void
}

export interface RegisterHookActions {
  get: GetState
  supply(value: any): void
  pending(value?: any): void
  error(reason: any, value: any): void
}

export interface StoreHooks {
  onRegister(container: Container<any>, actions: RegisterHookActions): void
}

export interface ReactiveEffect {
  init?: (get: GetState) => void
  run: (get: GetState) => void
}

export interface ReactiveEffectHandle {
  unsubscribe: () => void
}

const tokenRegistry = Symbol("tokenRegistry")
const setTokenRegistry = Symbol("set-tokenRegistry")

export function getTokenRegistry(store: Store): RootTokenRegistry {
  return store[tokenRegistry]()
}

export class Store {
  private registry: RootTokenRegistry
  readonly id: string
  private initializerPromise: Promise<void> | undefined

  constructor(options: StoreOptions = {}) {
    this.id = storeId(options.id)
    this.registry = new WeakMapTokenRegistry()

    if (options.init) {
      this.initializerPromise = this.initialize(options.init)
    }
  }

  private initialize(
    initializer: (actions: StoreInitializerActions, store: Store) => Promise<void>,
  ): Promise<void> {
    return initializer(initializerActions(this.registry), this)
  }

  get initialized(): Promise<void> {
    if (this.initializerPromise !== undefined) {
      return this.initializerPromise
    } else {
      return Promise.resolve()
    }
  }

  [tokenRegistry](): RootTokenRegistry {
    return this.registry
  }

  [setTokenRegistry](registry: RootTokenRegistry) {
    this.registry = registry
  }

  dispatch(message: StoreMessage<any>) {
    dispatchMessage(this.registry, message)
  }
}

export function useEffect(store: Store, effect: ReactiveEffect): ReactiveEffectHandle {
  return new EffectListener(getTokenRegistry(store), effect)
}

export function useCommand<M>(
  store: Store,
  command: Command<M>,
  manager: CommandManager<NoInfer<M>>,
) {
  const registry = getTokenRegistry(store)
  const controller = new ManagedCommandController(manager)
  registry.setCommand(command, controller)
  command[initializeCommand](registry)
}

export function useHooks(store: Store, hooks: StoreHooks) {
  getTokenRegistry(store).onRegister((token, batch) => {
    const registry = getTokenRegistry(store)
    // Note: We don't pass the batch through in the case of
    // supply, pending, or error because at this point there
    // cannot be any subscribers to the container so it's fine
    // to just publish immediately. And by passing the batch
    // we would cause other problems -- a test will fail if you try
    // to pass the batch in the supply case.
    hooks.onRegister(token, {
      get: (state) => {
        return runQuery(registry, (get) => get(state), batch)
      },
      supply: (value) => {
        token[getStateHandler](registry).publish(value)
      },
      pending: (value) => {
        meta(token)[getStateHandler](registry).publish(pending(value))
      },
      error: (reason, value) => {
        meta(token)[getStateHandler](registry).publish(error(reason, value))
      },
    })
  })
}

export function useContainerHooks<T, M, E>(
  store: Store,
  token: Container<T, M, E> | StateTokenHandle<Container<T, M, E>>,
  hooks: ContainerHooks<NoInfer<T>, NoInfer<M>, NoInfer<E>>,
) {
  const registry = getTokenRegistry(store)
  const container = isStateTokenHandle(token) ? resolveStateTokenHandle(registry, token) : token
  const writable = registry.getState(container) as Writable<T, M>
  if (hooks.onWrite) {
    writable.onWrite((target) => (message, batch) => {
      hooks.onWrite(message, containerWriteActions(registry, container, target, batch))
    })
  }
}

function initializerActions(registry: TokenRegistry): StoreInitializerActions {
  return {
    get: (state) => runQuery(registry, (get) => get(state)),
    supply: <T>(writable: PublishableState<T>, value: T) => {
      writable[getStateHandler](registry).publish(value)
    },
  }
}

function containerWriteActions<T, M, E>(
  registry: TokenRegistry,
  container: Container<T, M>,
  writable: WritableTarget<T, M>,
  batch: StateBatch | undefined,
): WriteHookActions<T, M, E> {
  return {
    get: (state) => {
      return runQuery(registry, (get) => get(state), batch)
    },
    ok: (message) => {
      writable.write(message, batch)
      registry.getState(meta(container)).publish(ok(), batch)
    },
    pending: (message) => {
      registry.getState(meta(container)).publish(pending(message), batch)
    },
    error: (reason, message) => {
      registry.getState(meta(container)).publish(error(reason, message), batch)
    },
    current: writable.getValue(),
  }
}

class EffectListener implements StateEffect, ReactiveEffectHandle {
  readonly type = StateListenerType.UserEffect
  private dependencies = new Set<State<any>>()
  private isUnsubscribed = false
  private subscriber: Subscriber

  constructor(
    private registry: TokenRegistry,
    private effect: ReactiveEffect,
  ) {
    this.subscriber = initListener(registry, this)
  }

  init(get: GetState): void {
    if (this.effect.init !== undefined) {
      this.effect.init(this.track(get))
    } else {
      this.effect.run(this.track(get))
    }
  }

  run(get: GetState): void {
    if (this.isUnsubscribed) return

    this.dependencies.clear()
    this.effect.run(this.track(get))
  }

  private track(get: GetState): GetState {
    const tracked: GetState = (token) => {
      const resolved = resolveToken(token, tracked)
      this.dependencies.add(resolved)
      return get(resolved)
    }
    return tracked
  }

  unsubscribe() {
    this.isUnsubscribed = true
    for (const token of this.dependencies) {
      token[getStateHandler](this.registry).removeSubscriber(this.subscriber)
    }
    this.dependencies.clear()
  }
}

function storeId(id: string | undefined): string {
  return `_spheres_store_data_${id ?? ""}`
}
