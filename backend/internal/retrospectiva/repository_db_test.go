package retrospectiva

import (
	"errors"
	"reflect"
	"testing"
	"time"
)

const natalDepois = "2026-12-28T12:00:00-03:00"

// Uma pessoa com o ano cheio, conferida número por número.
func TestDBNumerosDeQuemUsouMuito(t *testing.T) {
	w := newWorld(t)
	ana, bia, caio := w.user("2026-10-24T20:00:00-03:00"), w.user("2026-10-24T20:00:00-03:00"), w.user("2026-10-24T20:00:00-03:00")
	srv := w.server(bia, "Casa da Bia", ana, caio)
	geral, extra, voz := w.channel(srv, bia, "geral", "text"), w.channel(srv, bia, "extra", "text"), w.channel(srv, bia, "voz", "voice")
	dm := w.dm(ana, bia)

	// 5 no geral num dia, 2 no extra e 3 na DM noutro: 10 no total; nada de
	// 2025, de mensagem do sistema, nem de depois de "agora".
	minhas := w.say(ana, geral, "2026-11-02T22:10:00-03:00", 5)
	w.say(ana, extra, "2026-11-03T22:20:00-03:00", 2)
	w.say(ana, dm, "2026-11-03T22:30:00-03:00", 3)
	w.say(ana, geral, "2025-12-31T23:59:50-03:00", 1)
	w.say(ana, geral, "2026-12-28T13:00:00-03:00", 4)
	sistema := w.say(ana, geral, "2026-11-04T10:00:00-03:00", 1)
	w.exec(`UPDATE messages SET system_kind = 'x' WHERE id = $1`, sistema[0])

	// Call de canal: ana 2 h, bia 1 h junto, caio 1h30 junto. Call de DM com a
	// bia: 3 h (conta no tempo, não na companhia). Sem saída gravada, vale o fim.
	c := w.call(voz, ana, "2026-11-05T20:00:00-03:00", "2026-11-05T22:00:00-03:00")
	w.join(c, ana, "2026-11-05T20:00:00-03:00", nil)
	w.join(c, bia, "2026-11-05T19:00:00-03:00", "2026-11-05T21:00:00-03:00")
	w.join(c, caio, "2026-11-05T20:30:00-03:00", nil)
	d := w.call(dm, ana, "2026-11-06T01:00:00-03:00", "2026-11-06T04:00:00-03:00")
	w.join(d, ana, "2026-11-06T01:00:00-03:00", "2026-11-06T04:00:00-03:00")
	w.join(d, bia, "2026-11-06T01:00:00-03:00", "2026-11-06T04:00:00-03:00")
	w.stats(ana, 3600, 60, 7200, 12)

	// 3 reações dadas (2 iguais), 2 recebidas (a própria não conta).
	delas := w.say(bia, geral, "2026-11-02T22:00:00-03:00", 3)
	w.react(ana, delas[0], "🔥", "2026-11-02T22:01:00-03:00")
	w.react(ana, delas[1], "🔥", "2026-11-02T22:01:00-03:00")
	w.react(ana, minhas[0], "👍", "2026-11-02T22:11:00-03:00")
	w.react(bia, minhas[0], "👍", "2026-11-02T22:12:00-03:00")
	w.react(caio, minhas[1], "👍", "2026-11-02T22:12:00-03:00")
	w.exec(`INSERT INTO friendships (requester_id, addressee_id, status, updated_at) VALUES ($1, $2, 'accepted', $3)`, bia, ana, at("2026-11-02T10:00:00-03:00"))
	w.exec(`INSERT INTO friendships (requester_id, addressee_id, status) VALUES ($1, $2, 'pending')`, ana, caio)

	got := w.story(ana, natalDepois)

	if want := (Days{Since: "2026-10-24", Until: "2026-12-28", Total: 66, Newcomer: true,
		Active: []string{"2026-11-02", "2026-11-03", "2026-11-05", "2026-11-06"}}); !reflect.DeepEqual(got.Days, want) {
		t.Errorf("dias = %+v, quer %+v", got.Days, want)
	}
	if want := (&Messages{Total: 10, BusiestDay: &DayCount{"2026-11-03", 5}, Place: &Place{"geral", "Casa da Bia", 5}}); !reflect.DeepEqual(got.Messages, want) {
		t.Errorf("mensagens = %+v %+v %+v", got.Messages, got.Messages.BusiestDay, got.Messages.Place)
	}
	// 5 h somadas passam do contador (1 h).
	if v := got.Voice; v == nil || v.Seconds != 5*3600 || v.LongestSeconds != 3*3600 || v.People != 2 {
		t.Errorf("call = %+v", v)
	} else if v.Companion == nil || v.Companion.Name != w.name(caio) || v.Companion.Seconds != 90*60 {
		t.Errorf("companhia = %+v, quer caio com 1h30", v.Companion)
	}
	if want := (&Lives{Seconds: 7200}); !reflect.DeepEqual(got.Lives, want) {
		t.Errorf("lives = %+v", got.Lives)
	}
	if want := (&Reactions{Given: 3, Received: 2, Favorite: &Favorite{"🔥", 2}}); !reflect.DeepEqual(got.Reactions, want) {
		t.Errorf("reações = %+v", got.Reactions)
	}
	if got.Friends != 1 || got.Gifts != 12 {
		t.Errorf("amigos = %d, presentes = %d; quer 1 e 12", got.Friends, got.Gifts)
	}
	// 22h em dois dias; 20h, 21h, 1h, 2h e 3h em um: 7 horas, pouco para falar em hábito.
	if got.Hours != nil {
		t.Errorf("horário com 7 horas = %+v, quer nil", got.Hours)
	}
}

