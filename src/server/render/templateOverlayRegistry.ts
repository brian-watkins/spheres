import { OverlayTokenRegistry } from "../../store/registry/overlayTokenRegistry.js"
import { clone, Container } from "../../store/state/container.js"
import {
  StateMap,
  StateMapToken,
  createStateMap,
  generateStateManager,
  Token,
  StateHandler,
  TokenRegistry,
  StateToken,
  State,
  TokenOrigin,
  tokenOrigin,
} from "../../store/tokenRegistry.js"
import { ListItemReader } from "../../view/render/effects/list/itemReader.js"
import { ListItemTemplateContext } from "../../view/render/templateContext.js"

export function createListItemOverlayRegistry(
  context: ListItemTemplateContext<any>,
  rootRegistry: TokenRegistry,
  itemData: any,
  index: number,
): ListItemOverlayTokenRegistry {
  return new ListItemOverlayTokenRegistry(
    rootRegistry,
    context.listItemDataToken,
    new ListItemReader(itemData, index),
    context,
  )
}

export class ViewOverlayTokenRegistry extends OverlayTokenRegistry {
  private registry: Map<Token, any> = new Map()

  constructor(
    parentRegistry: TokenRegistry,
    private origin: TokenOrigin,
  ) {
    super(parentRegistry)
  }

  getState<S extends StateToken<unknown>>(token: S): StateHandler<S> {
    if (token[tokenOrigin] === this.origin) {
      let publisher = this.registry.get(token)
      if (publisher === undefined) {
        publisher = generateStateManager(this, token)
        if (token instanceof Container) {
          // Allow the onRegister store hook to fire for this container (if defined)
          const rootToken = token[clone]()
          this.parentRegistry.setState(rootToken, publisher)
        }
        this.registry.set(token, publisher)
      }
      return publisher
    }

    return super.getState(token)
  }

  getStateMap<Key, S extends State<any>>(token: StateMapToken<Key, S>): StateMap<Key, S> {
    if (token[tokenOrigin] !== this.origin) {
      return super.getStateMap(token)
    }

    let stateMap: StateMap<Key, S> | undefined = this.registry.get(token)
    if (stateMap === undefined) {
      stateMap = token[createStateMap](this)
      this.registry.set(token, stateMap)
    }
    return stateMap
  }
}

export class ListItemOverlayTokenRegistry extends ViewOverlayTokenRegistry {
  constructor(
    rootRegistry: TokenRegistry,
    private listItemDataToken: State<unknown>,
    private listItemDataReader: ListItemReader<any>,
    origin: TokenOrigin,
  ) {
    super(rootRegistry, origin)
  }

  getState<S extends StateToken<unknown>>(token: S): StateHandler<S> {
    if (token === this.listItemDataToken) {
      return this.listItemDataReader as StateHandler<S>
    }

    return super.getState(token)
  }
}
