export const getStateHandler = Symbol("getStateHandler")

export const resolveState = Symbol("resolveState")

export interface State<Value> {
  [getStateHandler](registry: TokenRegistry): StateReader<Value>
  [resolveState]?(get: GetState): State<Value>
}

export const tokenOrigin = Symbol("tokenOrigin")

export type TokenOrigin = object

export function resolveToken<T>(state: State<T>, get: GetState): State<T> {
  const resolved = state[resolveState]?.(get)
  return resolved === undefined ? state : resolveToken(resolved, get)
}

export interface StateToken<Value> extends State<Value> {
  readonly name: string | undefined
  [tokenOrigin]: TokenOrigin | undefined
  [createStateHandler](registry: TokenRegistry): StateReader<Value>
}

export type GetState = <S>(state: State<S>) => S

export type Stateful<T> = (get: GetState) => T

export function isStateful<T>(value: T | Stateful<T>): value is Stateful<T> {
  return typeof value === "function"
}

export function runQuery<M>(
  registry: TokenRegistry,
  query: (get: GetState) => M,
  batch?: StateBatch,
): M {
  if (batch?.isOpen()) {
    batch.apply()
  }
  return getQuery(registry, query)
}

function getQuery<M>(registry: TokenRegistry, query: (get: GetState) => M): M {
  return query((token) => token[getStateHandler](registry).getValue())
}

export function generateStateManager<S>(
  registry: TokenRegistry,
  token: StateToken<S>,
): StateReader<S> {
  return token[createStateHandler](registry)
}

export const createController = Symbol("createController")
export const createStateHandler = Symbol("createStateHandler")

export type StateListenerVersion = number

export enum StateListenerType {
  Derivation,
  ViewEffect,
  ElementEffect,
  UserEffect,
}

export interface EffectList extends Iterable<Subscriber> {
  addViewEffect(subscriber: Subscriber): void
  addElementEffect(subscriber: Subscriber): void
  addUserEffect(subscriber: Subscriber): void
}

export interface StateDerivation {
  readonly type: StateListenerType.Derivation
  isStale?: boolean
  didDetach(): void
  hasSubscribers(): boolean
  prepareSubscribers: (effects: EffectList) => void
  notifyStable(): void
  init(get: GetState, context?: any): void
  run(get: GetState, context?: any): void
}

export interface StateEffect {
  readonly type:
    | StateListenerType.ViewEffect
    | StateListenerType.ElementEffect
    | StateListenerType.UserEffect
  init(get: GetState, context?: any): void
  run(get: GetState, context?: any): void
}

export type StateListener = StateEffect | StateDerivation

export function initListener(
  registry: TokenRegistry,
  listener: StateListener,
  context?: any,
): Subscriber {
  const subscriber = createSubscriber(registry, listener, context)
  listener.init(subscriber.generateGetState(), context)
  return subscriber
}

export class Subscriber {
  private version: StateListenerVersion = 0
  private parent: Subscribable | undefined = undefined
  private dirty: boolean = false

  constructor(
    readonly registry: TokenRegistry,
    private listener: StateListener,
    private context?: any,
  ) {}

  private subscribeOnGet<T>(token: State<T>): T {
    if (token[resolveState] !== undefined) {
      token = resolveToken(token, (state) => this.subscribeOnGet(state))
    }

    const reader = token[getStateHandler](this.registry)

    if (reader.willUpdate) {
      if (this.listener.type === StateListenerType.Derivation) {
        this.listener.isStale = true
      }
      this.updateOn(reader)
    }

    reader.addSubscriber(this)
    return reader.getValue()
  }

  generateGetState(): GetState {
    return this.subscribeOnGet.bind(this)
  }

  getVersion(): StateListenerVersion {
    return this.version
  }

  prepareForUpdate(dependency: Subscribable, effects: EffectList): void {
    this.updateOn(dependency)
    switch (this.listener.type) {
      case StateListenerType.Derivation:
        this.listener.prepareSubscribers(effects)
        if (!this.listener.hasSubscribers()) {
          this.version = -1
          dependency.removeSubscriber(this)
          this.listener.didDetach()
        }
        break
      case StateListenerType.ViewEffect:
        effects.addViewEffect(this)
        break
      case StateListenerType.ElementEffect:
        effects.addElementEffect(this)
        break
      case StateListenerType.UserEffect:
        effects.addUserEffect(this)
        break
    }
  }

