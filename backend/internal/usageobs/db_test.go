package usageobs

import (
	"context"
	"fmt"
	"net/url"
	"os"
	"reflect"
	"strings"
	"testing"
	"time"

	"gin-quickstart/backend/internal/accountdeletion"
	"gin-quickstart/backend/internal/platform/database"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

// world: as migrations de verdade num esquema descartável de TEST_DATABASE_URL.
// Os totais são do app inteiro, então dividir o banco com os outros pacotes de
// teste daria número diferente a cada vez.
type world struct {
	t   *testing.T
	db  *pgxpool.Pool
	ctx context.Context
}

func newWorld(t *testing.T) *world {
	t.Helper()
	raw := os.Getenv("TEST_DATABASE_URL")
	if raw == "" {
		t.Skip("TEST_DATABASE_URL não definido")
	}
	ctx := context.Background()
	admin, err := pgxpool.New(ctx, raw)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(admin.Close)
	schema := fmt.Sprintf("usageobs_test_%d", time.Now().UnixNano())
	if _, err := admin.Exec(ctx, "CREATE SCHEMA "+schema); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _, _ = admin.Exec(ctx, "DROP SCHEMA "+schema+" CASCADE") })
	u, err := url.Parse(raw)
	if err != nil {
		t.Fatal(err)
	}
	q := u.Query()
	q.Set("search_path", schema+",public")
	u.RawQuery = q.Encode()
	db, err := database.Connect(u.String())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(db.Close)
	if err := database.Migrate(db, "../../migrations"); err != nil {
		t.Fatal(err)
	}
	return &world{t: t, db: db, ctx: ctx}
}

func (w *world) exec(sql string, args ...any) {
	w.t.Helper()
	if _, err := w.db.Exec(w.ctx, sql, args...); err != nil {
		w.t.Fatalf("%s: %v", sql, err)
	}
}

// insert grava uma linha com id novo ($1) e o devolve.
func (w *world) insert(table, columns, values string, args ...any) string {
	w.t.Helper()
	id := uuid.NewString()
	w.exec(`INSERT INTO `+table+` (id, `+columns+`) VALUES ($1, `+values+`)`, append([]any{id}, args...)...)
	return id
}

// user cria uma conta; kind: "", "bot" ou "visitante".
func (w *world) user(kind, created string) string {
	w.t.Helper()
	name := "uso" + strings.ReplaceAll(uuid.NewString(), "-", "")[:12]
	return w.insert("users", "username, display_name, email, password_hash, is_bot, is_guest, created_at",
		`$2::text, $2::text, $2::text || '@ex.com', 'x', $3, $4, $5`, name, kind == "bot", kind == "visitante", at(created))
}

func (w *world) message(author, channel, when, extra string) string {
	w.t.Helper()
	columns, values, _ := strings.Cut(extra, "=")
	if extra != "" {
		columns, values = ", "+columns, ", "+values
	}
	return w.insert("messages", "author_id, channel_id, content, created_at"+columns, "$2, $3, 'oi', $4"+values, author, channel, at(when))
}

func (w *world) closeDay(day string) {
	w.t.Helper()
	if err := NewCloseRepository(w.db).CloseDay(w.ctx, date(day)); err != nil {
		w.t.Fatal(err)
	}
}

func (w *world) state(first, signals string) {
	w.t.Helper()
	w.exec(`UPDATE usage_state SET first_day = $1, signals_since = $2, closed_through = $1::date - 1`, date(first), date(signals))
}

// uses: "função vezes" de uma pessoa num dia.
func (w *world) uses(user, day string) map[string]int {
	w.t.Helper()
	rows, err := w.db.Query(w.ctx, `SELECT feature, times FROM usage_people WHERE user_id = $1 AND day = $2`, user, date(day))
	if err != nil {
		w.t.Fatal(err)
	}
	defer rows.Close()
	got := map[string]int{}
	for rows.Next() {
		var feature string
		var times int
		if err := rows.Scan(&feature, &times); err != nil {
			w.t.Fatal(err)
		}
		got[feature] = times
	}
	return got
}

