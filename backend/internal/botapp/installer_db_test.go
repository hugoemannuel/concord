package botapp

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"sync"
	"testing"

	"gin-quickstart/backend/internal/audit"
	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/role"
	"gin-quickstart/backend/internal/server"

	"github.com/google/uuid"
)

const manageAndSend = permission.ManageServer | permission.SendMessages | permission.ViewChannel

func TestDBInstalarBot(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	admin, member := e.user("admin"), e.user("membro")
	serverID := e.server(e.owner, admin, member)
	e.giveRole(serverID, e.owner, admin, manageAndSend)
	bot, _ := e.bot(e.owner, "Ajudante", true)
	private, _ := e.bot(e.owner, "Só Meu", false)

	for name, tt := range map[string]struct {
		server, actor, bot string
		perms              int64
		want               error
	}{
		"membro comum":            {serverID, member, bot.ID, 0, permission.ErrMissingPermission},
		"quem não é do servidor":  {serverID, e.team, bot.ID, 0, permission.ErrNotMember},
		"permissão que não tem":   {serverID, admin, bot.ID, permission.BanMembers, ErrCannotGrant},
		"administrador sem ser":   {serverID, admin, bot.ID, permission.Administrator, ErrCannotGrant},
		"privado de outra pessoa": {serverID, admin, private.ID, 0, ErrNotFound},
		"id que não é bot":        {serverID, admin, member, 0, ErrNotFound},
		"servidor que não existe": {member, admin, bot.ID, 0, permission.ErrNotMember},
		"id de servidor inválido": {"x", admin, bot.ID, 0, permission.ErrNotMember},
	} {
		if _, err := e.installer.Install(ctx, tt.server, tt.actor, tt.bot, Install{Permissions: tt.perms}); !errors.Is(err, tt.want) {
			t.Errorf("%s: %v; quer %v", name, err, tt.want)
		}
	}
	if len(e.events.log) != 0 {
		t.Errorf("recusa avisou os apps: %v", e.events.log)
	}

	item, err := e.installer.Install(ctx, serverID, admin, bot.ID, Install{Permissions: permission.SendMessages, ReadsMessages: true})
	if err != nil {
		t.Fatal(err)
	}
	if item.Permissions != permission.SendMessages || item.RoleID == nil || item.ReadsMessages || *item.InstalledBy != admin {
		t.Errorf("instalado = %+v (o bot não pediu para ler)", item)
	}
	if want := []string{"role:create", "member:join", "permissions"}; !slices.Equal(e.events.log, want) {
		t.Errorf("avisos = %v; quer %v", e.events.log, want)
	}
	if !slices.Contains(e.audit.actions, audit.BotAdd) {
		t.Error("não foi para a auditoria")
	}
	snap, _ := e.perms.Snapshot(ctx, serverID)
	if !snap.IsMember(bot.ID) || !slices.Equal(snap.MemberRoles[bot.ID], []string{*item.RoleID}) {
		t.Errorf("cargos do bot = %v", snap.MemberRoles[bot.ID])
	}
	if list, err := e.installer.List(ctx, serverID, admin); err != nil || len(list) != 1 {
		t.Errorf("List = %d, %v", len(list), err)
	}
	if _, err := e.installer.List(ctx, serverID, member); !errors.Is(err, permission.ErrMissingPermission) {
		t.Errorf("lista para membro comum: %v", err)
	}
	if servers, err := e.bots.Servers(ctx, bot.ID); err != nil || len(servers) != 1 || servers[0].ID != serverID || servers[0].Permissions != permission.SendMessages {
		t.Errorf("servidores do bot = %+v, %v", servers, err)
	}
}

// O cargo do bot é só dele: ninguém o recebe, o tira ou o apaga com o bot lá.
func TestDBCargoDoBotESoDele(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	member := e.user("membro")
	serverID := e.server(e.owner, member)
	bot, _ := e.bot(e.owner, "Ajudante", false)
	item, err := e.installer.Install(ctx, serverID, e.owner, bot.ID, Install{Permissions: permission.Administrator})
	if err != nil {
		t.Fatal(err)
	}
	if _, err := e.roles.SetMemberRole(ctx, serverID, e.owner, member, *item.RoleID, true); !errors.Is(err, role.ErrManagedRole) {
		t.Errorf("dar a um membro: %v", err)
	}
	if _, err := e.roles.SetMemberRole(ctx, serverID, e.owner, bot.ID, *item.RoleID, false); !errors.Is(err, role.ErrManagedRole) {
		t.Errorf("tirar do bot: %v", err)
	}
	if err := e.roles.Delete(ctx, serverID, e.owner, *item.RoleID); !errors.Is(err, role.ErrManagedRole) {
		t.Errorf("apagar: %v", err)
	}
	if _, err := e.roles.Update(ctx, serverID, e.owner, *item.RoleID, role.Input{Permissions: ptr(int64(0))}); err != nil {
		t.Errorf("mudar as permissões: %v", err)
	}
}

