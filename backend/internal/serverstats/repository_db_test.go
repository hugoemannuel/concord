package serverstats

import (
	"context"
	"encoding/json"
	"errors"
	"os"
	"reflect"
	"strings"
	"testing"
	"time"

	"gin-quickstart/backend/internal/accountdeletion"
	"gin-quickstart/backend/internal/platform/database"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Num Postgres de verdade (TEST_DATABASE_URL, banco descartável). O fechamento
// olha todos os servidores do banco; as checagens, só os daqui.

type world struct {
	t    *testing.T
	db   *pgxpool.Pool
	ctx  context.Context
	repo *Repository
}

func newWorld(t *testing.T) *world {
	t.Helper()
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL não definido")
	}
	db, err := database.Connect(url)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(db.Close)
	if err := database.Migrate(db, "../../migrations"); err != nil {
		t.Fatal(err)
	}
	w := &world{t: t, db: db, ctx: context.Background(), repo: NewRepository(db)}
	st, err := w.repo.State(w.ctx)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { w.setState(st) })
	return w
}

func (w *world) exec(sql string, args ...any) {
	w.t.Helper()
	if _, err := w.db.Exec(w.ctx, sql, args...); err != nil {
		w.t.Fatalf("%s: %v", sql, err)
	}
}

func (w *world) setState(st state) {
	w.t.Helper()
	w.exec(`UPDATE server_stats_state SET since = $1, closed_through = $2, filled_from = $3`, st.Since, st.ClosedThrough, st.FilledFrom)
}

// user cria uma conta; kind: "", "bot" ou "visitante".
func (w *world) user(kind string) string {
	w.t.Helper()
	id := uuid.NewString()
	name := "es" + strings.ReplaceAll(id, "-", "")[:12]
	w.exec(`INSERT INTO users (id, username, display_name, email, password_hash, is_bot, is_guest)
		VALUES ($1, $2::text, $2::text, $2::text || '@ex.com', 'x', $3, $4)`, id, name, kind == "bot", kind == "visitante")
	w.t.Cleanup(func() { w.db.Exec(w.ctx, `DELETE FROM users WHERE id = $1`, id) })
	return id
}

func (w *world) users(n int) []string {
	ids := make([]string, n)
	for i := range ids {
		ids[i] = w.user("")
	}
	return ids
}

func (w *world) server(owner, createdAt string) string {
	w.t.Helper()
	id := uuid.NewString()
	w.exec(`INSERT INTO servers (id, name, owner_id, created_at) VALUES ($1, 's', $2, $3)`, id, owner, at(createdAt))
	w.t.Cleanup(func() { w.db.Exec(w.ctx, `DELETE FROM servers WHERE id = $1`, id) })
	w.join(id, owner, createdAt)
	return id
}

func (w *world) join(serverID, userID, joinedAt string) {
	w.t.Helper()
	w.exec(`INSERT INTO server_members (server_id, user_id, joined_at) VALUES ($1, $2, $3)`, serverID, userID, at(joinedAt))
}

func (w *world) channel(serverID, owner, name, kind string) string {
	w.t.Helper()
	id := uuid.NewString()
	w.exec(`INSERT INTO channels (id, server_id, name, created_by, type) VALUES ($1, $2, $3, $4, $5)`, id, serverID, name, owner, kind)
	return id
}

func (w *world) message(channelID, userID, sentAt string) string {
	w.t.Helper()
	id := uuid.NewString()
	w.exec(`INSERT INTO messages (id, author_id, channel_id, content, created_at) VALUES ($1, $2, $3, 'oi', $4)`, id, userID, channelID, at(sentAt))
	w.t.Cleanup(func() { w.db.Exec(w.ctx, `DELETE FROM messages WHERE id = $1`, id) })
	return id
}

// closing repete se o teste de outro pacote apagou um canal ou servidor dele no
// meio do fechamento (o processo de verdade faz o mesmo no minuto seguinte).
func (w *world) closing(fn func() error) {
	w.t.Helper()
	var err error
	for range 5 {
		var pgErr *pgconn.PgError
		if err = fn(); !errors.As(err, &pgErr) || pgErr.Code != "23503" {
			break
		}
	}
	if err != nil {
		w.t.Fatal(err)
	}
}

