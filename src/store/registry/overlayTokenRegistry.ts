import { clone, Container } from "../state/container.js"
import {
  StateMap,
  StateMapToken,
  Command,
  CommandController,
  createStateMap,
  generateStateManager,
  State,
  StateReader,
  StateHandler,
  Token,
  TokenOrigin,
  tokenOrigin,
  TokenRegistry,
  StateToken,
} from "../tokenRegistry.js"

interface TokenStorage {
  get(token: Token): any
  set(token: Token, value: any): unknown
}

export class OverlayTokenRegistry implements TokenRegistry {
  constructor(protected parentRegistry: TokenRegistry) {}

  getState<S extends StateToken<unknown>>(token: S): StateHandler<S> {
    return this.parentRegistry.getState(token)
  }

  setState<T>(state: StateToken<T>, publisher: StateReader<T>): void {
    return this.parentRegistry.setState(state, publisher)
  }

  getCommand(token: Command<any>): CommandController<any> {
    return this.parentRegistry.getCommand(token)
  }

  setCommand(token: Command<any>, controller: CommandController<any>): void {
    return this.parentRegistry.setCommand(token, controller)
  }

  getStateMap<Key, S extends State<any>>(token: StateMapToken<Key, S>): StateMap<Key, S> {
    return this.parentRegistry.getStateMap(token)
  }

  protected createOwnState<S extends StateToken<unknown>>(token: S): StateHandler<S> {
    const publisher = generateStateManager(this, token)
    if (token instanceof Container) {
      // Allow the onRegister store hook to fire for this container (if defined)
      const rootToken = token[clone]()
      this.parentRegistry.setState(rootToken, publisher)
    }
    return publisher as StateHandler<S>
  }

  protected getOwnState<S extends StateToken<unknown>>(
    storage: TokenStorage,
    token: S,
  ): StateHandler<S> {
    let publisher = storage.get(token)
    if (publisher === undefined) {
      publisher = this.createOwnState(token)
      storage.set(token, publisher)
    }
    return publisher
  }

  protected getOwnStateMap<Key, S extends State<any>>(
    origin: TokenOrigin | undefined,
    storage: TokenStorage,
    token: StateMapToken<Key, S>,
  ): StateMap<Key, S> {
    if (origin === undefined || token[tokenOrigin] !== origin) {
      return this.parentRegistry.getStateMap(token)
    }

    let stateMap: StateMap<Key, S> | undefined = storage.get(token)
    if (stateMap === undefined) {
      stateMap = token[createStateMap](this)
      storage.set(token, stateMap)
    }
    return stateMap
  }
}
