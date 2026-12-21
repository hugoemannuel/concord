package boasvindas

import (
	"context"
	"os"
	"slices"
	"testing"

	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/platform/database"
	"gin-quickstart/backend/internal/role"
	"gin-quickstart/backend/internal/server"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Rodam num Postgres de verdade (TEST_DATABASE_URL, já migrado): o SQL, as chaves
// estrangeiras e a entrada pelo server.Service.Admit, com as permissões de verdade.

type dbBench struct {
	t       *testing.T
	db      *pgxpool.Pool
	repo    *Repository
	svc     *Service
	servers *server.Service
	perms   *permission.Service
	roles   *role.Repository
	server  string
	owner   string
	channel string
}

func newDBBench(t *testing.T) *dbBench {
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
	b := &dbBench{t: t, db: db, server: uuid.NewString(), channel: uuid.NewString()}
	b.owner = b.user(false)
	b.exec(`INSERT INTO servers (id, name, icon_url, owner_id) VALUES ($1, 'Turma', '', $2)`, b.server, b.owner)
	t.Cleanup(func() { db.Exec(context.Background(), `DELETE FROM servers WHERE id = $1`, b.server) })
	b.exec(`INSERT INTO server_members (server_id, user_id) VALUES ($1, $2)`, b.server, b.owner)
	b.exec(`INSERT INTO channels (id, server_id, name, type, created_by) VALUES ($1, $2, 'geral', 'text', $3)`, b.channel, b.server, b.owner)

	b.perms = permission.PermissionService(permission.PermissionRepository(db))
	b.roles = role.RoleRepository(db)
	if err := b.roles.CreateDefaults(ctx, b.server); err != nil {
		t.Fatal(err)
	}
	serverRepo := server.ServerRepository(db)
	serverRepo.SetPermissionCache(b.perms)
	b.servers = server.ServerService(serverRepo, nil, nil)
	b.repo = NewRepository(db, b.perms)
	b.servers.SetJoinStep(b.repo.Joined)
	b.svc = NewService(b.repo, b.perms, &fakePub{})
	return b
}

func (b *dbBench) exec(sql string, args ...any) {
	b.t.Helper()
	if _, err := b.db.Exec(ctx, sql, args...); err != nil {
		b.t.Fatal(err)
	}
}

func (b *dbBench) user(isBot bool) string {
	b.t.Helper()
	id := uuid.NewString()
	b.exec(`INSERT INTO users (id, username, display_name, email, password_hash, is_bot) VALUES ($1, $2::text, $2::text, $2::text || '@ex.com', 'x', $3)`, id, "u"+id[:8], isBot)
	b.t.Cleanup(func() { b.db.Exec(context.Background(), `DELETE FROM users WHERE id = $1`, id) })
	return id
}

func (b *dbBench) join(isBot bool) string {
	b.t.Helper()
	id := b.user(isBot)
	b.admit(id)
	return id
}

func (b *dbBench) admit(userID string) {
	b.t.Helper()
	if err := b.servers.Admit(ctx, b.server, userID); err != nil {
		b.t.Fatal(err)
	}
}

func (b *dbBench) role(name string, perms int64) string {
	b.t.Helper()
	r := &role.Role{ServerID: b.server, Name: name, ColorStyle: role.StyleSolid, Permissions: perms}
	if err := b.roles.Create(ctx, r); err != nil {
		b.t.Fatal(err)
	}
	b.perms.InvalidateServer(b.server)
	return r.ID
}

func (b *dbBench) save(in Input) AdminView {
	b.t.Helper()
	v, err := b.svc.Save(ctx, b.server, b.owner, in)
	if err != nil {
		b.t.Fatal(err)
	}
	return v
}

func (b *dbBench) canWrite(userID string) bool {
	b.t.Helper()
	perms, err := b.perms.ChannelPerms(ctx, b.channel, userID)
	if err != nil {
		b.t.Fatal(err)
	}
	return permission.Has(perms, permission.SendMessages)
}

func (b *dbBench) view(userID string) View {
	b.t.Helper()
	v, err := b.svc.View(ctx, b.server, userID)
	if err != nil {
		b.t.Fatal(err)
	}
	return v
}

func (b *dbBench) accept(userID string, version int) {
	b.t.Helper()
	if _, err := b.svc.Accept(ctx, b.server, userID, version); err != nil {
		b.t.Fatal(err)
	}
}

func (b *dbBench) rolesOf(userID string) []string {
	b.t.Helper()
	ids, err := b.roles.MemberRoleIDs(ctx, b.server, userID)
	if err != nil {
		b.t.Fatal(err)
	}
	return ids
}

func TestRegrasBarramSoQuemEntrouDepoisDB(t *testing.T) {
	b := newDBBench(t)
	antigo := b.join(false)
	rules := Input{Enabled: true, Rules: []string{"Respeito"}}
	v := b.save(rules)
	novo, bot := b.join(false), b.join(true)

	for _, tc := range []struct {
		name, user string
		write      bool
	}{{"dono", b.owner, true}, {"quem já era membro", antigo, true}, {"quem entrou depois", novo, false}, {"bot", bot, true}} {
		if got := b.canWrite(tc.user); got != tc.write {
			t.Errorf("%s escreve = %v, quer %v", tc.name, got, tc.write)
		}
	}
	if got := b.view(novo); !got.Show || !got.RulesPending {
		t.Errorf("quem entrou vê a apresentação: %+v", got)
	}
	if got := b.view(antigo); got.Show {
		t.Errorf("quem já era membro não é incomodado: %+v", got)
	}

	b.accept(novo, v.RulesVersion)
	if got := b.view(novo); !b.canWrite(novo) || got.Show || !got.Completed {
		t.Errorf("aceitou e não há perguntas: acabou (%+v)", got)
	}

	// Regra nova sem pedir novo aceite: ninguém trava. Pedindo: trava quem passou por aqui.
	rules.Rules = []string{"Respeito", "Sem spam"}
	b.save(rules)
	if !b.canWrite(novo) {
		t.Error("sem pedir novo aceite, nada muda")
	}
	rules.AskAgain = true
	v = b.save(rules)
	if b.canWrite(novo) || !b.canWrite(antigo) || !b.canWrite(b.owner) {
		t.Error("o novo aceite vale para quem passou pelas boas-vindas, e só")
	}
	if _, err := b.svc.Accept(ctx, b.server, novo, v.RulesVersion-1); err != ErrRulesChanged {
		t.Errorf("aceitar a versão velha = %v", err)
	}

	// Desligar solta todo mundo, e ligar de novo não prende quem já estava aqui.
	b.save(Input{Rules: rules.Rules})
	if !b.canWrite(novo) {
		t.Error("desligada não barra ninguém")
	}
	b.save(Input{Enabled: true, Rules: rules.Rules})
	if got := b.view(novo); !b.canWrite(novo) || got.Show {
		t.Errorf("religar não prende quem ficou no meio do caminho: %+v", got)
	}

	// Sair e voltar passa de novo.
	b.exec(`DELETE FROM server_members WHERE server_id = $1 AND user_id = $2`, b.server, novo)
	b.perms.InvalidateServer(b.server)
	b.admit(novo)
	if b.canWrite(novo) || !b.view(novo).Show {
		t.Error("quem volta passa de novo")
	}
}

func TestRegrasQueSaemEVoltamNaoTravamQuemJaParticipavaDB(t *testing.T) {
	b := newDBBench(t)
	b.save(Input{Enabled: true, Message: "Oi", Rules: []string{"Respeito"}})
	ana := b.join(false)
	b.save(Input{Enabled: true, Message: "Oi"})
	if !b.canWrite(ana) {
		t.Fatal("sem regras ninguém é barrado")
	}
	b.save(Input{Enabled: true, Message: "Oi", Rules: []string{"Respeito"}})
	if !b.canWrite(ana) {
		t.Error("as regras voltaram sem pedir aceite: quem já participava continua")
	}
}

func TestMembroAntigoQueRespondeNaoEntraNoNovoAceiteDB(t *testing.T) {
	b := newDBBench(t)
	ana := b.join(false)
	in := Input{Enabled: true, Rules: []string{"Respeito"}, Questions: []Question{{Text: "Joga?", Options: []Option{{Text: "Sim"}}}}}
	in.Questions = b.save(in).Questions
	if _, err := b.svc.Answer(ctx, b.server, ana, Answers{in.Questions[0].ID: {in.Questions[0].Options[0].ID}}, true); err != nil {
		t.Fatal(err)
	}
	in.AskAgain = true
	b.save(in)
	if v := b.view(ana); !b.canWrite(ana) || v.Show || len(v.Answers) != 1 {
		t.Errorf("membro antigo que respondeu por vontade própria: %+v", v)
	}
}

func TestPrimeirasRegrasNaoTravamQuemJaTerminouDB(t *testing.T) {
	b := newDBBench(t)
	b.save(Input{Enabled: true, Message: "Oi"})
	ana := b.join(false)
	if _, err := b.svc.Answer(ctx, b.server, ana, nil, true); err != nil {
		t.Fatal(err)
	}
	b.save(Input{Enabled: true, Message: "Oi", Rules: []string{"Respeito"}})
	if !b.canWrite(ana) || b.view(ana).Show {
		t.Error("as primeiras regras, sem pedir aceite, só valem para quem entra depois")
	}
	if b.canWrite(b.join(false)) {
		t.Error("quem entra depois precisa aceitar")
	}
}

func TestRespostasTrocamSoOsCargosDaquiDB(t *testing.T) {
	b := newDBBench(t)
	lol, cs, vip := b.role("LoL", 0), b.role("CS", 0), b.role("VIP", 0)
	cfg := b.save(Input{Enabled: true, Questions: []Question{{Text: "Joga?", Multiple: true, Options: []Option{
		{Text: "LoL", RoleIDs: []string{lol}}, {Text: "CS", RoleIDs: []string{cs, vip}},
	}}}})
	q := cfg.Questions[0]
	answer := func(user string, done bool, options ...int) {
		t.Helper()
		ids := []string{}
		for _, i := range options {
			ids = append(ids, q.Options[i].ID)
		}
		if _, err := b.svc.Answer(ctx, b.server, user, Answers{q.ID: ids}, done); err != nil {
			t.Fatal(err)
		}
	}
	want := func(step, user string, ids ...string) {
		t.Helper()
		got := b.rolesOf(user)
		slices.Sort(got)
		slices.Sort(ids)
		if !slices.Equal(got, ids) {
			t.Errorf("%s: cargos = %v, quer %v", step, got, ids)
		}
	}
	ana := b.join(false)
	// O VIP veio de um moderador, antes de a ana responder.
	if err := b.roles.AddMemberRole(ctx, b.server, ana, vip); err != nil {
		t.Fatal(err)
	}
	answer(ana, false, 0)
	if v := b.view(ana); !v.Show || !slices.Equal(v.Answers[q.ID], []string{q.Options[0].ID}) {
		t.Errorf("fechou no meio: continua de onde parou (%+v)", v)
	}
	want("LoL", ana, lol, vip)
	answer(ana, true, 0, 1)
	want("os dois", ana, lol, cs, vip)
	answer(ana, true, 0)
	want("tirou o CS e o VIP do moderador fica", ana, lol, vip)

	// Moderador tirou e devolveu: agora o cargo é dele.
	if err := b.roles.RemoveMemberRole(ctx, b.server, ana, lol); err != nil {
		t.Fatal(err)
	}
	if err := b.roles.AddMemberRole(ctx, b.server, ana, lol); err != nil {
		t.Fatal(err)
	}
	answer(ana, true)
	want("sem respostas, os do moderador ficam", ana, lol, vip)

	// O CS ganhou moderação depois de configurado: a resposta deixa de dar.
	b.exec(`UPDATE roles SET permissions = $2 WHERE id = $1`, cs, permission.KickMembers)
	bia := b.join(false)
	answer(bia, true, 1) // o snapshot em cache ainda é o velho: quem barra é o banco
	want("com o cache velho", bia, vip)
	b.perms.InvalidateServer(b.server)
	answer(bia, true, 1)
	want("com o cache novo", bia, vip)

	// Membro antigo que abre as perguntas por vontade própria também ganha.
	b.exec(`DELETE FROM server_boas_vindas_members WHERE user_id = $1`, bia)
	answer(bia, true, 0)
	if v := b.view(bia); v.Show || !slices.Contains(b.rolesOf(bia), lol) {
		t.Errorf("membro antigo: %+v, cargos %v", v, b.rolesOf(bia))
	}
}

func TestEventRolesEWarnDB(t *testing.T) {
	b := newDBBench(t)
	agenda, comum := b.role("Agenda", 0), b.role("Comum", 0)
	b.exec(`INSERT INTO event_role_actions (role_id, server_id, actions) VALUES ($1, $2, 1)`, agenda, b.server)
	got, err := b.repo.EventRoles(ctx, []string{agenda, comum})
	if err != nil || len(got) != 1 || !got[agenda] {
		t.Errorf("EventRoles = %v, %v", got, err)
	}
	b.save(Input{Enabled: true, Rules: []string{"r"}})
	ana := b.join(false)
	for i, want := range []bool{true, false, true} {
		if i == 2 { // o novo aceite libera outro aviso
			b.save(Input{Enabled: true, Rules: []string{"r2"}, AskAgain: true})
		}
		if first, err := b.repo.Warn(ctx, b.server, ana); err != nil || first != want {
			t.Errorf("aviso %d = %v, %v; quer %v", i+1, first, err, want)
		}
	}
}