func TestDBAceiteDaLeituraEPorServidor(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	serverID := e.server(e.owner)
	bot, _ := e.bot(e.owner, "Leitor", true)
	reads := func() bool {
		ok, err := e.bots.Access.Reads(ctx, bot.ID, serverID)
		if err != nil {
			t.Fatal(err)
		}
		return ok
	}
	install := func(accept bool) {
		if _, err := e.installer.Install(ctx, serverID, e.owner, bot.ID, Install{ReadsMessages: accept}); err != nil {
			t.Fatal(err)
		}
	}
	install(true) // o bot ainda não pede para ler
	bot, _ = e.bots.Update(ctx, bot, Patch{ReadsMessages: ptr(true)})
	if reads() {
		t.Error("o dono ligou a leitura depois e passou a ler sem novo aceite")
	}
	install(false)
	if reads() {
		t.Error("lê sem o aceite")
	}
	install(true)
	if !reads() {
		t.Error("aceito e pedido, e não lê")
	}
	e.bots.Update(ctx, bot, Patch{ReadsMessages: ptr(false)})
	if reads() {
		t.Error("o bot deixou de pedir e segue lendo")
	}
}

func TestDBReinstalarMudaAsPermissoes(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	admin := e.user("admin")
	serverID := e.server(e.owner, admin)
	bot, _ := e.bot(e.owner, "Ajudante", true)
	e.installer.Install(ctx, serverID, e.owner, bot.ID, Install{Permissions: permission.BanMembers})
	// O cargo do admin nasce abaixo do cargo do bot.
	e.giveRole(serverID, e.owner, admin, manageAndSend)
	if _, err := e.installer.Install(ctx, serverID, admin, bot.ID, Install{Permissions: 0}); !errors.Is(err, ErrRoleHierarchy) {
		t.Errorf("cargo do bot acima: %v", err)
	}
	if _, err := e.installer.Install(ctx, serverID, admin, bot.ID, Install{Permissions: permission.BanMembers}); err != nil {
		t.Errorf("sem mudar permissão, só o aceite: %v", err)
	}
	item, err := e.installer.Install(ctx, serverID, e.owner, bot.ID, Install{Permissions: permission.KickMembers})
	if err != nil || item.Permissions != permission.KickMembers {
		t.Errorf("dono: %+v, %v", item, err)
	}
	snap, _ := e.perms.Snapshot(ctx, serverID)
	if snap.Server(bot.ID)&permission.BanMembers != 0 {
		t.Error("a permissão antiga continua valendo")
	}
	if e.events.log[len(e.events.log)-2] != "role:update" {
		t.Errorf("avisos = %v", e.events.log)
	}
}

func TestDBSairDoServidorLevaOCargo(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	admin := e.user("admin")
	serverID := e.server(e.owner, admin)
	e.giveRole(serverID, e.owner, admin, manageAndSend)
	bot, _ := e.bot(e.owner, "Ajudante", true)
	leftovers := func() int {
		return e.count(`SELECT (SELECT count(*) FROM roles WHERE server_id = $1 AND bot_id = $2)
			+ (SELECT count(*) FROM bot_installs WHERE server_id = $1 AND bot_id = $2)
			+ (SELECT count(*) FROM server_members WHERE server_id = $1 AND user_id = $2)`, serverID, bot.ID)
	}
	for name, remove := range map[string]func() error{
		"tirar":    func() error { return e.installer.Uninstall(ctx, serverID, admin, bot.ID) },
		"expulsar": func() error { return e.mod.Kick(ctx, serverID, e.owner, bot.ID) },
		"sair":     func() error { return e.mod.Leave(ctx, serverID, bot.ID) },
	} {
		if _, err := e.installer.Install(ctx, serverID, e.owner, bot.ID, Install{Permissions: permission.BanMembers}); err != nil {
			t.Fatal(err)
		}
		if err := remove(); err != nil {
			t.Errorf("%s: %v", name, err)
		}
		if n := leftovers(); n != 0 {
			t.Errorf("%s: sobraram %d linhas", name, n)
		}
	}
	if err := e.installer.Uninstall(ctx, serverID, admin, bot.ID); !errors.Is(err, ErrNotFound) {
		t.Errorf("tirar quem não está: %v", err)
	}
	// O Maestro não sai por aqui.
	if err := e.installer.Uninstall(ctx, serverID, e.owner, "4d414553-5452-4f00-8000-000000000001"); !errors.Is(err, ErrNotFound) {
		t.Errorf("tirar o Maestro: %v", err)
	}
	e.installer.Install(ctx, serverID, e.owner, bot.ID, Install{})
	if err := e.mod.Ban(ctx, serverID, e.owner, bot.ID, "spam"); err != nil {
		t.Fatal(err)
	}
	if _, err := e.installer.Install(ctx, serverID, e.owner, bot.ID, Install{}); !errors.Is(err, server.ErrBanned) || leftovers() != 0 {
		t.Errorf("banido volta: %v, %d linhas", err, leftovers())
	}
}

