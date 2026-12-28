import type { CreditsEntry, CreditsView, TopUp } from '../api/creditos'

/** Dados de exemplo dos testes de tela dos pontos. */
export const creditsView = (over: Partial<CreditsView> = {}): CreditsView => ({
  enabled: true,
  providers: { stripe: true, crypto: false },
  can_top_up: true,
  blocked: '',
  balance_cents: 2550,
  min_cents: 500,
  max_cents: 100000,
  presets: [1000, 2500, 5000, 10000],
  entries: [],
  pending: [],
  ...over
})

export const creditsEntry = (over: Partial<CreditsEntry> = {}): CreditsEntry => ({
  id: 100,
  kind: 'gasto',
  amount_cents: -100,
  method: '',
  description: 'Gasto',
  created_at: '2026-12-06T10:00:00',
  ...over
})

export const pixTopUp = (over: Partial<TopUp> = {}): TopUp => ({
  id: 'p1',
  provider: 'stripe_pix',
  amount_cents: 2500,
  status: 'pending',
  reason: '',
  method: 'pix',
  url: 'https://payments.stripe.com/qr/instructions/x',
  expires_at: new Date(Date.now() + 30 * 60_000).toISOString(),
  created_at: new Date().toISOString(),
  pix: { code: '000201pix', qr: 'data:image/png;base64,iVBORw0KGgo=' },
  ...over
})
