import { useState } from 'react'
import type { WelcomeAnswers } from '../api/boasVindas'
import type { WelcomeDraft } from '../lib/draft'
import { allSteps, finishesHere, stepButton, toggleAnswer } from '../lib/steps'
import WelcomeCard, { type WelcomeChannel } from './WelcomeCard'

/** O que quem entra vai ver, com o que está no rascunho. Dá para clicar; nada é gravado. */
export default function WelcomePreview({
  serverName,
  draft,
  channels
}: {
  serverName: string
  draft: WelcomeDraft
  channels: WelcomeChannel[]
}): React.JSX.Element {
  const [wanted, setWanted] = useState(0)
  const [answers, setAnswers] = useState<WelcomeAnswers>({})
  const [agreed, setAgreed] = useState(false)
  const steps = allSteps(draft)
  // O rascunho muda embaixo da prévia: o passo aberto pode não existir mais.
  const index = Math.min(wanted, steps.length - 1)
  const step = steps[index]
  return (
    <div className="flex flex-col gap-4 rounded-xl border border-subtle bg-modal p-4">
      <h3 className="break-words text-ds-lg font-semibold text-strong">Boas-vindas a {serverName}</h3>
      {step ? (
        <WelcomeCard
          step={step}
          index={index}
          total={steps.length}
          message={draft.message}
          rules={draft.rules}
          channels={channels}
          answers={answers}
          onAnswer={(question, optionId) => setAnswers((a) => toggleAnswer(a, question, optionId))}
          agreed={agreed}
          onAgree={setAgreed}
          onChannel={() => {}}
          button={stepButton({ step, mode: 'entry', last: finishesHere(steps, index), answers, agreed })}
          busy={false}
          onNext={() => setWanted(index + 1 < steps.length ? index + 1 : 0)}
          onBack={index > 0 ? () => setWanted(index - 1) : undefined}
        />
      ) : (
        <p className="text-ds-sm text-muted">Escreva uma mensagem, uma regra ou uma pergunta para ver aqui.</p>
      )}
    </div>
  )
}
