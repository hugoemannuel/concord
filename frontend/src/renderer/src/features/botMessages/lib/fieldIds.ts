/** Ids que o campo aponta (aria-describedby): só o erro e a ajuda que existem na tela. */
export function describedBy(id: string, has: { error?: string; help?: string }): string | undefined {
  const ids = [has.error && `${id}-erro`, has.help && `${id}-ajuda`].filter(Boolean)
  return ids.length ? ids.join(' ') : undefined
}