func (w *world) load(days int) UsageReport {
	w.t.Helper()
	in, err := NewReportRepository(w.db).Load(w.ctx, days)
	if err != nil {
		w.t.Fatal(err)
	}
	return buildReport(in)
}

func (w *world) one(sql string, args ...any) int {
	w.t.Helper()
	var n int
	if err := w.db.QueryRow(w.ctx, sql, args...).Scan(&n); err != nil {
		w.t.Fatalf("%s: %v", sql, err)
	}
	return n
}

const old = "2026-01-10T12:00:00-03:00"

func TestDiaTiradoDoBanco(t *testing.T) {
	w := newWorld(t)
	ana, bia, bot, guest := w.user("", old), w.user("", old), w.user("bot", old), w.user("visitante", old)
	server := w.insert("servers", "name, owner_id, created_at", "'s', $2, $3", ana, at(old))
	channel := func(kind string, parent any) string {
		return w.insert("channels", "server_id, name, created_by, type, parent_id", "$2, $6, $3, $4, $5", server, ana, kind, parent, uuid.NewString()[:8])
	}
	text, forum := channel("text", nil), channel("forum", nil)
	topic, post := channel("topic", text), channel("topic", forum)
	const noon = "2026-12-10T12:00:00-03:00"

	w.message(ana, text, "2026-12-10T00:00:00-03:00", "") // o primeiro instante do dia
	first := w.message(ana, text, "2026-12-10T23:59:59-03:00", "")
	w.message(ana, text, "2026-12-11T00:00:00-03:00", "") // já é o dia seguinte
	w.message(ana, topic, noon, "reply_to_id='"+first+"'")
	w.message(ana, post, noon, "")
	w.message(ana, text, noon, `forwarded_from, gif_url='{}', 'https://x/g.gif'`)
	w.message(ana, text, noon, `tts=TRUE`)
	gif := w.message(ana, text, noon, `gif_url='https://x/g.gif'`)
	w.message(ana, text, noon, `system_kind='disappearing'`)
	poll := w.message(ana, text, noon, "")
	w.exec(`INSERT INTO polls (message_id, question, allow_multiselect, expires_at) VALUES ($1, 'q', TRUE, NOW())`, poll)
	for i := range 2 { // dois votos na mesma enquete são um uso
		w.exec(`INSERT INTO poll_answers (message_id, answer_id, text) VALUES ($1, $2, 'r')`, poll, i+1)
		w.exec(`INSERT INTO poll_votes (message_id, answer_id, user_id, voted_at) VALUES ($1, $2, $3, $4)`, poll, i+1, bia, at(noon))
	}
	audio := w.message(bia, text, noon, "")
	w.insert("message_attachments", "message_id, uploader_id, channel_id, kind, content_type, filename, size_bytes, position",
		"$2, $3, $4, 'audio', 'audio/ogg', 'x', 1, 0", audio, bia, text)
	for user, super := range map[string]bool{ana: true, bia: false} {
		w.exec(`INSERT INTO message_reactions (message_id, user_id, emoji, created_at, super) VALUES ($1, $2, 'x', $3, $4)`, gif, user, at(noon), super)
	}
	call := w.insert("calls", "type, channel_id, server_id, initiator_id, status", "'channel', $2, $3, $4, 'ended'", text, server, bia)
	for _, user := range []string{bia, guest} {
		w.exec(`INSERT INTO call_participants (call_id, user_id, role, joined_at) VALUES ($1, $2, 'member', $3)`, call, user, at(noon))
	}
	w.message(bot, text, noon, "")
	w.message(accountdeletion.DeletedUserID, text, noon, "")

	w.state("2026-12-10", "2026-12-10")
	w.closeDay("2026-12-10")
	w.closeDay("2026-12-10") // refazer não soma de novo

	if got, want := w.uses(ana, "2026-12-10"), (map[string]int{
		"mensagem_canal": 3, "mensagem_topico": 1, "mensagem_forum": 1, "resposta": 1, "encaminhar": 1,
		"ler_em_voz_alta": 1, "gif": 1, "enquete": 1, "super_reacao": 1,
	}); !reflect.DeepEqual(got, want) {
		t.Errorf("Ana = %v, quer %v", got, want)
	}
	if got, want := w.uses(bia, "2026-12-10"), (map[string]int{
		"mensagem_canal": 1, "mensagem_de_voz": 1, "voto_enquete": 1, "reacao": 1, "chamada_canal": 1,
	}); !reflect.DeepEqual(got, want) {
		t.Errorf("Bia = %v, quer %v", got, want)
	}
	if n := w.one(`SELECT count(DISTINCT user_id) FROM usage_people`); n != 2 {
		t.Errorf("%d pessoas, quer 2 (sem bot, visitante e conta removida)", n)
	}
	if n := w.one(`SELECT people FROM usage_active_totals WHERE days = 1 AND slice = 'todos'`); n != 2 {
		t.Errorf("ativas = %d, quer 2", n)
	}
	if n := w.one(`SELECT count(*) FROM usage_active_totals WHERE days > 1 AND slice = 'todos'`); n != 0 {
		t.Error("gravou a semana com um dia só de contagem")
	}
}