// closeDay e fillDay deixam o estado logo antes do dia pedido.
func (w *world) closeDay(day string, live bool) {
	w.t.Helper()
	w.exec(`UPDATE server_stats_state SET closed_through = $1`, addDays(date(day), -1))
	w.closing(func() error { return w.repo.CloseDay(w.ctx, date(day), live) })
}

func (w *world) fillDay(day string) {
	w.t.Helper()
	w.exec(`UPDATE server_stats_state SET filled_from = $1`, addDays(date(day), 1))
	w.closing(func() error { return w.repo.FillDay(w.ctx, date(day)) })
}

// day lê a linha do dia (nil se não há).
func (w *world) day(serverID, day string) *dayRow {
	w.t.Helper()
	rows, err := NewReportRepository(w.db).days(w.ctx, serverID, window{Current: span{To: date(day)}, Previous: span{From: date(day)}})
	if err != nil {
		w.t.Fatal(err)
	}
	if len(rows) == 0 {
		return nil
	}
	return &rows[0]
}

func (w *world) count(sql string, args ...any) (n int) {
	w.t.Helper()
	if err := w.db.QueryRow(w.ctx, sql, args...).Scan(&n); err != nil {
		w.t.Fatal(err)
	}
	return n
}

func TestFechaODiaSoComGenteDeVerdade(t *testing.T) {
	w := newWorld(t)
	dona, ana := w.user(""), w.user("")
	s := w.server(dona, "2026-03-01T12:00:00-03:00")
	geral := w.channel(s, dona, "geral", "text")
	w.join(s, ana, "2026-03-10T09:00:00-03:00")
	w.join(s, w.user("bot"), "2026-03-10T09:00:00-03:00")

	w.message(geral, dona, "2026-03-10T00:00:00-03:00")
	w.message(geral, ana, "2026-03-10T23:59:59-03:00")
	w.message(geral, ana, "2026-03-10T23:10:00-03:00")
	w.message(geral, w.user("bot"), "2026-03-10T12:00:00-03:00")
	w.message(geral, accountdeletion.DeletedUserID, "2026-03-10T13:00:00-03:00")
	aviso := w.message(geral, ana, "2026-03-10T14:00:00-03:00")
	w.exec(`UPDATE messages SET system_kind = 'x' WHERE id = $1`, aviso)
	// Fora do dia de Brasília, mesmo caindo nele em UTC.
	w.message(geral, dona, "2026-03-09T23:59:59-03:00")
	w.message(geral, dona, "2026-03-11T00:00:00-03:00")

	w.closeDay("2026-03-10", true)

	want := dayRow{Day: date("2026-03-10"), Members: ptr(2), Joins: 1, Messages: 4, Active: 2}
	if got := w.day(s, "2026-03-10"); got == nil || !reflect.DeepEqual(*got, want) {
		t.Errorf("dia = %+v, quer %+v", got, want)
	}
	if got := w.count(`SELECT people FROM server_stats_hours WHERE server_id = $1 AND hour = 23`, s); got != 1 {
		t.Errorf("pessoas às 23h = %d, quer 1", got)
	}
}

