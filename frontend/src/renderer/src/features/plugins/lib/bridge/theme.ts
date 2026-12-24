import type { PluginTheme } from './protocol'

/** Nome no plugin (--salinha-<nome>) → token do app (assets/theme.css). */
const TOKENS: Record<string, string> = {
  fundo: '--bg-primary',
  cartao: '--bg-surface',
  texto: '--text-strong',
  'texto-fraco': '--text-muted',
  borda: '--border-normal',
  destaque: '--brand',
  sucesso: '--green',
  perigo: '--text-danger'
}

/** As cores do tema em vigor, para o plugin combinar com o app. */
export function readPluginTheme(root: HTMLElement = document.documentElement): PluginTheme {
  const style = getComputedStyle(root)
  const cores: Record<string, string> = { 'destaque-texto': '#ffffff' }
  for (const [name, token] of Object.entries(TOKENS)) cores[name] = style.getPropertyValue(token).trim()
  return { modo: root.dataset.scheme === 'light' ? 'claro' : 'escuro', cores }
}

/** Avisa quando o tema muda (data-theme e data-scheme no <html>, ver themeStore). */
export function watchTheme(onChange: (theme: PluginTheme) => void): () => void {
  const observer = new MutationObserver(() => onChange(readPluginTheme()))
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-scheme'] })
  return () => observer.disconnect()
}
