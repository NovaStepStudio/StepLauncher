// Barrel del dominio News (panel completo de noticias, no widget).
// Reexporta la vista, la lógica y los tipos del dominio.
export { default as NewsPanel } from './NewsPanel.vue'
export { useNewsPanel } from './NewsPanel'
export { markdownSlug, renderMarkdown } from './Markdown'
export type { MarkdownOptions } from './Markdown'
export type { NewsCardItem, NewsFeedId, NewsSort } from './Types'
