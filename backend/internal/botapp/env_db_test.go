package botapp

import (
	"context"
	"os"
	"testing"

	"gin-quickstart/backend/internal/accountdeletion"
	"gin-quickstart/backend/internal/apicredential"
	"gin-quickstart/backend/internal/audit"
	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/platform/authctx"
	"gin-quickstart/backend/internal/platform/database"
	"gin-quickstart/backend/internal/role"
	"gin-quickstart/backend/internal/server"
	"gin-quickstart/backend/internal/user"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Os bots com os serviços de verdade num Postgres (TEST_DATABASE_URL, banco
// descartável). Só os avisos aos apps são de mentira.

type events struct{ log []string }

func (e *events) add(s string) { e.log = append(e.log, s) }

func (e *events) PublishRoleCreate(role.RoleEvent)               { e.add("role:create") }
func (e *events) PublishRoleUpdate(role.RoleEvent)               { e.add("role:update") }
func (e *events) PublishRoleDelete(role.DeleteEvent)             { e.add("role:delete") }
func (e *events) PublishMemberJoin(server.MemberJoinEvent)       { e.add("member:join") }
func (e *events) PublishPermissionsChanged(string)               { e.add("permissions") }
func (e *events) PublishMemberRemoved(server.MemberRemovedEvent) { e.add("member:removed") }

type profileEvents struct{}

func (profileEvents) PublishUserUpdate(user.PublicProfile)             {}
func (profileEvents) StatusFor(context.Context, string, string) string { return "offline" }
func (profileEvents) EffectiveStatus(string) string                    { return "offline" }
func (profileEvents) SetUserStatus(userID, status string)              {}

type auditLog struct{ actions []audit.Action }

func (a *auditLog) Record(_ context.Context, e audit.Event) { a.actions = append(a.actions, e.Action) }

type env struct {
	t         *testing.T
	db        *pgxpool.Pool
	creds     *apicredential.Service
	bots      *Service
	listings  *Listings
	installer *Installer
	perms     *permission.Service
	roles     *role.Service
	servers   *server.Service
	mod       *server.Moderation
	events    *events
	audit     *auditLog
	owner     string
	team      string
}

func newEnv(t *testing.T) *env {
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
	e := &env{t: t, db: db, events: &events{}, audit: &auditLog{}}
	e.owner, e.team = e.user("dono"), e.user("time")
	e.perms = permission.PermissionService(permission.PermissionRepository(db))
	roleRepo := role.RoleRepository(db)
	e.roles = role.RoleService(roleRepo, e.perms, nil)
	serverRepo := server.ServerRepository(db)
	serverRepo.SetPermissionCache(e.perms)
	e.servers = server.ServerService(serverRepo, nil, roleRepo)
	e.mod = server.ModerationService(serverRepo, e.perms, e.events)
	e.mod.SetAudit(e.audit)
	repo := NewRepository(db)
	users := user.UserRepository(db)
	e.creds = apicredential.NewService(apicredential.NewRepository(db))
	deletion := accountdeletion.NewService(accountdeletion.NewRepository(db))
	e.bots = NewService(Deps{
		Store: repo, Tokens: e.creds, Users: user.UserService(users), Eraser: deletion, Access: NewAccess(repo),
		Profiles: user.NewProfileService(users, profileEvents{}, nil), Team: []string{e.team},
	})
	deletion.OnDeleted(func(id string, _ *accountdeletion.Erasure) { e.bots.AccountDeleted(context.Background(), id) })
	e.listings = NewListings(e.bots, repo)
	e.installer = NewInstaller(InstallDeps{
		Bots: e.bots, Store: repo, Perms: e.perms, Members: e.servers, Remover: e.mod, Roles: roleRepo, Events: e.events, Audit: e.audit,
	})
	e.mod.OnRemoved(e.installer.MemberRemoved)
	return e
}

func (e *env) exec(sql string, args ...any) {
	e.t.Helper()
	if _, err := e.db.Exec(context.Background(), sql, args...); err != nil {
		e.t.Fatalf("%s: %v", sql, err)
	}
}

func (e *env) count(sql string, args ...any) (n int) {
	e.t.Helper()
	if err := e.db.QueryRow(context.Background(), sql, args...).Scan(&n); err != nil {
		e.t.Fatalf("%s: %v", sql, err)
	}
	return n
}

func (e *env) user(prefix string) string {
	e.t.Helper()
	id := uuid.NewString()
	e.exec(`INSERT INTO users (id, username, display_name, email, password_hash, email_verified_at)
		VALUES ($1, $2::text, $2::text, $2::text || '@ex.com', 'x', now())`, id, prefix+id[:8])
	e.t.Cleanup(func() {
		ctx := context.Background()
		e.db.Exec(ctx, `DELETE FROM users WHERE id IN (SELECT user_id FROM bots WHERE owner_id = $1)`, id)
		e.db.Exec(ctx, `DELETE FROM users WHERE id = $1`, id)
	})
	return id
}

// server cria um servidor de owner com estes membros (sem cargo).
func (e *env) server(owner string, members ...string) string {
	e.t.Helper()
	s := &server.Server{Name: "Sala", OwnerID: owner}
	if err := e.servers.Create(context.Background(), s); err != nil {
		e.t.Fatal(err)
	}
	for _, id := range members {
		e.exec(`INSERT INTO server_members (server_id, user_id, role) VALUES ($1, $2, 'member')`, s.ID, id)
	}
	e.perms.InvalidateServer(s.ID)
	return s.ID
}

// giveRole cria um cargo com estas permissões e o dá à pessoa.
func (e *env) giveRole(serverID, owner, userID string, perms int64) string {
	e.t.Helper()
	ctx := context.Background()
	created, err := e.roles.Create(ctx, serverID, owner, role.Input{Permissions: &perms})
	if err != nil {
		e.t.Fatal(err)
	}
	if _, err := e.roles.SetMemberRole(ctx, serverID, owner, userID, created.ID, true); err != nil {
		e.t.Fatal(err)
	}
	return created.ID
}

func (e *env) bot(owner, name string, public bool) (Bot, string) {
	e.t.Helper()
	ctx := context.Background()
	bot, token, err := e.bots.Create(ctx, owner, Create{Name: name, Description: "um bot"})
	if err != nil {
		e.t.Fatal(err)
	}
	if public {
		visibility := VisibilityPublic
		if bot, err = e.bots.Update(ctx, bot, Patch{Visibility: &visibility}); err != nil {
			e.t.Fatal(err)
		}
	}
	return bot, token
}

func (e *env) alive(token string) bool {
	e.t.Helper()
	cred, err := e.creds.Resolve(context.Background(), token)
	return err == nil && cred.Kind == authctx.Bot
}