func TestDBLimiteDeBotsPorServidor(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	serverID := e.server(e.owner)
	var last Bot
	for i := range MaxPerServer + 1 {
		if i%MaxPerOwner == 0 {
			e.owner = e.user("dono") // outro dono: cada um tem no máximo 10
		}
		last, _ = e.bot(e.owner, "Bot", true)
		if i < MaxPerServer {
			e.exec(`INSERT INTO server_members (server_id, user_id) VALUES ($1, $2)`, serverID, last.ID)
			e.exec(`INSERT INTO bot_installs (server_id, bot_id) VALUES ($1, $2)`, serverID, last.ID)
		}
	}
	var serverOwner string
	e.db.QueryRow(ctx, `SELECT owner_id::text FROM servers WHERE id = $1`, serverID).Scan(&serverOwner)
	e.perms.InvalidateServer(serverID)
	if _, err := e.installer.Install(ctx, serverID, serverOwner, last.ID, Install{}); !errors.Is(err, ErrServerFull) {
		t.Errorf("o 26º: %v", err)
	}
	if snap, _ := e.perms.Snapshot(ctx, serverID); snap.IsMember(last.ID) {
		t.Error("recusado e mesmo assim entrou")
	}
}

// Instalações ao mesmo tempo não passam do limite.
func TestDBLimitesComPedidosJuntos(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	repo := NewRepository(e.db)
	var wg sync.WaitGroup
	for i := range 3 * MaxPerOwner {
		wg.Go(func() {
			id := uuid.NewString()
			_ = repo.Create(ctx, newBot{ID: id, OwnerID: e.owner, Username: fmt.Sprintf("j%d_%s", i, id[:8]), Name: "Junto", PublicKey: make([]byte, 32), PrivateKey: make([]byte, 64)})
		})
	}
	wg.Wait()
	if n := e.count(`SELECT count(*) FROM bots WHERE owner_id = $1`, e.owner); n != MaxPerOwner {
		t.Errorf("%d bots de um dono; quer %d", n, MaxPerOwner)
	}

	serverID := e.server(e.owner)
	var bots []Bot
	for range 3 {
		owner := e.user("outro")
		for range MaxPerOwner {
			bot, _ := e.bot(owner, "Bot", true)
			bots = append(bots, bot)
		}
	}
	e.installer.Events, e.installer.Audit = &quietEvents{}, quietAudit{}
	for _, bot := range bots {
		wg.Go(func() { _, _ = e.installer.Install(ctx, serverID, e.owner, bot.ID, Install{}) })
	}
	wg.Wait()
	if n := e.count(`SELECT count(*) FROM bot_installs WHERE server_id = $1`, serverID); n != MaxPerServer {
		t.Errorf("%d bots no servidor; quer %d", n, MaxPerServer)
	}
}

// quietEvents e quietAudit: sem guardar nada, para uso concorrente.
type quietEvents struct{}

func (*quietEvents) PublishRoleCreate(role.RoleEvent)         {}
func (*quietEvents) PublishRoleUpdate(role.RoleEvent)         {}
func (*quietEvents) PublishRoleDelete(role.DeleteEvent)       {}
func (*quietEvents) PublishMemberJoin(server.MemberJoinEvent) {}
func (*quietEvents) PublishPermissionsChanged(string)         {}

type quietAudit struct{}

func (quietAudit) Record(context.Context, audit.Event) {}

// Saiu e voltou quase junto: a limpeza da saída não leva o cargo novo. E, se o
// cargo sumir, instalar de novo o devolve.
func TestDBCargoPerdidoVolta(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	admin := e.user("admin")
	serverID := e.server(e.owner, admin)
	e.giveRole(serverID, e.owner, admin, manageAndSend)
	bot, _ := e.bot(e.owner, "Ajudante", true)
	item, err := e.installer.Install(ctx, serverID, e.owner, bot.ID, Install{Permissions: permission.SendMessages})
	if err != nil {
		t.Fatal(err)
	}
	if item.Bot.ServerCount != 1 {
		t.Errorf("server_count = %d; quer 1", item.Bot.ServerCount)
	}
	e.installer.MemberRemoved(ctx, serverID, bot.ID) // aviso atrasado de uma saída antiga
	if n := e.count(`SELECT count(*) FROM roles WHERE server_id = $1 AND bot_id = $2`, serverID, bot.ID); n != 1 {
		t.Fatal("a limpeza atrasada levou o cargo de quem está no servidor")
	}
	e.exec(`DELETE FROM roles WHERE server_id = $1 AND bot_id = $2`, serverID, bot.ID)
	e.perms.InvalidateServer(serverID)
	if _, err := e.installer.Install(ctx, serverID, admin, bot.ID, Install{Permissions: permission.BanMembers}); !errors.Is(err, ErrCannotGrant) {
		t.Errorf("recriar com permissão que não tem: %v", err)
	}
	item, err = e.installer.Install(ctx, serverID, admin, bot.ID, Install{Permissions: permission.SendMessages})
	if err != nil || item.RoleID == nil || item.Permissions != permission.SendMessages {
		t.Errorf("instalar de novo = %+v, %v", item, err)
	}
}
