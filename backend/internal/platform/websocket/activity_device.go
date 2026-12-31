package websocket

import (
	"time"

	"gin-quickstart/backend/internal/user"
)

// A mesma conta pode publicar atividade do computador e do celular ao mesmo
// tempo (ADR 0164). Cada aparelho tem o seu lugar, então um não apaga o do
// outro, e aqui se decide qual dos dois as pessoas veem.

// activityDevice é o tipo de aparelho de uma conexão.
type activityDevice int

const (
	onComputer activityDevice = iota // desktop e web
	onPhone                          // app do celular (?client=mobile)
	activityDevices
)

// deviceActivity é o que as pessoas fazem num tipo de aparelho.
type deviceActivity struct {
	games     activitySlot[Activity]
	listening activitySlot[Listening]
}

// richPresence é o que cada usuário está fazendo agora, por aparelho e por
// tipo. Protegido por Hub.mu.
type richPresence [activityDevices]*deviceActivity

func newRichPresence() richPresence {
	var r richPresence
	for d := range r {
		r[d] = &deviceActivity{games: newActivitySlot(sameGame), listening: newActivitySlot(sameListening)}
	}
	return r
}

// of devolve uma cópia do que as pessoas veem de userID. O computador ganha do
// celular, menos quando lá só há um aplicativo aberto e no celular há um jogo.
func (r *richPresence) of(userID string) ActivityEntry {
	pc, phone := r[onComputer], r[onPhone]
	return ActivityEntry{
		Activity:  pickPrimary(pc.games.get(userID), phone.games.get(userID)),
		Listening: firstOf(pc.listening.get(userID), phone.listening.get(userID)),
	}
}

func pickPrimary(pc, phone *Activity) *Activity {
	if pc != nil && phone != nil && pc.Kind == ActivityKindApp && phone.Kind == ActivityKindGame {
		return phone
	}
	return firstOf(pc, phone)
}

func firstOf[T any](first, second *T) *T {
	if first != nil {
		return first
	}
	return second
}

// drop esquece tudo de quem saiu; devolve se havia alguma atividade.
func (r *richPresence) drop(userID string) bool {
	had := false
	for _, d := range r {
		had = d.drop(userID) || had
	}
	return had
}

func (d *deviceActivity) drop(userID string) bool {
	hadGame := d.games.drop(userID)
	hadListening := d.listening.drop(userID)
	return hadGame || hadListening
}

// users lista quem tem jogo ou aplicativo em algum aparelho, sem repetir.
func (r *richPresence) users() map[string]struct{} {
	ids := make(map[string]struct{})
	for _, d := range r {
		for id := range d.games.byUser {
			ids[id] = struct{}{}
		}
	}
	return ids
}

// sameFor diz se a troca de prev para next não muda nada para quem vê.
func (e ActivityEntry) sameFor(next ActivityEntry) bool {
	return samePtr(e.Activity, next.Activity, sameGame) && samePtr(e.Listening, next.Listening, sameListening)
}

func samePtr[T any](a, b *T, same func(T, T) bool) bool {
	if a == nil || b == nil {
		return a == b
	}
	return same(*a, *b)
}

// updateRichLocked aplica change e devolve o que as pessoas passam a ver e se
// é preciso avisá-las (precisa de Hub.mu). Invisível não avisa ninguém: já
// parece sem nada.
func (h *Hub) updateRichLocked(userID string, change func(*richPresence)) (ActivityEntry, bool) {
	before := h.rich.of(userID)
	change(&h.rich)
	after := h.rich.of(userID)
	return after, !before.sameFor(after) && h.statuses[userID] != user.StatusInvisible
}

// changeActivity aplica change (só para quem está conectado) e avisa o público
// se mudou algo para ele.
func (h *Hub) changeActivity(userID string, change func(*richPresence, time.Time)) {
	h.mu.Lock()
	if h.presence[userID] <= 0 {
		h.mu.Unlock()
		return
	}
	entry, publish := h.updateRichLocked(userID, func(r *richPresence) { change(r, time.Now()) })
	h.mu.Unlock()

	if publish {
		h.publishActivity(userID, entry)
	}
}

// deviceGone: a conexão client caiu, mas a pessoa continua conectada. Se era a
// última daquele tipo de aparelho, o que ele mostrava some.
func (h *Hub) deviceGone(client *Client) {
	h.mu.Lock()
	if h.shuttingDown || h.presence[client.userID] <= 0 || h.devices[client.device][client.userID] > 0 {
		h.mu.Unlock()
		return
	}
	entry, publish := h.updateRichLocked(client.userID, func(r *richPresence) { r[client.device].drop(client.userID) })
	h.mu.Unlock()

	if publish {
		h.publishActivity(client.userID, entry)
	}
}

// deviceCount conta as conexões abertas de cada pessoa por tipo de aparelho.
type deviceCount [activityDevices]map[string]int

func newDeviceCount() deviceCount {
	var c deviceCount
	for d := range c {
		c[d] = make(map[string]int)
	}
	return c
}

func (c *deviceCount) add(client *Client) { c[client.device][client.userID]++ }

func (c *deviceCount) remove(client *Client) {
	open := c[client.device]
	open[client.userID]--
	if open[client.userID] <= 0 {
		delete(open, client.userID)
	}
}