func TestMensagemEContaApagadasDepoisDeFecharNaoMudamOsTotais(t *testing.T) {
	w := newWorld(t)
	dona, ana := w.user(""), w.user("")
	s := w.server(dona, "2026-03-01T12:00:00-03:00")
	geral, extra := w.channel(s, dona, "geral", "text"), w.channel(s, dona, "extra", "text")
	antes := w.message(geral, ana, "2026-03-10T10:00:00-03:00")
	w.exec(`DELETE FROM messages WHERE id = $1`, antes)
	depois := w.message(geral, ana, "2026-03-10T11:00:00-03:00")
	w.message(extra, dona, "2026-03-10T12:00:00-03:00")
	w.closeDay("2026-03-10", true)

	w.exec(`DELETE FROM messages WHERE id = $1`, depois)
	w.exec(`DELETE FROM channels WHERE id = $1`, extra)
	if _, err := accountdeletion.NewRepository(w.db).Erase(w.ctx, ana); err != nil {
		t.Fatal(err)
	}

	if got := w.day(s, "2026-03-10"); got.Messages != 2 || got.Active != 2 {
		t.Errorf("dia = %+v, quer 2 mensagens e 2 pessoas", got)
	}
	if n := w.count(`SELECT COUNT(*) FROM server_stats_people WHERE server_id = $1`, s); n != 0 {
		t.Errorf("sobraram %d linhas de quem saiu ou do canal apagado", n)
	}
	w.exec(`DELETE FROM servers WHERE id = $1`, s)
	if n := w.count(`SELECT COUNT(*) FROM server_stats_days WHERE server_id = $1`, s); n != 0 {
		t.Errorf("servidor apagado deixou %d dias", n)
	}
}

func TestVozSomaPorCanalESobreviveAoFechamento(t *testing.T) {
	w := newWorld(t)
	dona, ana := w.user(""), w.user("")
	s := w.server(dona, "2026-03-01T12:00:00-03:00")
	sala := w.channel(s, dona, "sala", "voice")
	slot := func(channelID, userID string, hour, seconds int) voiceTime {
		return voiceTime{voiceSlot{channelID, userID, date("2026-03-10"), hour}, seconds}
	}
	for range 2 {
		if err := w.repo.AddVoice(w.ctx, []voiceTime{
			slot(sala, dona, 20, 60), slot(sala, ana, 20, 30), slot(sala, ana, 21, 30),
			slot(sala, w.user("bot"), 20, 60), slot(sala, w.user("visitante"), 20, 60),
			slot(uuid.NewString(), ana, 20, 60), slot(sala, uuid.NewString(), 20, 60),
		}); err != nil {
			t.Fatal(err)
		}
	}
	w.closeDay("2026-03-10", true)
	got := w.day(s, "2026-03-10")
	if got.VoiceSeconds != 240 || got.Active != 2 || got.Messages != 0 {
		t.Errorf("dia = %+v, quer 240 s e 2 pessoas", got)
	}
	if n := w.count(`SELECT voice_seconds FROM server_stats_channels WHERE channel_id = $1`, sala); n != 240 {
		t.Errorf("canal = %d s, quer 240", n)
	}
	if n := w.count(`SELECT people FROM server_stats_hours WHERE server_id = $1 AND hour = 20`, s); n != 2 {
		t.Errorf("pessoas às 20h = %d, quer 2", n)
	}
}

func TestGatilhoContaEntradasESaidasSemDizerDeQuem(t *testing.T) {
	w := newWorld(t)
	dona, ana, bia, caio := w.user(""), w.user(""), w.user(""), w.user("")
	now := time.Now().Format(time.RFC3339)
	s := w.server(dona, now) // criar o servidor não é entrada
	for _, u := range []string{ana, bia, caio, w.user("bot")} {
		w.join(s, u, now)
	}
	w.exec(`DELETE FROM server_members WHERE server_id = $1 AND user_id = $2`, s, ana)
	w.exec(`DELETE FROM users WHERE id = $1`, bia) // conta excluída também é saída

	today := dayOf(time.Now()).Format(time.DateOnly)
	w.closeDay(today, true)
	// Outro processo fechando o mesmo dia não pode zerar o que já foi somado.
	w.closing(func() error { return w.repo.CloseDay(w.ctx, date(today), true) })
	want := dayRow{Day: date(today), Members: ptr(2), Joins: 3, Leaves: 2}
	if got := w.day(s, today); got == nil || !reflect.DeepEqual(*got, want) {
		t.Errorf("dia = %+v, quer %+v", got, want)
	}
	if n := w.count(`SELECT COUNT(*) FROM server_stats_moves WHERE server_id = $1`, s); n != 0 {
		t.Errorf("sobraram %d entradas e saídas depois de fechar", n)
	}
	w.exec(`DELETE FROM servers WHERE id = $1`, s) // a cascata em server_members não pode falhar
}

