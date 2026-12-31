package admin

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

func TestDBBuscaDeContas(t *testing.T) {
	db := openTestDB(t)
	ctx := context.Background()
	repo := NewUsersRepository(db)
	tag := "q" + uuid.NewString()[:6] + "_"
	ana := insertUser(t, db, tag+"a")
	bot := insertUser(t, db, tag+"b")
	exec(t, db, `UPDATE users SET is_bot = true WHERE id = $1`, bot)
	guest := insertUser(t, db, tag+"v")
	exec(t, db, `UPDATE users SET is_guest = true WHERE id = $1`, guest)

	byText, _, err := repo.Search(ctx, parseSearch(tag), 1)
	if err != nil {
		t.Fatal(err)
	}
	ids := map[string]UserRow{}
	for _, u := range byText {
		ids[u.ID] = u
	}
	if _, ok := ids[guest]; ok {
		t.Fatal("visitante apareceu na busca")
	}
	if !ids[bot].IsBot || ids[ana].Verified {
		t.Fatalf("marcadores errados: %+v / %+v", ids[bot], ids[ana])
	}
	var email string
	db.QueryRow(ctx, `SELECT email FROM users WHERE id = $1`, ana).Scan(&email)
	for _, q := range []string{ana, email} {
		got, _, err := repo.Search(ctx, parseSearch(q), 1)
		if err != nil || len(got) != 1 || got[0].ID != ana {
			t.Fatalf("busca por %q = %+v, %v", q, got, err)
		}
	}
	for range PageSize {
		insertUser(t, db, "pg")
	}
	if page, more, _ := repo.Search(ctx, parseSearch(""), 1); !more || len(page) != PageSize {
		t.Fatalf("primeira página: %d linhas, has_more=%v", len(page), more)
	}
}

func TestDBDetalheDaConta(t *testing.T) {
	db := openTestDB(t)
	ctx := context.Background()
	repo := NewUsersRepository(db)
	ana := insertUser(t, db, "det")
	srv := uuid.NewString()
	exec(t, db, `INSERT INTO servers (id, name, owner_id) VALUES ($1, 'Sala da Ana', $2)`, srv, ana)
	exec(t, db, `INSERT INTO server_members (server_id, user_id) VALUES ($1, $2)`, srv, ana)
	exec(t, db, `INSERT INTO dev_badge_users (user_id) VALUES ($1)`, ana)
	exec(t, db, `INSERT INTO user_badges (user_id, category, tier) VALUES ($1, 'criador', 1)`, ana)
	exec(t, db, `INSERT INTO device_sessions (id, user_id, app_version, os, target) VALUES ($1, $2, '1.2.3', 'linux', 'web')`, uuid.NewString(), ana)
	exec(t, db, `UPDATE users SET avatar_url = '/a.png', banner_url = '/b.png', bio = 'minha bio', status_text = 'na call', note_music = '{"title": "Uma"}' WHERE id = $1`, ana)
	exec(t, db, `INSERT INTO typing_styles (user_id, animation, phrase_id, custom_text) VALUES ($1, 'pontinhos', '', 'escrevendo')`, ana)

	d, err := repo.Account(ctx, ana)
	if err != nil || !d.Founder || d.Removed || d.Email == "" {
		t.Fatalf("Account = %+v, %v", d, err)
	}
	wantProfile := UserProfileSummary{HasAvatar: true, HasBanner: true, Bio: "minha bio", StatusText: "na call", NoteMusic: "Uma", TypingPhrase: "escrevendo"}
	if d.Profile != wantProfile {
		t.Fatalf("Profile = %+v, quer %+v", d.Profile, wantProfile)
	}
	servers, total, err := repo.Servers(ctx, ana)
	if err != nil || total != 1 || len(servers) != 1 || !servers[0].Owner {
		t.Fatalf("Servers = %+v, %d, %v", servers, total, err)
	}
	badges, err := repo.Badges(ctx, ana)
	if err != nil || len(badges) != 1 || badges[0].Category != "criador" {
		t.Fatalf("Badges = %+v, %v", badges, err)
	}
	dev, err := repo.LastDevice(ctx, ana)
	if err != nil || dev == nil || dev.AppVersion != "1.2.3" {
		t.Fatalf("LastDevice = %+v, %v", dev, err)
	}
	if dev, err := repo.LastDevice(ctx, uuid.NewString()); dev != nil || err != nil {
		t.Fatalf("sem aparelho: %+v, %v", dev, err)
	}
	if _, err := repo.Account(ctx, uuid.NewString()); !errors.Is(err, ErrNotFound) {
		t.Fatalf("conta que não existe: %v", err)
	}
	if _, err := repo.Target(ctx, uuid.NewString()); !errors.Is(err, ErrNotFound) {
		t.Fatalf("alvo que não existe: %v", err)
	}
}

func TestDBServidores(t *testing.T) {
	db := openTestDB(t)
	ctx := context.Background()
	repo := NewServersRepository(db)
	dono := insertUser(t, db, "dono")
	membro := insertUser(t, db, "memb")
	srv := uuid.NewString()
	exec(t, db, `INSERT INTO servers (id, name, owner_id, invite_code) VALUES ($1, 'Servidor ' || $3, $2, $3)`, srv, dono, srv[:8])
	exec(t, db, `INSERT INTO server_members (server_id, user_id) VALUES ($1, $2), ($1, $3)`, srv, dono, membro)
	exec(t, db, `INSERT INTO channels (id, server_id, name, created_by) VALUES ($1, $2, 'geral', $3)`, uuid.NewString(), srv, dono)

	list, _, err := repo.Search(ctx, parseSearch(srv[:8]), 1)
	if err != nil || len(list) != 1 || list[0].Members != 2 || list[0].Owner.ID != dono {
		t.Fatalf("Search = %+v, %v", list, err)
	}
	d, err := repo.Detail(ctx, srv)
	if err != nil || len(d.Channels) != 1 || len(d.MembersList) != 2 || !d.HasInviteLink {
		t.Fatalf("Detail = %+v, %v", d, err)
	}
	if _, err := repo.Detail(ctx, uuid.NewString()); !errors.Is(err, ErrNotFound) {
		t.Fatalf("servidor que não existe: %v", err)
	}
}