func TestDBQuemEntrouOntemEQuemEntraDepois(t *testing.T) {
	w := newWorld(t)
	novo := w.user("2026-12-27T23:30:00-03:00")
	got := w.story(novo, natalDepois)
	if got.Days.Total != 2 || len(got.Days.Active) != 0 || got.Messages != nil || got.Voice != nil || got.Title.Key != "novato" || got.Level != 1 {
		t.Errorf("entrou ontem = %+v", got)
	}
	if s := w.story(w.user("2027-01-02T10:00:00-03:00"), "2027-01-05T10:00:00-03:00"); s != nil {
		t.Errorf("conta de 2027 tem retrospectiva de 2026: %+v", s)
	}
}

// O nome do canal some quando a pessoa não pode mais vê-lo; o número fica.
func TestDBNaoCitaOQueNaoEDaPessoa(t *testing.T) {
	for name, hide := range map[string]string{
		"saiu do servidor": `DELETE FROM server_members WHERE server_id = $1 AND user_id = $2`,
		"servidor privado": `INSERT INTO server_profiles (server_id, private) SELECT $1::uuid, true WHERE $2::uuid IS NOT NULL`,
		"canal fechado":    `UPDATE roles SET permissions = 0 WHERE server_id = $1 AND $2::uuid IS NOT NULL`,
		"canal 18+":        `UPDATE channels SET age_restricted = true WHERE server_id = $1 AND $2::uuid IS NOT NULL`,
	} {
		t.Run(name, func(t *testing.T) {
			w := newWorld(t)
			ana, bia := w.user("2026-11-01T10:00:00-03:00"), w.user("2026-11-01T10:00:00-03:00")
			srv := w.server(bia, "Casa", ana)
			w.say(ana, w.channel(srv, bia, "geral", "text"), "2026-11-02T10:00:00-03:00", 2)
			if got := w.story(ana, natalDepois); got.Messages.Place == nil {
				t.Fatal("antes, o canal devia aparecer")
			}
			w.exec(hide, srv, ana)
			if got := w.story(ana, natalDepois); got.Messages.Total != 2 || got.Messages.Place != nil {
				t.Errorf("mensagens = %+v, canal = %+v", got.Messages, got.Messages.Place)
			}
		})
	}
}

