/** Contra o que os números estão sendo comparados. */
export function ComparedWith({ previous }: { previous: object | null }): React.JSX.Element {
  return (
    <p className="text-ds-xs text-muted">
      {previous
        ? '“Antes” é o período de mesmo tamanho que terminou quando este começou.'
        : 'Sem comparação: o período anterior tem poucos dados.'}
    </p>
  )
}
