/** A parte, desenhada. Só reforça o número ao lado, que é o que o leitor de tela lê. */
export function ShareBar({ share }: { share: number }): React.JSX.Element {
  return (
    <div aria-hidden className="h-1.5 w-full overflow-hidden rounded-full bg-fg/10">
      <div className="h-full rounded-full bg-brand" style={{ width: `${Math.min(share, 100)}%` }} />
    </div>
  )
}