func TestQuemVoltouDepoisDeUmaSemana(t *testing.T) {
	w := newWorld(t)
	w.setState(state{Since: date("2026-03-01"), ClosedThrough: date("2026-03-22"), FilledFrom: date("2026-03-01")})
	dona := w.user("")
	s := w.server(dona, "2026-02-01T12:00:00-03:00")
	geral := w.channel(s, dona, "geral", "text")
	people := w.users(4)
	for _, u := range people {
		w.join(s, u, "2026-03-10T09:00:00-03:00")
	}
	w.message(geral, people[0], "2026-03-17T10:00:00-03:00") // 7º dia: voltou
	w.message(geral, people[1], "2026-03-23T10:00:00-03:00") // 13º dia: voltou
	w.message(geral, people[2], "2026-03-16T10:00:00-03:00") // 6º dia: não conta
	w.message(geral, people[3], "2026-03-18T10:00:00-03:00") // voltou, mas saiu
	w.message(geral, dona, "2026-03-18T10:00:00-03:00")
	for _, d := range []string{"2026-03-10", "2026-03-16", "2026-03-17", "2026-03-18"} {
		w.closeDay(d, false)
	}
	w.exec(`DELETE FROM server_members WHERE server_id = $1 AND user_id = $2`, s, people[3])
	w.closeDay("2026-03-23", false)

	n := w.count(`SELECT returned FROM server_stats_days WHERE server_id = $1 AND day = '2026-03-10'`, s)
	if n != 2 {
		t.Errorf("voltaram = %d, quer 2", n)
	}
	// O piso é de pessoas: 9 entradas de 3 pessoas que ficaram não aparecem.
	repo := NewReportRepository(w.db)
	joined := span{date("2026-03-02"), date("2026-03-10")}
	w.exec(`UPDATE server_stats_days SET joins = 9 WHERE server_id = $1 AND day = '2026-03-10'`, s)
	if got, err := repo.newcomers(w.ctx, s, joined); err != nil || got != nil {
		t.Errorf("com 3 pessoas = %+v (%v), quer nada", got, err)
	}
	w.exec(`UPDATE server_stats_days SET stayed = 5 WHERE server_id = $1 AND day = '2026-03-10'`, s)
	want := &Newcomers{From: "2026-03-02", To: "2026-03-10", Joined: 9, ReturnedPct: 20}
	if got, err := repo.newcomers(w.ctx, s, joined); err != nil || !reflect.DeepEqual(got, want) {
		t.Errorf("com 5 pessoas = %+v (%v), quer %+v", got, err, want)
	}
}

func TestPassadoPreenchidoGuardaSoOTotalDoQueEVelho(t *testing.T) {
	w := newWorld(t)
	w.setState(state{Since: date("2026-06-01"), ClosedThrough: date("2026-05-31"), FilledFrom: date("2026-06-01")})
	dona, ana := w.user(""), w.user("")
	s := w.server(dona, "2026-02-10T12:00:00-03:00")
	geral := w.channel(s, dona, "geral", "text")
	w.join(s, ana, "2026-05-30T10:00:00-03:00")
	w.message(geral, dona, "2026-05-30T10:00:00-03:00")
	w.message(geral, dona, "2026-02-20T10:00:00-03:00")
	for _, d := range []string{"2026-05-30", "2026-05-29", "2026-02-20", "2026-02-09"} {
		w.fillDay(d)
	}
	want := dayRow{Day: date("2026-05-30"), Joins: 1, Messages: 1, Active: 1}
	if got := w.day(s, "2026-05-30"); got == nil || !reflect.DeepEqual(*got, want) {
		t.Errorf("dia = %+v, quer %+v (sem contar membros no passado)", got, want)
	}
	if got := w.day(s, "2026-05-29"); got != nil {
		t.Errorf("dia sem nada = %+v, quer nenhuma linha", got)
	}
	if got := w.day(s, "2026-02-20"); got == nil || got.Active != 1 {
		t.Errorf("dia velho = %+v, quer 1 pessoa", got)
	}
	if n := w.count(`SELECT COUNT(*) FROM server_stats_people WHERE server_id = $1`, s); n != 1 {
		t.Errorf("linhas de quem participou = %d, quer só a de maio", n)
	}
	if st, _ := w.repo.State(w.ctx); !st.FilledFrom.Equal(date("2026-02-09")) || !st.ClosedThrough.Equal(date("2026-05-31")) {
		t.Errorf("estado = %+v", st)
	}
}

