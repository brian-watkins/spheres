import { Stateful, StateManifest, Store, write } from "../../store/index.js"
import { getTokenRegistry } from "../../store/store.js"
import { GetState, isStateful, runQuery } from "../../store/tokenRegistry.js"
import { voidElements } from "../../view/elementData.js"
import { HTMLBuilder, HTMLView } from "../../view/index.js"
import { EventsToDelegate } from "../../view/render/index.js"
import {
  listEndIndicator,
  listStartIndicator,
  matchEndIndicator,
  matchStartIndicator,
} from "../../view/render/fragmentHelpers.js"
import { IdSequence } from "../../view/render/idSequence.js"
import { getServerContext, ServerContext } from "./serverContext.js"
import {
  AbstractViewRenderer,
  ElementDefinition,
  UseItem,
  ViewDefinition,
  ViewMatcher,
} from "../../view/render/viewRenderer.js"
import { ListItemTemplateContext } from "../../view/render/templateContext.js"
import { AbstractViewConfig } from "../../view/render/viewConfig.js"
import { MatcherBuilder } from "../../view/render/viewMatcherBuilder.js"
import {
  addTemplate,
  emptyTemplate,
  HTMLTemplate,
  stringForTemplate,
  templateFromStateful,
  templateFromString,
  toStatefulString,
} from "./template.js"
import { escapeAttributeValue, escapeText } from "./htmlEscaping.js"
import { HeadElementRenderer } from "./elementRenderers/headElementRenderer.js"
import { HtmlElementRenderer } from "./elementRenderers/htmlElementRenderer.js"
import { BodyElementRenderer } from "./elementRenderers/bodyElementRenderer.js"
import { BaseElementRenderer, ElementRenderer } from "./elementRenderers/elementRenderer.js"
import { ScriptElementRenderer } from "./elementRenderers/scriptElementRenderer.js"
import { getActivationTemplate, storeIdToken } from "./elementRenderers/activationElements.js"
import { LinkElementRenderer } from "./elementRenderers/linkElementRenderer.js"
import { ShadowRootTemplateRenderer } from "./elementRenderers/shadowRootTemplateRenderer.js"
import {
  BasicElementConfigSupport,
  ElementConfigSupport,
  ElementSupport,
} from "../../view/elementSupport.js"
import {
  createListItemOverlayRegistry,
  ViewOverlayTokenRegistry,
} from "./templateOverlayRegistry.js"

export type HTMLStringRenderer = (store: Store) => string

export interface RendererOptions {
  stateManifest?: StateManifest
  activationScripts?: ReadonlyArray<string>
}

export interface InternalRendererOptions extends RendererOptions {
  isStreaming?: boolean
}

interface TemplateOptions extends InternalRendererOptions {
  serverContext: ServerContext | undefined
}

export function createStringRenderer(
  view: HTMLView,
  options: RendererOptions = {},
): HTMLStringRenderer {
  return buildStringRenderer(view, options)
}

export function buildStringRenderer(
  view: HTMLView,
  options: InternalRendererOptions,
): HTMLStringRenderer {
  let template: HTMLTemplate | undefined

  return (store) => {
    template ??= buildTemplate(view, { ...options, serverContext: getServerContext() })

    store.dispatch(write(storeIdToken, store.id))
    return stringForTemplate(getTokenRegistry(store), template)
  }
}

function buildTemplate(view: HTMLView, options: TemplateOptions): HTMLTemplate {
  const renderer = new StringRenderer(new HTMLMarkupSupport(), options, new IdSequence())
  renderer.subview(view)

  return renderer.hasBodyElement
    ? renderer.getTemplate()
    : addTemplate(renderer.getTemplate(), getActivationTemplate(options))
}

const ZERO_WIDTH_SPACE_ENTITY = "&#x200b;"
const ZERO_WIDTH_SPACE_CHARACTER = "\u200b"

const rawTextElements = new Set(["script", "style"])

class StringRenderer extends AbstractViewRenderer {
  hasBodyElement: boolean = false

  private _template: HTMLTemplate = emptyTemplate()

  constructor(
    private elementSupport: ElementSupport,
    private options: TemplateOptions,
    private idSequence: IdSequence,
  ) {
    super()
  }

  getTemplate(): HTMLTemplate {
    return this._template
  }

