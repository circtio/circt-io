import { PageLayout, SharedLayout } from "./quartz/cfg"
import * as Component from "./quartz/components"
import { FileTrieNode } from "./quartz/util/fileTrie"

const explorerSortFn = (a: FileTrieNode, b: FileTrieNode) => {
  const order: Record<string, number> = {
    docs: 0,
    blog: 1,
    introduction: 0,
    installation: 1,
    "getting-started": 0,
    "first-circuit": 1,
    basics: 2,
    components: 3,
    architecture: 4,
    simulation: 5,
    synthesis: 6,
    tools: 7,
    showcase: 8,
  }
  const orderA = order[a.slugSegment]
  const orderB = order[b.slugSegment]
  if (orderA !== undefined && orderB !== undefined) return orderA - orderB
  if (orderA !== undefined) return -1
  if (orderB !== undefined) return 1

  if ((!a.isFolder && !b.isFolder) || (a.isFolder && b.isFolder)) {
    return a.displayName.localeCompare(b.displayName, undefined, {
      numeric: true,
      sensitivity: "base",
    })
  }
  return a.isFolder ? -1 : 1
}

export const sharedPageComponents: SharedLayout = {
  head: Component.Head(),
  header: [],
  afterBody: [],
  footer: Component.Footer({
    links: {
      Home: "/",
      Docs: "/docs/",
      Journal: "/blog/",
      Simulator: "/simulator/",
      GitHub: "https://github.com/circtio",
      "X @circtai": "https://x.com/circtai",
    },
  }),
}

const navigation = [
  Component.PageTitle(),
  Component.Darkmode(),
  Component.Search(),
  Component.Explorer({
    sortFn: explorerSortFn,
    // The explorer is the documentation tree. Journal chapters and standalone
    // references remain available from the shared search index.
    filterFn: (node) => node.slugSegment === "docs" || node.slug?.startsWith("docs/") === true,
  }),
]

const articleHeader = [
  Component.ConditionalRender({
    component: Component.Breadcrumbs({ spacerSymbol: "/", showCurrentPage: false }),
    condition: ({ fileData }) => !["index", "docs/index"].includes(fileData.slug!),
  }),
  Component.ArticleTitle(),
  Component.ConditionalRender({
    component: Component.ContentMeta(),
    condition: ({ fileData }) => !fileData.slug?.startsWith("docs/"),
  }),
]

export const defaultContentPageLayout: PageLayout = {
  beforeBody: [...articleHeader, Component.TagList()],
  left: navigation,
  right: [Component.DesktopOnly(Component.TableOfContents())],
}

export const defaultListPageLayout: PageLayout = {
  beforeBody: articleHeader,
  left: navigation,
  right: [],
}
