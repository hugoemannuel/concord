/**
 * Ninguém no app usa o evento animationiteration, mas o React se inscreve nele (como em
 * todos). Só de haver um ouvinte, o navegador acorda a página a cada volta de cada animação
 * sem fim, e cada vez recalcula o estilo de todas elas: a neve do Natal, com o app parado,
 * custava 66 ms por segundo num PC lento e passou a 2. Chame antes do createRoot, com
 * Element.prototype (os portais também se inscrevem). Quem precisar do evento um dia deve
 * usar element.animate() ou animationend.
 */
export function ignoreAnimationLoops(proto: Pick<Element, 'addEventListener'>): void {
  const add = proto.addEventListener
  proto.addEventListener = function (this: Element, type: string, ...rest: unknown[]): void {
    if (type !== 'animationiteration') Reflect.apply(add, this, [type, ...rest])
  }
}
