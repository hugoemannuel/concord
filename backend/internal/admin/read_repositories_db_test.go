package admin

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/google/uuid"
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

	d, err := repo.Account(ctx, ana)
	if err != nil || !d.Founder || d.Removed || d.Email == "" {
		t.Fatalf("Account = %+v, %v", d, err)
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
	repo := NewOverviewRepository(db)
	now := time.Now()
	before, err := repo.Counts(ctx, now)
	if err != nil {
		t.Fatal(err)
	}
	autor := insertUser(t, db, "cnt")
	srv := uuid.NewString()
	ch := uuid.NewString()
	exec(t, db, `INSERT INTO servers (id, name, owner_id) VALUES ($1, 'c', $2)`, srv, autor)
	exec(t, db, `INSERT INTO channels (id, server_id, name, created_by) VALUES ($1, $2, 'c', $3)`, ch, srv, autor)
	exec(t, db, `INSERT INTO messages (id, channel_id, author_id, content) VALUES ($1, $2, $3, 'oi')`, uuid.NewString(), ch, autor)
	exec(t, db, `INSERT INTO messages (id, channel_id, author_id, content, created_at) VALUES ($1, $2, $3, 'velha', NOW() - interval '2 days')`, uuid.NewString(), ch, autor)

	after, err := repo.Counts(ctx, time.Now())
	if err != nil {
		t.Fatal(err)
	}
	// "Pelo menos": outros pacotes de teste criam contas no mesmo banco ao mesmo tempo.
	if after.Accounts.Total < before.Accounts.Total+1 || after.Accounts.New24h < before.Accounts.New24h+1 ||
		after.Accounts.Unverified < before.Accounts.Unverified+1 || after.Accounts.New7d < after.Accounts.New24h {
		t.Fatalf("contas: antes %+v, depois %+v", before.Accounts, after.Accounts)
	}
	if after.Servers.Total < before.Servers.Total+1 {
		t.Fatalf("servidores: antes %+v, depois %+v", before.Servers, after.Servers)
	}
	// A mensagem de 2 dias atrás fica fora da janela de 24 h.
	if got := after.Messages24h - before.Messages24h; got < 1 {
		t.Fatalf("mensagens em 24 h: antes %d, depois %d", before.Messages24h, after.Messages24h)
	}
}
