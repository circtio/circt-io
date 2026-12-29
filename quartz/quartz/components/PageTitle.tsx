import { QuartzComponent, QuartzComponentConstructor } from "./types"
import { classNames } from "../util/lang"

const PageTitle: QuartzComponent = ({ cfg, fileData, displayClass }) => (
  <>
    <a href="/" class={classNames(displayClass, "page-title")} aria-label="CIRCT home">
      <img src="/assets/mark.svg" width="34" height="32" alt="" />
      <span>{cfg.pageTitle}</span>
    </a>
    <nav class="docs-links" aria-label="Main">
      <a href="/docs/" aria-current={fileData.slug?.startsWith("docs/") ? "true" : undefined}>
        Docs
      </a>
      <a href="/blog/" aria-current={fileData.slug?.startsWith("blog/") ? "true" : undefined}>
        Journal
      </a>
      <a href="/simulator/" aria-label="Open simulator">
        Simulator
        <svg aria-hidden="true" viewBox="0 0 24 24" width="15" height="15">
          <use href="/assets/icons.svg#diagonal" />
        </svg>
      </a>
    </nav>
  </>
)

export default (() => PageTitle) satisfies QuartzComponentConstructor