  updateOn(dependency: Subscribable): void {
    this.parent = dependency
  }

  dependencyUpdated(dependency: Subscribable): void {
    if (this.parent !== dependency) {
      this.dirty = true
      return
    }

    if (this.listener.type === StateListenerType.Derivation) {
      this.runListener()
    } else {
      this.parent = undefined
      this.dirty = true
    }
  }

  dependencyStable(dependency: Subscribable): void {
    if (this.parent !== dependency) {
      return
    }

    if (this.listener.type === StateListenerType.Derivation) {
      if (this.dirty) {
        this.runListener()
      } else {
        this.parent = undefined
        this.listener.notifyStable()
      }
    }
  }

  run(): void {
    if (this.dirty) {
      this.runListener()
    }
  }

  private runListener() {
    this.version = this.version + 1
    this.listener.run(this.generateGetState(), this.context)

    if (this.listener.type === StateListenerType.Derivation && this.listener.isStale) {
      this.dirty = true
      this.listener.isStale = false
    } else {
      this.parent = undefined
      this.dirty = false
    }
  }
}

export interface Subscribable {
  addSubscriber(subscriber: Subscriber): void
  removeSubscriber(subscriber: Subscriber): void
}

export interface StateReader<T> extends Subscribable {
  willUpdate?: boolean
  prepareForRead?(registry: TokenRegistry): void
  getValue(): T
}

export interface StateBatch {
  add(subscribable: Subscribable): void
  apply(): void
  publish(): void
  isOpen(): boolean
  close(): void
}

export interface StatePublisher<T> extends StateReader<T> {
  publish(value: T, batch?: StateBatch): void
}

export interface StateWriter<T, M = T> extends StatePublisher<T> {
  write(value: M, batch?: StateBatch): void
}

export interface PublishableState<T> extends State<T> {
  [getStateHandler](registry: TokenRegistry): StatePublisher<T>
}

export interface WritableState<T, M = T> extends State<T> {
  [getStateHandler](registry: TokenRegistry): StateWriter<T, M>
}

export function createSubscriber(
  registry: TokenRegistry,
  listener: StateListener,
  context?: any,
): Subscriber {
  return new Subscriber(registry, listener, context)
}

export interface CommandController<T> {
  run(registry: TokenRegistry, message: T): void
}

export const initializeCommand = Symbol("initializeCommand")

export abstract class Command<M> {
  constructor(readonly name: string | undefined) {}

  abstract [createController](registry: TokenRegistry): CommandController<M>

  abstract [initializeCommand](registry: TokenRegistry): void

  toString() {
    return this.name ?? "Command"
  }
}

export const createStateMap = Symbol("createStateMap")

export interface StateMap<Key, S extends State<any>> {
  get(key: Key): S
}

export interface StateMapToken<Key, S extends State<any>> {
  readonly name: string | undefined
  [tokenOrigin]: TokenOrigin | undefined
  [createStateMap](registry: TokenRegistry): StateMap<Key, S>
}

// The keys a registry stores entries under: state tokens (mapped to their
// handlers) and state map tokens (mapped to their state maps). They are always
// different objects, so one map can hold both.
export type Token = StateToken<unknown> | StateMapToken<unknown, any> | Command<unknown>

export type StateHandler<S extends State<unknown>> = ReturnType<S[typeof getStateHandler]>

export interface TokenRegistry {
  getState<S extends StateToken<unknown>>(token: S): StateHandler<S>
  setState<T>(state: StateToken<T>, publisher: StateReader<T>): void
  getStateMap<Key, S extends State<any>>(token: StateMapToken<Key, S>): StateMap<Key, S>
  getCommand(token: Command<unknown>): CommandController<unknown>
  setCommand(token: Command<unknown>, controller: CommandController<unknown>): void
}