// Um mês de uso: seis pessoas e o app. Confere janelas, volta e retenção.
func TestMesDeUso(t *testing.T) {
	w := newWorld(t)
	repo := NewRepository(w.db)
	ids := make([]string, 6)
	for i := range ids {
		ids[i] = w.user("", "2026-11-02T10:00:00-03:00") // segunda-feira
	}
	w.state("2026-11-01", "2026-11-01")
	features := []Feature{{Key: "camera", Source: FromApp}, {Key: "busca", Source: FromServer}, {Key: "gif", Source: FromDB}, {Key: "volume_por_pessoa", Source: Unmeasured}}
	if err := NewCloseRepository(w.db).StartCounting(w.ctx, features, date("2026-11-01")); err != nil {
		t.Fatal(err)
	}
	report := func(user, day, version string, uses map[string]int) {
		t.Helper()
		if err := repo.SaveReport(w.ctx, user, date(day), Report{Platform: "windows", AppVersion: version, Minutes: 3, Uses: uses}); err != nil {
			t.Fatal(err)
		}
	}
	camera := map[string]int{"camera": 2}
	for i, id := range ids {
		report(id, "2026-11-03", "0.8.0", camera) // d1 de todo mundo
		report(id, "2026-11-03", "0.8.0", camera) // soma no mesmo dia
		if i < 3 {
			report(id, "2026-11-10", "0.8.0", camera) // voltou 7 dias depois
		}
		if i == 0 {
			report(id, "2026-12-03", "0.9.0", nil) // 31º dia da conta: sem função nenhuma
		}
	}
	if err := repo.AddUses(w.ctx, map[Use]int{{UserID: ids[0], Day: date("2026-11-05"), Feature: "busca"}: 1}); err != nil {
		t.Fatal(err)
	}
	for day := date("2026-11-01"); !day.After(date("2026-12-14")); day = addDays(day, 1) {
		w.closeDay(day.Format(time.DateOnly))
		if day.Equal(date("2026-11-30")) {
			in, err := NewReportRepository(w.db).Load(w.ctx, 30)
			if err != nil {
				t.Fatal(err)
			}
			cam := in.feature["camera"]
			if cam.People != 6 || cam.Times != 30 || val(cam.Returnable) != 6 || val(cam.Returned) != 3 {
				t.Errorf("câmera em 30 dias = %+v (%v de %v voltaram)", cam, val(cam.Returned), val(cam.Returnable))
			}
			if in.now[activeKey{30, "todos", ""}] != 6 || in.now[activeKey{30, "com_sinal", ""}] != 6 || in.now[activeKey{30, "plataforma", "windows"}] != 6 {
				t.Errorf("ativas = %v", in.now)
			}
		}
	}
	r := w.load(30)
	if len(r.Cohorts) != 8 || r.Cohorts[6].Week != "2026-11-02" {
		t.Fatalf("semanas = %+v", r.Cohorts)
	}
	first := r.Cohorts[6]
	if first.Signups != 6 || val(first.D1) != 100 || val(first.D7) != 50 || val(first.D30) != 20 {
		t.Errorf("semana de 2/11 = %d contas, voltas %v %v %v; quer 6, 100, 50, 20", first.Signups, val(first.D1), val(first.D7), val(first.D30))
	}
	if n := w.one(`SELECT (SELECT count(*) FROM usage_people) + (SELECT count(*) FROM usage_presence)`); n != 1 {
		t.Errorf("sobraram %d linhas com pessoa; quer só a de 3/12 (30 dias fechados)", n)
	}
	if n := w.one(`SELECT people FROM usage_active_totals WHERE day = '2026-12-08' AND days = 30 AND slice = 'versao' AND value = '0.9.0'`); n != 1 {
		t.Errorf("versão 0.9.0 = %d: a pessoa conta uma vez, na versão mais nova", n)
	}
	if err := repo.SaveReport(w.ctx, ids[1], date("2026-12-14"), Report{Platform: "android", AppVersion: "0.5.0", Minutes: 1}); err != nil {
		t.Fatal(err)
	}
	w.closeDay("2026-12-14")
	if all, pc := w.one(`SELECT people FROM usage_active_totals WHERE day = '2026-12-14' AND days = 1 AND slice = 'com_sinal'`),
		w.one(`SELECT people FROM usage_active_totals WHERE day = '2026-12-14' AND days = 1 AND slice = 'com_sinal_pc'`); all != 1 || pc != 0 {
		t.Errorf("com sinal = %d, sem o Android = %d; quer 1 e 0", all, pc)
	}

	if err := repo.AddUses(w.ctx, map[Use]int{{UserID: ids[0], Day: date("2026-12-14"), Feature: "busca"}: 1}); err != nil {
		t.Fatal(err)
	}
	w.exec(`DELETE FROM users WHERE id = $1`, ids[0])
	if n := w.one(`SELECT (SELECT count(*) FROM usage_people WHERE user_id = $1) + (SELECT count(*) FROM usage_presence WHERE user_id = $1)`, ids[0]); n != 0 {
		t.Errorf("sobraram %d linhas da conta excluída", n)
	}
}