func TestDBContagensDaVisaoGeral(t *testing.T) {
	db := openTestDB(t)
	ctx := context.Background()
	// Numa transação REPEATABLE READ: as contagens são do banco inteiro, e os
	// outros pacotes de teste criam e apagam contas ao mesmo tempo. Aqui só
	// conta o que este teste gravou; no fim, rollback.
	tx, err := db.BeginTx(ctx, pgx.TxOptions{IsoLevel: pgx.RepeatableRead})
	if err != nil {
		t.Fatal(err)
	}
	defer tx.Rollback(ctx)
	repo := &OverviewRepository{db: tx}
	now := time.Now()
	before, err := repo.Counts(ctx, now)
	if err != nil {
		t.Fatal(err)
	}
	run := func(sql string, args ...any) {
		t.Helper()
		if _, err := tx.Exec(ctx, sql, args...); err != nil {
			t.Fatal(err)
		}
	}
	id := func() string { return uuid.NewString() }
	autor, antiga, suspensa, bot, srv, ch := id(), id(), id(), id(), id(), id()
	const newUser = `INSERT INTO users (id, username, display_name, email, password_hash) VALUES ($1, $2::text, $2::text, $2::text || '@ex.com', 'x')`
	run(newUser, autor, "cnt"+autor[:8])
	run(newUser, antiga, "cnt"+antiga[:8])
	run(`UPDATE users SET created_at = NOW() - interval '3 days', email_verified_at = NOW() WHERE id = $1`, antiga)
	run(newUser, suspensa, "cnt"+suspensa[:8])
	run(`UPDATE users SET created_at = NOW() - interval '30 days', suspended_at = NOW() WHERE id = $1`, suspensa)
	run(newUser, bot, "cnt"+bot[:8])
	run(`UPDATE users SET is_bot = true WHERE id = $1`, bot)
	run(`INSERT INTO servers (id, name, owner_id) VALUES ($1, 'c', $2)`, srv, autor)
	run(`INSERT INTO channels (id, server_id, name, created_by) VALUES ($1, $2, 'c', $3)`, ch, srv, autor)
	run(`INSERT INTO messages (id, channel_id, author_id, content) VALUES ($1, $2, $3, 'oi')`, id(), ch, autor)
	run(`INSERT INTO messages (id, channel_id, author_id, content, created_at) VALUES ($1, $2, $3, 'velha', NOW() - interval '2 days')`, id(), ch, autor)

	after, err := repo.Counts(ctx, now)
	if err != nil {
		t.Fatal(err)
	}
	// Bot não conta; a de 3 dias entra só nos 7 dias; a de 30 dias, só no total.
	gotAccounts := AccountCounts{
		Total:      after.Accounts.Total - before.Accounts.Total,
		New24h:     after.Accounts.New24h - before.Accounts.New24h,
		New7d:      after.Accounts.New7d - before.Accounts.New7d,
		Unverified: after.Accounts.Unverified - before.Accounts.Unverified,
		Suspended:  after.Accounts.Suspended - before.Accounts.Suspended,
	}
	if want := (AccountCounts{Total: 3, New24h: 1, New7d: 2, Unverified: 2, Suspended: 1}); gotAccounts != want {
		t.Fatalf("contas a mais = %+v, quer %+v", gotAccounts, want)
	}
	if got := after.Servers.Total - before.Servers.Total; got != 1 {
		t.Fatalf("servidores a mais = %d, quer 1", got)
	}
	// A mensagem de 2 dias atrás fica fora da janela de 24 h.
	if got := after.Messages24h - before.Messages24h; got != 1 {
		t.Fatalf("mensagens em 24 h a mais = %d, quer 1", got)
	}
}

// O detalhe separa o bot da comunidade, que o time suspende, do bot do sistema.
func TestDBDetalheDizSeOBotEDaComunidade(t *testing.T) {
	db := openTestDB(t)
	ctx := context.Background()
	repo := NewUsersRepository(db)
	id := uuid.NewString()
	exec(t, db, `INSERT INTO users (id, username, display_name, email, password_hash, is_bot, bot_kind)
		VALUES ($1, $2::text, $2::text, $2::text, 'x', TRUE, 'app')`, id, "b"+id[:12])
	t.Cleanup(func() { exec(t, db, `DELETE FROM users WHERE id = $1`, id) })
	for _, community := range []bool{true, false} {
		if !community {
			exec(t, db, `UPDATE users SET bot_kind = NULL WHERE id = $1`, id)
		}
		detail, err := repo.Account(ctx, id)
		if err != nil || !detail.IsBot || detail.CommunityBot != community {
			t.Errorf("Account = %+v, %v; quer community_bot %v", detail, err, community)
		}
		target, err := repo.Target(ctx, id)
		if err != nil || !target.IsBot || target.CommunityBot != community {
			t.Errorf("Target = %+v, %v", target, err)
		}
	}
}
