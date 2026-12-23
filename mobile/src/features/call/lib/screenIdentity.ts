// A tela (ou só o som dela) pode ser publicada por uma segunda conexão da mesma pessoa, com a identidade
// `<userId>:screen` (docs/adr/0031 e 0122). Para o app, a mídia é sempre da pessoa dona.
const SCREEN_SUFFIX = ':screen'

export const isScreenHelper = (identity: string): boolean => identity.length > SCREEN_SUFFIX.length && identity.endsWith(SCREEN_SUFFIX)

/** De quem é a mídia deste participante. */
export const mediaOwner = (identity: string): string => (isScreenHelper(identity) ? identity.slice(0, -SCREEN_SUFFIX.length) : identity)
