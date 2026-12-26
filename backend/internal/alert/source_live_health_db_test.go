package alert

import (
	"context"
	"fmt"
	"testing"
	"time"
)

type liveDB struct {
	t    *testing.T
	repo *Repository
	n    int
}

func newLiveDB(t *testing.T) *liveDB {
	db := newTestDB(t, "000173_live_telemetry.up.sql", "000301_live_samples_engine.up.sql")
	return &liveDB{t: t, repo: NewRepository(db)}
}

func (d *liveDB) exec(sql string, args ...any) {
	d.t.Helper()
	if _, err := d.repo.db.Exec(context.Background(), sql, args...); err != nil {
		d.t.Fatalf("%s: %v", sql, err)
	}
}

// live: uma live da pessoa, vista em at.
func (d *liveDB) live(person int, at time.Time) string {
	d.t.Helper()
	d.n++
	id, user := fmt.Sprintf("10000000-0000-0000-0000-%012d", d.n), fmt.Sprintf("00000000-0000-0000-0000-%012d", person)
	d.exec(`INSERT INTO users (id) VALUES ($1) ON CONFLICT DO NOTHING`, user)
	d.exec(`INSERT INTO live_sessions (id, user_id, kind, os, app_version, started_at, last_seen_at)
		VALUES ($1, $2, 'transmite', 'Windows', '0.8.0', $3, $3)`, id, user, at)
	return id
}

func (d *liveDB) event(live string, at time.Time, kind, detail string) {
	d.t.Helper()
	d.exec(`INSERT INTO live_events (session_id, at, type, detail) VALUES ($1, $2, $3, $4)`, live, at, kind, detail)
}

func (d *liveDB) samples(n int, live string, at time.Time, fps, source float64, kbps int) {
	d.t.Helper()
	for range n {
		d.exec(`INSERT INTO live_samples (session_id, at, seconds, engine, fps, target_fps, source_fps, bitrate_kbps)
			VALUES ($1, $2, 20, 'nativo', $3, 60, $4, $5)`, live, at, fps, source, kbps)
	}
}

func TestRepositoryQuemNaoConseguiuComecarALive(t *testing.T) {
	d := newLiveDB(t)
	now := time.Date(2026, 12, 26, 20, 0, 0, 0, time.UTC)
	recent := now.Add(-time.Minute)
	check := func(name string, since time.Duration, want StartFailures) {
		t.Helper()
		if got, err := d.repo.LiveStartFailures(context.Background(), now.Add(-since)); err != nil || got != want {
			t.Errorf("%s = %+v, %v, quer %+v", name, got, err, want)
		}
	}
	check("sem falha", 24*time.Hour, StartFailures{})

	a, b, c := d.live(1, recent), d.live(2, recent), d.live(3, recent)
	for range 3 { // três vezes a mesma pessoa: não é o motivo mais comum
		d.event(a, recent, "live_falhou", "seletor · NotReadableError")
	}
	d.event(b, recent, "live_falhou", "publicação · TimeoutError")
	d.event(c, now.Add(-5*time.Hour), "live_falhou", "publicação · TimeoutError")
	d.event(d.live(4, recent), recent, "live_falhou", "nativo · publish_failed") // o Chromium assumiu
	for range 5 {                                                                // cancelou, ou fechou a janela que ia mostrar
		d.event(d.live(5, recent), recent, "live_falhou", "seletor · AbortError")
	}
	check("na última hora", time.Hour, StartFailures{People: 2, Most: 3, Reason: "seletor · NotReadableError"})
	check("no dia", 24*time.Hour, StartFailures{People: 3, Most: 3, Reason: "publicação · TimeoutError"})
}

