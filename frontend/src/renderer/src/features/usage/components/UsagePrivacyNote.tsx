/** Configurações → Privacidade: o que o app conta sobre o uso (ADR 0137). O mesmo texto está no Android. */
export function UsagePrivacyNote(): React.JSX.Element {
  return (
    <section className="border-b border-subtle pb-6">
      <h2 className="mb-3 text-ds-sm font-medium text-muted">Uso do app</h2>
      <p className="text-ds-md text-secondary">
        A gente conta quais funções da Salinha você usa, quantas vezes e em que dias, os minutos de
        uso, a plataforma e a versão do app, para saber o que vale a pena melhorar. Nunca o que você
        escreve, fala, busca ou joga, nem com quem. As contagens ficam ligadas à sua conta por 31
        dias; depois sobram só os totais, sem ninguém identificado. No painel dos devs aparecem só
        totais.
      </p>
    </section>
  )
}
