import { PageLayout, SharedLayout } from "./quartz/cfg"
import * as Component from "./quartz/components"
import { FileTrieNode } from "./quartz/util/fileTrie"

const explorerSortFn = (a: FileTrieNode, b: FileTrieNode) => {
  // Repeated names such as "simulation" refer to both a guide folder
  // and a reference page. Match the reference index within that folder.
  const order: Record<string, number> =
    a.slug.startsWith("docs/reference/") && !a.isFolder
      ? {
          "ruby-dsl": 0,
          components: 1,
          compiler: 2,
          import: 3,
          export: 4,
          simulation: 5,
          "gate-level": 6,
          performance: 7,
          cli: 8,
          debugging: 9,
          diagrams: 10,
          "web-simulator": 11,
          cpu8: 12,
          "mos-6502": 13,
          "apple-ii": 14,
          "game-boy": 15,
          "risc-v": 16,
        }
      : {
          docs: 0,
          books: 1,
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
          reference: 9,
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
      Books: "/books/",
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
    // Guides and reference share this tree. Search also includes the books.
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
