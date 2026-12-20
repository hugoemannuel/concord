package badge

import "testing"

const donoMigration = "../../migrations/000111_badge_dono_membros.up.sql"

// members põe as pessoas no servidor (o dono também é membro, como no app).
func (d *testDB) members(serverID string, ids ...string) {
	d.t.Helper()
	for _, id := range ids {
		d.exec(`INSERT INTO server_members (server_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`, serverID, id)
	}
}

// realUser cria uma conta real (e-mail confirmado), a única que conta nos
// badges de servidor.
func (d *testDB) realUser() string {
	d.t.Helper()
	id, _ := d.user()
	d.exec(`UPDATE users SET email_verified_at = NOW() WHERE id = $1`, id)
	return id
}

// bot cria um usuário bot (como o Maestro), apagado no fim do teste.
func (d *testDB) bot() string {
	d.t.Helper()
	id, _ := d.user()
	d.exec(`UPDATE users SET is_bot = TRUE WHERE id = $1`, id)
	return id
}

func TestDonoBackfillMatchesCatalog(t *testing.T) {
	assertBackfillMatchesCatalog(t, "dono", donoMigration)
}

// Só conta servidor com pelo menos 3 membros além do dono (bots e contas sem
// e-mail confirmado não contam).
func TestRepositoryDonoCountsServersWithThreeMembers(t *testing.T) {
	d := newTestDB(t)
	owner := d.realUser()
	a, b, c := d.realUser(), d.realUser(), d.realUser()
	maestro := d.bot()
	semEmail, _ := d.user()

	cheio, _ := d.server(owner)
	d.members(cheio, owner, a, b, c)
	comBot, _ := d.server(owner) // 2 pessoas + bot
	d.members(comBot, owner, a, b, maestro)
	vazio, _ := d.server(owner)
	d.members(vazio, owner)
	naoConfirmados, _ := d.server(owner) // 2 reais + 1 sem e-mail confirmado
	d.members(naoConfirmados, owner, a, b, semEmail)

	s, err := BadgeRepository(d.db).Stats(d.ctx, owner)
	if err != nil || s.OwnedServers != 1 {
		t.Fatalf("servers = %d, %v (want 1: só o com 3 membros)", s.OwnedServers, err)
	}
	// O terceiro membro chega: o servidor passa a ter 3 membros, mas as
	// mesmas 3 pessoas já valem pelo primeiro servidor (abaixo).
	d.members(comBot, c)
	if s, _ = BadgeRepository(d.db).Stats(d.ctx, owner); s.OwnedServers != 1 {
		t.Fatalf("mesmas 3 pessoas em 2 servidores = %d, want 1", s.OwnedServers)
	}
	// Mais 3 pessoas diferentes: agora são 2 servidores de verdade.
	d.members(comBot, d.realUser(), d.realUser(), d.realUser())
	if s, _ = BadgeRepository(d.db).Stats(d.ctx, owner); s.OwnedServers != 2 {
		t.Fatalf("com 6 pessoas diferentes servers = %d, want 2", s.OwnedServers)
	}
}

// O farm de 15/12/2026: as mesmas contas (duas criadas só para isso) em 5
// servidores do mesmo dono não sobem o badge para Magnata.
func TestRepositoryDonoMesmasPessoasEmVariosServidoresContamUmaVez(t *testing.T) {
	d := newTestDB(t)
	owner := d.realUser()
	a, b, c, e := d.realUser(), d.realUser(), d.realUser(), d.realUser()
	for i := 0; i < 5; i++ {
		srv, _ := d.server(owner)
		d.members(srv, owner, a, b, c, e)
	}
	s, err := BadgeRepository(d.db).Stats(d.ctx, owner)
	if err != nil || s.OwnedServers != 1 {
		t.Fatalf("servers = %d, %v (want 1: 4 pessoas diferentes valem 1 servidor)", s.OwnedServers, err)
	}
}

// Retroativo: quem farmou servidores vazios cai; quem tem servidores de
// verdade mantém.
func TestDonoBackfillDemotes(t *testing.T) {
	d := newTestDB(t)
	farm, _ := d.user()
	turma, _ := d.user()
	a, _ := d.user()
	b, _ := d.user()
	c, _ := d.user()
	for i := 0; i < 5; i++ {
		srv, _ := d.server(farm)
		d.members(srv, farm)
	}
	srv, _ := d.server(farm)
	d.members(srv, farm, a, b, c)
	for i := 0; i < 3; i++ {
		srv, _ := d.server(turma)
		d.members(srv, turma, a, b, c)
	}
	for tier := 1; tier <= 3; tier++ {
		d.exec(`INSERT INTO user_badges (user_id, category, tier) VALUES ($1, 'dono', $2)`, farm, tier)
	}
	d.exec(`INSERT INTO user_badges (user_id, category, tier) VALUES ($1, 'dono', 1), ($1, 'dono', 2), ($1, 'voz', 1)`, turma)

	d.runBackfill(donoMigration)
	repo := BadgeRepository(d.db)
	for _, tc := range []struct {
		name  string
		id    string
		tiers int
	}{{"farm", farm, 1}, {"turma", turma, 2}} {
		unlocks, _ := repo.Unlocks(d.ctx, tc.id)
		if got := len(unlocks["dono"]); got != tc.tiers {
			t.Fatalf("%s dono tiers = %v, want %d", tc.name, unlocks["dono"], tc.tiers)
		}
	}
	if unlocks, _ := repo.Unlocks(d.ctx, turma); len(unlocks["voz"]) != 1 {
		t.Fatalf("outra categoria mexida: %v", unlocks)
	}
}
