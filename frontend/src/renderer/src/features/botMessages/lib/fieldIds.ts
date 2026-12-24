/** Ids que o campo aponta (aria-describedby) para a ajuda e o erro. */
export const describedBy = (id: string, error: string | undefined): string =>
  error ? `${id}-erro ${id}-ajuda` : `${id}-ajuda`