func TestRepositoryQuedasDoMotorDaLive(t *testing.T) {
	d := newLiveDB(t)
	now := time.Date(2026, 12, 26, 20, 0, 0, 0, time.UTC)
	recent := now.Add(-time.Minute)
	from := now.Add(-2 * time.Hour)
	for person := 1; person <= 5; person++ {
		d.samples(1, d.live(person, recent), recent, 60, 60, 8000)
	}
	d.event(d.live(1, recent), recent, "motor_caiu", "no ar · encoder_failed · 40 s · nvenc")
	d.event(d.live(1, recent), recent, "motor_caiu", "no ar · encoder_failed · 9 s · nvenc")
	d.event(d.live(6, recent), recent, "motor_caiu", "ao iniciar · publish_failed · 3 s")
	d.event(d.live(7, recent), recent, "motor_caiu", "ao iniciar · encoder_failed · 3 s")
	for _, network := range []string{"connect_failed", "disconnected", "token"} { // conexão ou servidor: fora
		d.event(d.live(2, recent), recent, "motor_caiu", "no ar · "+network+" · 8 s")
	}
	linux := d.live(9, recent) // o motor do Linux é outro
	d.exec(`UPDATE live_sessions SET os = 'Linux' WHERE id = $1`, linux)
	d.samples(1, linux, recent, 60, 60, 8000)
	d.event(linux, recent, "motor_caiu", "no ar · encoder_failed · 40 s")
	old := now.Add(-3 * time.Hour)
	d.event(d.live(8, old), old, "motor_caiu", "no ar · encoder_failed · 1 s")
	got, err := d.repo.EngineFalls(context.Background(), from, now)
	if want := (EngineFalls{Tried: 7, Fell: 3, Reason: "encoder_failed", Version: "0.8.0"}); err != nil || got != want {
		t.Errorf("quedas = %+v, %v, quer %+v", got, err, want)
	}
	if got, err := d.repo.EngineFalls(context.Background(), now.Add(-9*time.Hour), now.Add(-8*time.Hour)); err != nil || got != (EngineFalls{}) {
		t.Errorf("sem lives = %+v, %v", got, err)
	}
}

// Em 7 dias a mesma pessoa tem 7 vezes mais chance de cair que em 24 h: para comparar os dois,
// cada pessoa conta uma vez por dia.
func TestRepositoryQuedasDoMotorPorDia(t *testing.T) {
	d := newLiveDB(t)
	now := time.Date(2026, 12, 26, 20, 0, 0, 0, time.UTC)
	for day := 1; day <= 4; day++ { // uma pessoa que usa todo dia, duas lives por dia
		at := now.Add(-time.Duration(day)*24*time.Hour + time.Hour)
		d.samples(2, d.live(1, at), at, 60, 60, 8000)
		d.samples(1, d.live(1, at.Add(time.Hour)), at.Add(time.Hour), 60, 60, 8000)
	}
	for _, ago := range []time.Duration{47 * time.Hour, 46 * time.Hour, 71 * time.Hour} { // duas no mesmo dia
		fall := now.Add(-ago)
		d.event(d.live(1, fall), fall, "motor_caiu", "no ar · encoder_failed · 40 s")
	}
	got, err := d.repo.EngineFalls(context.Background(), now.Add(-7*24*time.Hour), now)
	if want := (EngineFalls{Tried: 4, Fell: 2, Reason: "encoder_failed", Version: "0.8.0"}); err != nil || got != want {
		t.Errorf("semana = %+v, %v, quer %+v", got, err, want)
	}
}

func TestRepositoryLivesLentasNaoAcusamTelaParada(t *testing.T) {
	d := newLiveDB(t)
	now := time.Date(2026, 12, 26, 20, 0, 0, 0, time.UTC)
	recent := now.Add(-time.Minute)
	slow := d.live(1, recent)
	d.samples(6, slow, recent, 20, 60, 6000)
	d.samples(6, d.live(1, recent), recent, 20, 60, 6000) // a mesma pessoa: conta uma
	d.samples(6, d.live(2, recent), recent, 58, 60, 8000) // boa
	d.samples(6, d.live(3, recent), recent, 30, 60, 6000) // baixou para 30: não é "muito abaixo"
	d.samples(6, d.live(4, recent), recent, 10, 1, 90)    // tela parada
	d.samples(6, d.live(5, recent), recent, 25, 25, 6000) // jogo a 25 fps
	d.samples(6, d.live(6, recent), recent, 0, 60, 0)     // ninguém assistindo
	d.samples(6, d.live(7, recent), recent, 20, 60, 100)  // quadros sem nada novo
	d.samples(2, d.live(8, recent), recent, 20, 60, 6000) // pouca leitura
	d.samples(6, d.live(9, now.Add(-time.Hour)), now.Add(-time.Hour), 20, 60, 6000)
	got, err := d.repo.SlowLives(context.Background(), now.Add(-15*time.Minute), 6, 0.45)
	if want := (SlowLives{Measured: 3, Slow: 1}); err != nil || got != want {
		t.Errorf("lentas = %+v, %v, quer %+v", got, err, want)
	}
}
