import { QuartzConfig } from "./quartz/cfg"
import { Content } from "./quartz/components"
import * as Plugin from "./quartz/plugins"

const config: QuartzConfig = {
  configuration: {
    pageTitle: "CIRCT",
    pageTitleSuffix: " | CIRCT",
    enableSPA: false,
    enablePopovers: true,
    analytics: null,
    locale: "en-US",
    baseUrl: "circt.io",
    ignorePatterns: ["private", "templates", ".obsidian"],
    defaultDateType: "created",
    theme: {
      fontOrigin: "local",
      cdnCaching: false,
      typography: {
        header: "Geist",
        body: "Geist",
        code: "Geist Mono",
      },
      colors: {
        lightMode: {
          light: "#faf9f5",
          lightgray: "#dbe0e8",
          gray: "#505a70",
          darkgray: "#262f45",
          dark: "#111624",
          secondary: "#1748d9",
          tertiary: "#103bb8",
          highlight: "#edf2ff",
          textHighlight: "#d3e2ff",
        },
        darkMode: {
          light: "#101728",
          lightgray: "#34405a",
          gray: "#acb9d1",
          darkgray: "#d9e1ef",
          dark: "#f7f9ff",
          secondary: "#98bbff",
          tertiary: "#c6dbff",
          highlight: "#203357",
          textHighlight: "#344f7b",
        },
      },
    },
  },
  plugins: {
    transformers: [
      Plugin.FrontMatter(),
      Plugin.CreatedModifiedDate({
        // The build combines files from two checkouts in a temporary directory.
        priority: ["frontmatter", "filesystem"],
      }),
      Plugin.SyntaxHighlighting({
        theme: {
          light: "github-light-high-contrast",
          dark: "github-dark-high-contrast",
        },
        keepBackground: false,
      }),
      Plugin.ObsidianFlavoredMarkdown({ enableInHtmlEmbed: false }),
      Plugin.GitHubFlavoredMarkdown(),
      Plugin.TableOfContents(),
      // Resolve ../ links between guides relative to their source directories.
      Plugin.CrawlLinks({ markdownLinkResolution: "relative" }),
      Plugin.Description(),
    ],
    filters: [Plugin.RemoveDrafts()],
    emitters: [
      Plugin.AliasRedirects(),
      Plugin.ComponentResources(),
      Plugin.ContentPage(),
      // The authored indexes group every page by task. A directory listing
      // repeats those links and orders them by temporary file creation time.
      Plugin.FolderPage({ pageBody: Content() }),
      Plugin.TagPage({
        sort: (a, b) =>
          (a.frontmatter?.title ?? "").localeCompare(b.frontmatter?.title ?? "", "en"),
      }),
      Plugin.ContentIndex({
        enableSiteMap: true,
        enableRSS: true,
      }),
      Plugin.Assets(),
      Plugin.Static(),
      Plugin.Favicon(),
      Plugin.NotFoundPage(),
    ],
  },
}

export default config
