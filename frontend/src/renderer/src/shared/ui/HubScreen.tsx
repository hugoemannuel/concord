/**
 * Tela de cards de uma aba do trilho (Melhorias, Área do time): cabeçalho com
 * ícone e título, uma frase e a grade de HubCard (uma coluna no celular, três
 * do `md` para cima).
 */
function HubScreen({
  icon,
  title,
  intro,
  children
}: {
  icon: React.ReactNode
  title: string
  intro: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <div className="flex h-full w-full overflow-hidden bg-primary backdrop-blur-2xl text-strong">
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex h-14 shrink-0 items-center gap-3 border-b border-subtle px-4">
          {icon}
          <h1 className="text-ds-md font-bold tracking-wide text-strong">{title}</h1>
        </header>
        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="mx-auto flex max-w-5xl flex-col gap-6">
            <p className="text-ds-sm text-muted">{intro}</p>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">{children}</div>
          </div>
        </main>
      </div>
    </div>
  )
}

export default HubScreen
