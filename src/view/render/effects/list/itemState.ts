import { OverlayTokenRegistry } from "../../../../store/registry/overlayTokenRegistry.js"
import { OverlayStateHandler } from "../../../../store/state/handler/overlayStateHandler.js"
import {
  StateMap,
  StateMapToken,
  State,
  StateHandler,
  Token,
  StateToken,
  TokenOrigin,
  TokenRegistry,
  tokenOrigin,
} from "../../../../store/tokenRegistry.js"
import { ListItemTemplateContext } from "../../templateContext.js"
import { ListItem } from "../../viewRenderer.js"
import { ListItemReader } from "./itemReader.js"

class ExternalStateHandler extends OverlayStateHandler {
  next: ExternalStateHandler | undefined = undefined

  constructor(
    registry: TokenRegistry,
    readonly token: StateToken<unknown>,
  ) {
    super(registry, token)
  }
}

export class ItemState extends OverlayTokenRegistry {
  private itemRegistry: WeakMap<Token, any> | undefined = undefined
  private externalStateHead: ExternalStateHandler | undefined = undefined

  static newInstance(
    data: any,
    index: number,
    parentRegistry: TokenRegistry,
    context: ListItemTemplateContext<any>,
  ): ItemState {
    return new ItemState(
      parentRegistry,
      context.listItemDataToken,
      new ListItemReader(data, index),
      context,
    )
  }

  private constructor(
    parentRegistry: TokenRegistry,
    private listItemDataToken: State<ListItem<any>>,
    private listItemDataReader: ListItemReader<any>,
    private origin: TokenOrigin,
  ) {
    super(parentRegistry)
  }

  getRegistry(): WeakMap<Token, any> {
    if (this.itemRegistry === undefined) {
      this.itemRegistry = new WeakMap()
    }
    return this.itemRegistry
  }

  getStateMap<Key, S extends State<any>>(token: StateMapToken<Key, S>): StateMap<Key, S> {
    return this.getOwnStateMap(this.origin, this.getRegistry(), token)
  }

  getState<S extends StateToken<unknown>>(token: S): StateHandler<S> {
    if (token === this.listItemDataToken) {
      return this.listItemDataReader as StateHandler<S>
    }

    if (token[tokenOrigin] === this.origin) {
      return this.getOwnState(this.getRegistry(), token)
    }

    return this.getExternalState(token)
  }

  private getExternalState<S extends StateToken<unknown>>(token: S): StateHandler<S> {
    for (let handler = this.externalStateHead; handler !== undefined; handler = handler.next) {
      if (handler.token === token) {
        return handler as StateHandler<S>
      }
    }

    const overlayHandler = new ExternalStateHandler(this.parentRegistry, token)
    overlayHandler.next = this.externalStateHead
    this.externalStateHead = overlayHandler

    return overlayHandler as StateHandler<S>
  }

  unsubscribeFromExternalState() {
    for (let handler = this.externalStateHead; handler !== undefined; handler = handler.next) {
      handler.detach()
    }
  }

  updateIndex(index: number) {
    this.listItemDataReader.updateIndex(index)
  }
}