  private appendToTemplate(next: HTMLTemplate) {
    this._template = addTemplate(this._template, next)
  }

  private appendStringToTemplate(content: string) {
    this.appendToTemplate(templateFromString(content))
  }

  textNode(value: string | Stateful<string>): this {
    if (isStateful(value)) {
      const text = toStatefulString(value)
      this.appendToTemplate(
        templateFromStateful((registry) => escapeText(text(registry)) || ZERO_WIDTH_SPACE_ENTITY),
      )
    } else {
      this.appendStringToTemplate(escapeText(value))
    }

    return this
  }

  private getElementRenderer(tag: string): ElementRenderer {
    switch (tag) {
      case "head":
        return new HeadElementRenderer(
          this.options.serverContext,
          this.options.isStreaming ?? false,
        )
      case "html":
        return new HtmlElementRenderer()
      case "body":
        this.hasBodyElement = true
        return new BodyElementRenderer(
          this.options.serverContext,
          this.options.stateManifest,
          this.options.activationScripts,
        )
      case "script":
        return new ScriptElementRenderer(this.options.serverContext)
      case "link":
        return new LinkElementRenderer(this.options.serverContext)
      default:
        return new BaseElementRenderer()
    }
  }

  element(tag: string, builder?: ElementDefinition, support?: ElementSupport): this {
    return this.renderElement(tag, builder, this.getElementRenderer(tag), support)
  }

  private renderElement(
    tag: string,
    builder: ElementDefinition | undefined,
    elementRenderer: ElementRenderer,
    support?: ElementSupport,
  ): this {
    const elementId = this.idSequence.next

    const rendererDelegate = support ?? this.elementSupport

    const configSupport =
      elementRenderer.getConfigSupport() ?? rendererDelegate.getConfigSupport(tag)

    const config = new StringConfig(configSupport, elementId)
    const children = rawTextElements.has(tag)
      ? new RawTextStringRenderer()
      : new StringRenderer(rendererDelegate, this.options, this.idSequence)

    builder?.({
      config,
      children: children,
    })

    configSupport.postBuild?.(config)

    this.appendToTemplate(elementRenderer.preTagTemplate())

    this.appendStringToTemplate(`<${tag}`)

    this.appendToTemplate(config.template)

    this.appendStringToTemplate(">")

    if (voidElements().has(tag)) {
      return this
    }

    this.appendToTemplate(elementRenderer.preChildrenTemplate())

    if (config.shadowRootBuilder !== undefined) {
      this.renderElement(
        "template",
        config.shadowRootBuilder,
        new ShadowRootTemplateRenderer(),
        rendererDelegate,
      )
    }

    this.appendContent(config, children)

    this.appendToTemplate(elementRenderer.postChildrenTemplate())

    this.appendStringToTemplate(`</${tag}>`)

    this.appendToTemplate(elementRenderer.postTagTemplate())

    return this
  }

  private appendContent(config: StringConfig, children: StringRenderer | RawTextStringRenderer) {
    const innerHTML = config.innerHTMLContent
    if (innerHTML === undefined) {
      this.appendToTemplate(children.getTemplate())
      if (children.hasBodyElement) {
        this.hasBodyElement = true
      }
      return
    }

    if (isStateful(innerHTML)) {
      this.appendToTemplate(templateFromStateful(toStatefulString(innerHTML)))
    } else {
      this.appendStringToTemplate(innerHTML)
    }
  }

  subviews<T>(
    data: (get: GetState) => ReadonlyArray<T>,
    viewGenerator: (useItem: UseItem<T>) => ViewDefinition,
  ): this {
    const elementId = this.idSequence.next

    const renderer = new StringRenderer(
      this.elementSupport,
      this.options,
      new IdSequence(elementId),
    )
    const templateContext = new ListItemTemplateContext(renderer, viewGenerator)

    this.appendToTemplate({
      strings: [`<!--${listStartIndicator(elementId)}-->`, `<!--${listEndIndicator(elementId)}-->`],
      statefuls: [
        (registry) => {
          const listData = runQuery(registry, data)
          let html: string = ""
          for (let i = 0; i < listData.length; i++) {
            let overlayRegistry = createListItemOverlayRegistry(
              templateContext,
              registry,
              listData[i],
              i,
            )
            html += stringForTemplate(overlayRegistry, renderer.getTemplate())
          }
          return html
        },
      ],
    })

    return this
  }