func TestSoGenteDeVerdadeEntraPeloServidorEPeloApp(t *testing.T) {
	w := newWorld(t)
	repo := NewRepository(w.db)
	day := date("2026-12-10")
	for _, kind := range []string{"bot", "visitante"} {
		id := w.user(kind, old)
		if err := repo.SaveReport(w.ctx, id, day, Report{Platform: "web", AppVersion: "0.8.0", Minutes: 5, Uses: map[string]int{"camera": 1}}); err != nil {
			t.Fatal(err)
		}
		if err := repo.AddUses(w.ctx, map[Use]int{{UserID: id, Day: day, Feature: "busca"}: 1}); err != nil {
			t.Fatal(err)
		}
	}
	ana := w.user("", old)
	if err := repo.SaveReport(w.ctx, ana, day, Report{Platform: "web", AppVersion: "0.8.0"}); err != nil {
		t.Fatal(err)
	}
	if n := w.one(`SELECT (SELECT count(*) FROM usage_people) + (SELECT count(*) FROM usage_presence)`); n != 0 {
		t.Errorf("%d linhas, quer 0 (nem bot, nem visitante, nem app aberto e parado)", n)
	}
}

func TestDesdeQuandoCadaFuncaoEContada(t *testing.T) {
	w := newWorld(t)
	w.state("2026-08-28", "2026-12-26")
	closes := NewCloseRepository(w.db)
	start := func(features []Feature, today string) {
		t.Helper()
		if err := closes.StartCounting(w.ctx, features, date(today)); err != nil {
			t.Fatal(err)
		}
	}
	first := []Feature{{Key: "gif", Source: FromDB}, {Key: "assistir_live", Source: FromDB, History: 13}, {Key: "busca", Source: FromServer}, {Key: "volume_por_pessoa", Source: Unmeasured}}
	start(first, "2026-12-26")
	start(append(first, Feature{Key: "novidade", Source: FromDB}), "2027-02-01")
	got, err := NewReportRepository(w.db).since(w.ctx)
	if err != nil {
		t.Fatal(err)
	}
	want := map[string]time.Time{"gif": date("2026-08-28"), "assistir_live": date("2026-12-13"), "busca": date("2026-12-26"), "novidade": date("2027-02-01")}
	if !reflect.DeepEqual(got, want) {
		t.Errorf("desde = %v, quer %v", got, want)
	}
}
