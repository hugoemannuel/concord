// A imagem escolhida para o ícone do cargo, antes do recorte (que a corta em
// quadrado e reduz; o servidor aceita até 256 KB).

export const ROLE_ICON_ACCEPT = 'image/png,image/jpeg,image/webp'

/** O motivo de recusar o tipo do arquivo; null = serve. GIF não: o ícone não anima. */
export function roleIconFileError(file: { type: string }): string | null {
  return ROLE_ICON_ACCEPT.split(',').includes(file.type)
    ? null
    : 'Use uma imagem PNG, JPEG ou WebP.'
}