  subviewMatching(matcherGenerator: (matcher: ViewMatcher) => void): this {
    const elementId = this.idSequence.next
    const templateMatcherBuilder = new MatcherBuilder(
      createStringTemplate(this.elementSupport, this.options, elementId),
    )
    matcherGenerator(templateMatcherBuilder)
    const templateCollection = templateMatcherBuilder.collection

    this.appendToTemplate({
      strings: [
        `<!--${matchStartIndicator(elementId)}-->`,
        `<!--${matchEndIndicator(elementId)}-->`,
      ],
      statefuls: [
        (registry) => {
          const selection = runQuery(registry, (get) => templateCollection.match(get))
          switch (selection.type) {
            case "empty": {
              return ""
            }
            case "view": {
              const templateContext = selection.templateContext()
              return stringForTemplate(
                new ViewOverlayTokenRegistry(registry, templateContext.origin),
                templateContext.template,
              )
            }
          }
        },
      ],
    })

    return this
  }
}

function createStringTemplate(
  elementSupport: ElementSupport,
  options: TemplateOptions,
  elementId: string,
): (view: ViewDefinition, selectorId: number) => HTMLTemplate {
  return (view, selectorId) => {
    const renderer = new StringRenderer(
      elementSupport,
      options,
      new IdSequence(`${elementId}.${selectorId}`),
    )
    view(renderer as unknown as HTMLBuilder)
    return renderer.getTemplate()
  }
}

class StringConfig extends AbstractViewConfig {
  template: HTMLTemplate = {
    strings: [""],
    statefuls: [],
  }

  innerHTMLContent: string | Stateful<string> | undefined = undefined

  constructor(
    configSupport: ElementConfigSupport,
    private elementId: string,
  ) {
    super(configSupport)
  }

  private appendToTemplate(next: HTMLTemplate) {
    this.template = addTemplate(this.template, next)
  }

  innerHTML(html: string | Stateful<string>): this {
    this.innerHTMLContent = html
    return this
  }

  elementIdentifier(): this {
    // there is no element to identify when rendering to a string
    // if there is an identifier when rendering on the server side
    // then it must get activated on the client side in order to be used
    return this
  }

  attribute(name: string, value: string | Stateful<string>): this {
    if (isStateful(value)) {
      this.appendToTemplate(
        templateFromStateful(
          toStatefulString((get) => {
            const attrValue = value(get)
            if (attrValue === undefined) {
              return ""
            } else {
              return attributeString(name, attrValue)
            }
          }),
        ),
      )
    } else {
      this.appendToTemplate(templateFromString(attributeString(name, value)))
    }

    return this
  }

  property(): this {
    throw new Error("Method not implemented.")
  }

  on<E extends keyof HTMLElementEventMap | string>(event: E): this {
    if (EventsToDelegate.has(event)) {
      return this.attribute(`data-spheres-${event}`, this.elementId)
    } else {
      return this
    }
  }
}

function attributeString(name: string, value: string): string {
  const valuePart = value === "" ? "" : `="${escapeAttributeValue(value)}"`
  return ` ${name}${valuePart}`
}

class HTMLMarkupSupport implements ElementSupport {
  rootTag: string = "html"
  private configSupport = new BasicElementConfigSupport()

  createElement(): Element {
    throw new Error("Creating elements not supported during SSR.")
  }

  getConfigSupport(): ElementConfigSupport {
    return this.configSupport
  }
}

class RawTextStringRenderer extends AbstractViewRenderer {
  readonly hasBodyElement = false

  private _template: HTMLTemplate = emptyTemplate()

  getTemplate(): HTMLTemplate {
    return this._template
  }

  textNode(value: string | Stateful<string>): this {
    const template = isStateful(value)
      ? templateFromStateful(toStatefulString(value, ZERO_WIDTH_SPACE_CHARACTER))
      : templateFromString(value)
    this._template = addTemplate(this._template, template)
    return this
  }

  element(tag: string): this {
    throw new Error(`Cannot render a ${tag} element as raw text content`)
  }

  subviews(): this {
    throw new Error("Cannot render a list of views as raw text content")
  }

  subviewMatching(): this {
    throw new Error("Cannot render a conditional view as raw text content")
  }
}
