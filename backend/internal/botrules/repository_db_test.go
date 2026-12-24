package botrules

import (
	"context"
	"errors"
	"os"
	"testing"
	"time"

	"gin-quickstart/backend/internal/platform/database"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

// O repositório num Postgres de verdade (TEST_DATABASE_URL, banco descartável).

type dbEnv struct {
	t     *testing.T
	db    *pgxpool.Pool
	repo  *Repository
	owner string
}

func newDBEnv(t *testing.T) *dbEnv {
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
	e := &dbEnv{t: t, db: db, repo: NewRepository(db)}
	e.owner = e.user(false)
	return e
}

func (e *dbEnv) exec(sql string, args ...any) {
	e.t.Helper()
	if _, err := e.db.Exec(context.Background(), sql, args...); err != nil {
		e.t.Fatalf("%s: %v", sql, err)
	}
}

func (e *dbEnv) user(bot bool) string {
	e.t.Helper()
	id := uuid.NewString()
	e.exec(`INSERT INTO users (id, username, display_name, email, password_hash, is_bot) VALUES ($1, $2::text, 'x', $2::text || '@ex.com', 'x', $3)`, id, "u"+id[:12], bot)
	e.t.Cleanup(func() { e.db.Exec(context.Background(), `DELETE FROM users WHERE id = $1`, id) })
	return id
}

func (e *dbEnv) bot() string {
	e.t.Helper()
	id := e.user(true)
	e.exec(`INSERT INTO bots (user_id, owner_id, public_key, private_key) VALUES ($1, $2, $3, $4)`, id, e.owner, make([]byte, 32), make([]byte, 64))
	return id
}

// install põe o bot num servidor: só esses rodam.
func (e *dbEnv) install(bot string) {
	e.t.Helper()
	server := uuid.NewString()
	e.exec(`INSERT INTO servers (id, name, owner_id) VALUES ($1, 'Turma', $2)`, server, e.owner)
	e.exec(`INSERT INTO server_members (server_id, user_id, role) VALUES ($1, $2, 'member')`, server, bot)
	e.exec(`INSERT INTO bot_installs (server_id, bot_id) VALUES ($1, $2)`, server, bot)
}

func (e *dbEnv) save(bot string, next *time.Time, rules ...Rule) {
	e.t.Helper()
	if err := e.repo.Replace(context.Background(), bot, rules, func(Trigger) *time.Time { return next }); err != nil {
		e.t.Fatal(err)
	}
}

func parsed(t *testing.T, list string) []Rule {
	t.Helper()
	rules, err := Parse([]byte(list))
	if err != nil {
		t.Fatal(err)
	}
	for i := range rules {
		rules[i].ID = uuid.NewString()
	}
	return rules
}

func TestDBGravaETrocaALista(t *testing.T) {
	e := newDBEnv(t)
	ctx := context.Background()
	bot, other := e.bot(), e.bot()
	if rules, err := e.repo.List(ctx, bot); err != nil || rules == nil || len(rules) != 0 {
		t.Fatalf("sem regras = %v, %v", rules, err)
	}
	rules := parsed(t, `[`+good["completa"][1:len(good["completa"])-1]+`,`+ruleJSON(join, greet)+`]`)
	e.save(bot, nil, rules...)
	if err := e.repo.Mark(ctx, rules[1].ID, "O canal não existe mais.", time.Now()); err != nil {
		t.Fatal(err)
	}
	got, err := e.repo.List(ctx, bot)
	if err != nil || len(got) != 2 || got[0].Enabled || got[0].Trigger.Options[0].Name != "quem" || got[0].Conditions.CooldownSeconds != 30 || !got[0].Actions[0].Ephemeral {
		t.Fatalf("= %+v, %v", got, err)
	}
	if s := got[1].Status; s.LastError == nil || s.LastErrorAt == nil || s.LastRunAt == nil {
		t.Errorf("estado = %+v", s)
	}
	// Só as ligadas rodam; trocar o nome e a ordem mantém o estado, mudar a regra limpa.
	if running, _ := e.repo.Running(ctx, bot); len(running) != 0 {
		t.Error("rodou fora de qualquer servidor")
	}
	e.install(bot)
	running, _ := e.repo.Running(ctx, bot)
	all, err := e.repo.Running(ctx, "")
	if err != nil || len(running[bot]) != 1 || len(all[bot]) != 1 {
		t.Errorf("em vigor = %+v, %v", running, err)
	}
	rules[1].Name = "Porta"
	e.save(bot, nil, rules[1], rules[0])
	if got, _ := e.repo.List(ctx, bot); got[0].Name != "Porta" || got[0].Status.LastError == nil {
		t.Errorf("mudar só o nome perdeu o estado: %+v", got[0].Status)
	}
	rules[1].Actions[0].Content = "outro"
	e.save(bot, nil, rules[1])
	if got, _ := e.repo.List(ctx, bot); len(got) != 1 || got[0].Status.LastError != nil {
		t.Errorf("= %+v", got)
	}
	// O id da regra de um bot não alcança a de outro.
	e.save(other, nil, rules[1])
	if got, _ := e.repo.List(ctx, other); len(got) != 0 {
		t.Errorf("o outro bot tomou a regra: %+v", got)
	}
	ids := []string{rules[1].ID, uuid.NewString()}
	if foreign, err := e.repo.ForeignIDs(ctx, other, ids); err != nil || len(foreign) != 1 {
		t.Errorf("ForeignIDs = %v, %v", foreign, err)
	}
	if foreign, _ := e.repo.ForeignIDs(ctx, bot, ids); len(foreign) != 0 {
		t.Errorf("as do próprio bot = %v", foreign)
	}
	if err := e.repo.Replace(ctx, uuid.NewString(), nil, nil); !errors.Is(err, ErrBotGone) {
		t.Errorf("bot apagado: %v", err)
	}
	// Dono suspenso: o bot para.
	e.exec(`UPDATE users SET suspended_at = now() WHERE id = $1`, e.owner)
	if running, _ := e.repo.Running(ctx, ""); len(running[bot]) != 0 {
		t.Error("o bot de dono suspenso continua")
	}
}

func TestDBAgendaReservaUmaVezSo(t *testing.T) {
	e := newDBEnv(t)
	ctx := context.Background()
	bot := e.bot()
	e.install(bot)
	now := time.Now().Truncate(time.Second)
	past, later := now.Add(-time.Minute), now.Add(time.Hour)
	rules := parsed(t, `[`+ruleJSON(`{"type":"schedule","every_minutes":60}`, say(aChannel, "a"))+`]`)
	mine := func(due []Due) (n int) {
		for _, d := range due {
			if d.BotID == bot {
				n++
			}
		}
		return n
	}
	claim := func() int {
		due, err := e.repo.ClaimDue(ctx, now, 1000, func(Trigger) *time.Time { return &later })
		if err != nil {
			t.Fatal(err)
		}
		return mine(due)
	}
	e.save(bot, &past, rules...)
	if first, second := claim(), claim(); first != 1 || second != 0 {
		t.Errorf("reservou %d e depois %d", first, second)
	}
	// Salvar sem mudar o horário não adianta nem atrasa a vez.
	rules[0].Name = "x"
	e.save(bot, &past, rules...)
	if claim() != 0 {
		t.Error("salvar de novo rodou a regra")
	}
	rules[0].Trigger.EveryMinutes = 30
	e.save(bot, &past, rules...)
	if claim() != 1 {
		t.Error("o horário novo não valeu")
	}
	rules[0].Enabled = false
	e.save(bot, &past, rules...)
	if claim() != 0 {
		t.Error("a regra desligada rodou")
	}
	// Duas agendas ao mesmo tempo (o processo novo subindo): só uma leva.
	rules[0].Enabled = true
	e.save(bot, &past, rules...)
	got := make(chan int, 2)
	for range 2 {
		go func() {
			due, _ := e.repo.ClaimDue(ctx, now, 1000, func(Trigger) *time.Time { return &later })
			got <- mine(due)
		}()
	}
	if total := <-got + <-got; total != 1 {
		t.Errorf("saiu %d vezes", total)
	}
}

func TestDBContadoresENomes(t *testing.T) {
	e := newDBEnv(t)
	ctx := context.Background()
	bot, server, channel, role := e.bot(), uuid.NewString(), uuid.NewString(), uuid.NewString()
	e.exec(`INSERT INTO servers (id, name, owner_id) VALUES ($1, 'Turma', $2)`, server, e.owner)
	e.exec(`INSERT INTO channels (id, server_id, name, type, created_by) VALUES ($1, $2, 'geral', 'text', $3)`, channel, server, e.owner)
	e.exec(`INSERT INTO roles (id, server_id, name, position) VALUES ($1, $2, 'Vip', 50)`, role, server)
	for _, place := range []string{server, ""} {
		for want := int64(1); want <= 2; want++ {
			if n, err := e.repo.Count(ctx, bot, place, "dias"); err != nil || n != want {
				t.Fatalf("Count(%q) = %d, %v", place, n, err)
			}
		}
	}
	if n, err := e.repo.Counter(ctx, bot, server, "dias"); err != nil || n != 2 {
		t.Errorf("Counter = %d, %v", n, err)
	}
	if n, err := e.repo.Counter(ctx, bot, server, "outro"); err != nil || n != 0 {
		t.Errorf("Counter novo = %d, %v", n, err)
	}
	e.exec(`INSERT INTO bot_rule_counters SELECT $1, $2, 'n' || i, 1 FROM generate_series(1, 99) i`, bot, server)
	if _, err := e.repo.Count(ctx, bot, server, "demais"); err == nil {
		t.Error("passou do limite de contadores")
	}
	if n, err := e.repo.Count(ctx, bot, server, "dias"); err != nil || n != 3 {
		t.Errorf("no limite, o que existe continua: %d, %v", n, err)
	}
	// Salvar tira o contador que nenhuma regra usa mais.
	e.save(bot, nil, parsed(t, `[`+ruleJSON(join, `{"type":"dm","embeds":[{"title":"{contador:dias}"}]}`, say(aChannel, "{aleatorio:a|{contador:n1}}"))+`]`)...)
	var left int
	if err := e.db.QueryRow(ctx, `SELECT count(*) FROM bot_rule_counters WHERE bot_id = $1 AND server_id = $2`, bot, server).Scan(&left); err != nil || left != 2 {
		t.Errorf("sobraram %d contadores, %v", left, err)
	}
	for want, find := range map[string]func() (string, error){
		"Turma": func() (string, error) { return e.repo.ServerName(ctx, server) },
		"geral": func() (string, error) { return e.repo.ChannelName(ctx, channel) },
		server:  func() (string, error) { return e.repo.RoleServer(ctx, role) },
		"":      func() (string, error) { return e.repo.RoleServer(ctx, uuid.NewString()) },
	} {
		if got, err := find(); err != nil || got != want {
			t.Errorf("nome = %q, %v; quero %q", got, err, want)
		}
	}
}