func TestLimpezaApagaQuemParticipouAntesDosTotais(t *testing.T) {
	w := newWorld(t)
	dona := w.user("")
	s := w.server(dona, "2025-01-01T12:00:00-03:00")
	geral := w.channel(s, dona, "geral", "text")
	last := date("2026-03-31")
	days := []time.Time{addDays(last, -89), addDays(last, -90), addDays(last, -179), addDays(last, -180)}
	for _, d := range days {
		w.exec(`INSERT INTO server_stats_days (server_id, day) VALUES ($1, $2)`, s, d)
		w.exec(`INSERT INTO server_stats_people (server_id, day, channel_id, user_id, hours) VALUES ($1, $2, $3, $4, 1)`, s, d, geral, dona)
	}
	if err := w.repo.Prune(w.ctx, last); err != nil {
		t.Fatal(err)
	}
	if n := w.count(`SELECT COUNT(*) FROM server_stats_people WHERE server_id = $1`, s); n != 1 {
		t.Errorf("quem participou = %d dias, quer 1", n)
	}
	if n := w.count(`SELECT COUNT(*) FROM server_stats_days WHERE server_id = $1`, s); n != 3 {
		t.Errorf("totais = %d dias, quer 3", n)
	}
}

func TestCanalEHorarioSoComCincoPessoasNoPeriodo(t *testing.T) {
	w := newWorld(t)
	w.setState(state{Since: date("2026-03-01"), ClosedThrough: date("2026-03-31"), FilledFrom: date("2026-03-01")})
	people := w.users(5)
	s := w.server(people[0], "2026-01-01T12:00:00-03:00")
	geral, quatro := w.channel(s, people[0], "geral", "text"), w.channel(s, people[0], "quatro", "text")
	oculto := w.channel(s, people[0], "oculto", "text")
	for i, u := range people {
		// Uma pessoa por dia: nunca há 5 no mesmo dia, mas há no período.
		sent := date("2026-03-26").AddDate(0, 0, i).Format(time.DateOnly) + "T21:30:00-03:00"
		w.message(geral, u, sent)
		w.message(oculto, u, sent)
		if i < 4 {
			w.message(quatro, u, strings.Replace(sent, "T21", "T08", 1))
		}
	}
	for i := range 6 {
		w.closeDay(date("2026-03-26").AddDate(0, 0, i).Format(time.DateOnly), true)
	}
	repo := NewReportRepository(w.db)
	win, err := repo.Window(w.ctx, s, 7)
	if err != nil {
		t.Fatal(err)
	}
	got, err := repo.Load(w.ctx, s, win, []string{geral, quatro})
	if err != nil {
		t.Fatal(err)
	}
	if want := []ChannelUse{{ID: geral, Name: "geral", Type: "text", People: 5, Messages: 5}}; !reflect.DeepEqual(got.Channels, want) {
		t.Errorf("canais = %+v, quer só o geral", got.Channels)
	}
	if want := []hourUse{{21, 5}}; !reflect.DeepEqual(got.Hours, want) {
		t.Errorf("horários = %+v, quer %+v", got.Hours, want)
	}
	if got.Members != 1 || len(got.Days) != 6 {
		t.Errorf("membros = %d, dias = %d", got.Members, len(got.Days))
	}
	// O que sai na API não tem ninguém.
	body, err := json.Marshal(buildReport(win, got))
	if err != nil {
		t.Fatal(err)
	}
	for _, u := range people {
		if strings.Contains(string(body), u) {
			t.Errorf("a resposta traz a conta %s: %s", u, body)
		}
	}
	if _, err := repo.Window(w.ctx, uuid.NewString(), 7); !errors.Is(err, ErrServerNotFound) {
		t.Errorf("servidor que não existe: %v", err)
	}
}
