// Onde um ponto da ilustração cai na janela. A imagem cobre a janela inteira
// (object-fit: cover) encostada embaixo e centrada: a vila e a praia nunca saem.

export interface Size {
  w: number
  h: number
}

/** `x` e `y` em fração da imagem (0 a 1); devolve px da janela. */
export function onScreen(image: Size, view: Size, x: number, y: number): { x: number; y: number } {
  const scale = Math.max(view.w / image.w, view.h / image.h)
  const left = (view.w - image.w * scale) / 2
  const top = view.h - image.h * scale
  return { x: left + x * image.w * scale, y: top + y * image.h * scale }
}

/** Janela em pé (celular): usa a ilustração em pé. */
export const isTall = (view: Size): boolean => view.w / view.h < 0.85
