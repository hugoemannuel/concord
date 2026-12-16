import BackFrame from './BackFrame'

/**
 * Para páginas sem lista própria na esquerda (Propostas, Novidades): no
 * celular põe o "voltar para canais e conversas" no canto do cabeçalho delas,
 * sem mexer na página.
 */
function MobileBackFrame({ children }: { children: React.ReactNode }): React.JSX.Element {
  return <BackFrame back={null}>{children}</BackFrame>
}

export default MobileBackFrame
