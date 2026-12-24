import CopyField from './CopyField'

/** O token recém-criado: a única vez em que ele aparece. */
export default function TokenBox({ token }: { token: string }): React.JSX.Element {
  return (
    <section
      aria-label="Token do bot"
      className="flex min-w-0 flex-col gap-3 rounded-xl border border-warning/40 bg-warning/10 p-4"
    >
      <div>
        <h2 className="text-ds-md font-semibold text-strong">Guarde o token do bot</h2>
        <p className="mt-0.5 text-ds-sm text-secondary">
          É a senha dele, e aparece só agora. Você só precisa dele para ligar um programa ao bot. Não mande para
          ninguém, nem para uma IA. Perdeu? Gere outro na aba Avançado.
        </p>
      </div>
      <CopyField label="Token" value={token} copyLabel="Copiar token" />
    </section>
  )
}
