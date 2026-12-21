/**
 * Envio de um formulário dentro de uma janela aberta por outro formulário. No
 * React o evento sobe pela árvore de componentes, mesmo com a janela num
 * portal: sem parar aqui, "Agendar" também enviaria o campo de mensagem.
 */
export function ownSubmit(e: Pick<React.FormEvent, 'preventDefault' | 'stopPropagation'>): void {
  e.preventDefault()
  e.stopPropagation()
}