func TestDBCompanhiaRespeitaBloqueioERanks(t *testing.T) {
	for name, hide := range map[string]string{
		"bloqueou":             `INSERT INTO user_blocks (blocker_id, blocked_id) VALUES ($1, $2)`,
		"foi bloqueada":        `INSERT INTO user_blocks (blocker_id, blocked_id) VALUES ($2, $1)`,
		"se ocultou dos ranks": `UPDATE users SET show_in_rankings = false WHERE id = $2 AND $1::uuid IS NOT NULL`,
		"conta suspensa":       `UPDATE users SET suspended_at = now() WHERE id = $2 AND $1::uuid IS NOT NULL`,
		"é bot":                `UPDATE users SET is_bot = true WHERE id = $2 AND $1::uuid IS NOT NULL`,
	} {
		t.Run(name, func(t *testing.T) {
			w := newWorld(t)
			ana, bia := w.user("2026-11-01T10:00:00-03:00"), w.user("2026-11-01T10:00:00-03:00")
			srv := w.server(bia, "Casa", ana)
			c := w.call(w.channel(srv, bia, "voz", "voice"), ana, "2026-11-05T20:00:00-03:00", "2026-11-05T22:00:00-03:00")
			w.join(c, ana, "2026-11-05T20:00:00-03:00", nil)
			w.join(c, bia, "2026-11-05T20:00:00-03:00", nil)
			if got := w.story(ana, natalDepois); got.Voice.Companion == nil {
				t.Fatal("antes, a companhia devia aparecer")
			}
			w.exec(hide, ana, bia)
			if got := w.story(ana, natalDepois); got.Voice.Companion != nil {
				t.Errorf("companhia = %+v, quer nenhuma", got.Voice.Companion)
			}
		})
	}
}

// Na virada os contadores param: o que veio em janeiro não entra, e guardar de
// novo não muda o que já está lá.
func TestDBContadoresParamNaVirada(t *testing.T) {
	w := newWorld(t)
	ana, bia := w.user("2026-11-01T10:00:00-03:00"), w.user("2026-11-01T10:00:00-03:00")
	w.stats(ana, 7200, 3600, 7200, 5)
	repo := NewRepository(w.db)
	freezer := NewFreezer(repo)
	freezer.now = func() time.Time { return at("2027-01-01T00:00:00-03:00") }
	if wait := freezer.step(w.ctx); wait != 0 {
		t.Fatalf("na virada devia guardar e acabar; espera %v", wait)
	}
	w.stats(ana, 90000, 90000, 90000, 500)
	w.stats(bia, 90000, 90000, 90000, 500)
	if err := repo.Freeze(w.ctx); err != nil {
		t.Fatal(err)
	}

	got := w.story(ana, "2027-01-10T10:00:00-03:00")
	if got.Voice.Seconds != 7200 || got.Voice.LongestSeconds != 3600 || got.Lives.Seconds != 7200 || got.Gifts != 5 {
		t.Errorf("contadores = %+v %+v %d", got.Voice, got.Lives, got.Gifts)
	}
	if got.Days.Until != "2026-12-31" || got.Days.Total != 61 {
		t.Errorf("dias = %+v", got.Days)
	}
	if got := w.story(bia, "2027-01-10T10:00:00-03:00"); got.Voice != nil || got.Lives != nil {
		t.Errorf("quem só usou em janeiro = %+v %+v", got.Voice, got.Lives)
	}
}

func TestDBBotNaoTemRetrospectiva(t *testing.T) {
	w := newWorld(t)
	bot := w.user("2026-11-01T10:00:00-03:00")
	w.exec(`UPDATE users SET is_bot = true WHERE id = $1`, bot)
	if _, err := w.service(natalDepois).Report(w.ctx, bot); !errors.Is(err, ErrNotEligible) {
		t.Errorf("erro = %v, quer ErrNotEligible", err)
	}
}
