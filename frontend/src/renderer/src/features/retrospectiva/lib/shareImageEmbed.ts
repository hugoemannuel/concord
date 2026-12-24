import { askHost } from './embedHost'

// No app Android, o build troca lib/shareImage por este arquivo: o desenho é o mesmo, e salvar, copiar e
// compartilhar ficam com o app (o WebView não tem essas APIs do navegador).
export { paintShareCard } from './shareImage'

const base64Of = (canvas: HTMLCanvasElement): string => canvas.toDataURL('image/png').split(',')[1]

export const saveCard = (canvas: HTMLCanvasElement): Promise<void> => askHost('save', base64Of(canvas))
export const copyCard = (canvas: HTMLCanvasElement): Promise<void> => askHost('copy', base64Of(canvas))
export const canShareImage = (): boolean => true
export const shareCard = (canvas: HTMLCanvasElement): Promise<void> => askHost('share', base64Of(canvas))
