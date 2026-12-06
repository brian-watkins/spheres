import { OverlayTokenRegistry } from "../../store/registry/overlayTokenRegistry.js"
import {
  StateMap,
  StateMapToken,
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
      return this.getOwnState(this.registry, token)
    }

    return super.getState(token)
  }

  getStateMap<Key, S extends State<any>>(token: StateMapToken<Key, S>): StateMap<Key, S> {
    return this.getOwnStateMap(this.origin, this.registry, token)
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
