package music

// Badge DJ: conta a música que tocou de verdade, não a que entrou na fila
// (uma playlist de 5000 dava o tier máximo). Ela precisa tocar playedAfter
// sem ser pulada e, nesse momento, alguém além de quem pediu precisa estar
// ouvindo na call (sem estar surdo), como nos outros badges de call. Quem ouviu
// vai junto: o badge só conta se entre eles há outra conta real.

import "time"

const playedAfter = 30 * time.Second

// armPlayedLocked: a faixa começou a tocar agora. Retomada depois de
// reiniciar (ResumeAt) conta só o que falta: passada do tempo, já contou.
func (p *Player) armPlayedLocked(it *Item) {
	after := p.deps.PlayedAfter
	if after <= 0 {
		after = playedAfter
	}
	if after -= it.ResumeAt; after <= 0 {
		return
	}
	time.AfterFunc(after, func() { p.creditPlayed(it) })
}

// creditPlayed: passou o tempo; conta se a faixa continua tocando e não foi
// pulada (o skip já emitido também não conta, mesmo no fade).
func (p *Player) creditPlayed(it *Item) {
	p.mu.Lock()
	playing := !p.closed && p.now == it && p.skipped != it.ID
	p.mu.Unlock()
	if playing {
		p.deps.Notify.Played(p.CallID, it.RequestedBy.ID)
	}
}

// Played: a música de userID tocou o bastante na call; conta no DJ se mais
// alguém está ouvindo.
func (n *notifier) Played(callID, userID string) {
	if n.deps.Listeners == nil {
		return
	}
	others := otherListeners(n.deps.Listeners(callID), userID)
	if len(others) == 0 {
		return
	}
	(*Manager)(n).reportPlayed(userID, others)
}

// otherListeners: os ouvintes, fora quem pediu a música.
func otherListeners(listeners []string, userID string) []string {
	var out []string
	for _, id := range listeners {
		if id != userID {
			out = append(out, id)
		}
	}
	return out
}

// OnPlayed registra quem quer saber das músicas que tocaram (badge DJ), com
// quem estava ouvindo além de quem pediu (nunca vazio).
func (m *Manager) OnPlayed(fn func(userID string, listeners []string)) {
	m.mu.Lock()
	m.onPlayed = fn
	m.mu.Unlock()
}

func (m *Manager) reportPlayed(userID string, listeners []string) {
	m.mu.Lock()
	fn := m.onPlayed
	m.mu.Unlock()
	if fn != nil {
		fn(userID, listeners)
	}
}
