package botapp

import (
	"context"
	"log"

	"gin-quickstart/backend/internal/audit"
	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/role"
	"gin-quickstart/backend/internal/server"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

type installStore interface {
	SetInstall(ctx context.Context, serverID, botID, actorID string, reads bool) error
	Installed(ctx context.Context, serverID string) ([]Installed, error)
	MemberServers(ctx context.Context, userID, botID string) ([]Target, error)
	Servers(ctx context.Context, botID string) ([]BotServer, error)
}

// Permissions lê e esquece as permissões do servidor (permission.Service).
type Permissions interface {
	Snapshot(ctx context.Context, serverID string) (*permission.Snapshot, error)
	InvalidateServer(serverID string)
}

// Members põe o bot no servidor (server.Service).
type Members interface {
	AdmitBot(ctx context.Context, serverID, botID string, step server.JoinStep) (*server.ServerMember, error)
}

// Remover tira o bot do servidor (server.Moderation).
type Remover interface {
	RemoveBot(ctx context.Context, serverID, actorID, botID string) error
}

// Roles cuida do cargo próprio do bot (role.Repository).
type Roles interface {
	CreateForBot(ctx context.Context, tx pgx.Tx, serverID, botID, name string, perms int64) (role.Role, error)
	RestoreForBot(ctx context.Context, serverID, botID, name string, perms int64) (role.Role, error)
	DropOverwrites(ctx context.Context, roleID string) error
	DeleteForBot(ctx context.Context, serverID, botID string) (string, error)
	Update(ctx context.Context, r *role.Role) error
}

// Events avisa os apps do servidor (websocket.Hub).
type Events interface {
	PublishRoleCreate(event role.RoleEvent)
	PublishRoleUpdate(event role.RoleEvent)
	PublishRoleDelete(event role.DeleteEvent)
	PublishMemberJoin(event server.MemberJoinEvent)
	PublishPermissionsChanged(serverID string)
}

type AuditRecorder interface {
	Record(ctx context.Context, e audit.Event)
}

type InstallDeps struct {
	Bots    *Service
	Store   installStore
	Perms   Permissions
	Members Members
	Remover Remover
	Roles   Roles
	Events  Events
	Audit   AuditRecorder
}

// Installer põe e tira bots dos servidores.
type Installer struct {
	InstallDeps
	onInstalled func(botID string)
}

// OnInstalled roda depois que um bot entra num servidor. Só no boot.
func (i *Installer) OnInstalled(fn func(botID string)) { i.onInstalled = fn }

func NewInstaller(deps InstallDeps) *Installer {
	i := &Installer{InstallDeps: deps, onInstalled: func(string) {}}
	deps.Bots.leaving = i.leaving
	return i
}

// Install é o que quem instala aceitou. ReadsMessages ausente ou falso: o bot
// fica sem ler, mesmo que peça.
type Install struct {
	Permissions   int64 `json:"permissions"`
	ReadsMessages bool  `json:"reads_messages"`
}

// manager: a pessoa é membro e tem Gerenciar servidor.
func (i *Installer) manager(ctx context.Context, serverID, actorID string) (*permission.Snapshot, error) {
	if uuid.Validate(serverID) != nil {
		return nil, permission.ErrNotMember
	}
	snap, err := i.Perms.Snapshot(ctx, serverID)
	if err != nil {
		return nil, err
	}
	if !snap.IsMember(actorID) {
		return nil, permission.ErrNotMember
	}
	if !permission.Has(snap.Server(actorID), permission.ManageServer) {
		return nil, permission.ErrMissingPermission
	}
	return snap, nil
}

func (i *Installer) List(ctx context.Context, serverID, actorID string) ([]Installed, error) {
	if _, err := i.manager(ctx, serverID, actorID); err != nil {
		return nil, err
	}
	return i.Store.Installed(ctx, serverID)
}

// Install põe o bot no servidor com um cargo próprio ou, se ele já está lá, grava
// o aceite novo. As permissões não passam das de quem instala.
func (i *Installer) Install(ctx context.Context, serverID, actorID, botID string, in Install) (*Installed, error) {
	snap, err := i.manager(ctx, serverID, actorID)
	if err != nil {
		return nil, err
	}
	bot, err := i.wanted(ctx, snap, actorID, botID)
	if err != nil {
		return nil, err
	}
	in.Permissions = permission.Normalize(in.Permissions)
	in.ReadsMessages = in.ReadsMessages && bot.ReadsMessages
	if snap.IsMember(bot.ID) {
		err = i.reinstall(ctx, snap, actorID, bot, in)
	} else {
		err = i.admit(ctx, snap, actorID, bot, in)
	}
	if err != nil {
		return nil, err
	}
	i.Bots.Access.Forget(bot.ID)
	return i.installed(ctx, serverID, bot.ID)
}

// wanted: o bot que já está no servidor, seja de quem for (quem gerencia muda o
// que ele pode e o que ele lê), ou um que a pessoa pode pôr.
func (i *Installer) wanted(ctx context.Context, snap *permission.Snapshot, actorID, botID string) (Bot, error) {
	if snap.IsMember(botID) {
		return i.Bots.find(ctx, botID)
	}
	return i.installable(ctx, actorID, botID)
}

// installable: público, ou privado do próprio dono; suspenso não entra.
func (i *Installer) installable(ctx context.Context, actorID, botID string) (Bot, error) {
	bot, err := i.Bots.find(ctx, botID)
	if err != nil {
		return Bot{}, err
	}
	if bot.Suspended || (bot.Visibility != VisibilityPublic && !bot.ownedBy(actorID)) {
		return Bot{}, ErrNotFound
	}
	return bot, nil
}

func (i *Installer) admit(ctx context.Context, snap *permission.Snapshot, actorID string, bot Bot, in Install) error {
	if !permission.CanGrant(snap.Server(actorID), in.Permissions) {
		return ErrCannotGrant
	}
	var created role.Role
	member, err := i.Members.AdmitBot(ctx, snap.ServerID, bot.ID, func(ctx context.Context, tx pgx.Tx, serverID, botID string) error {
		if err := lockServer(ctx, tx, serverID); err != nil {
			return err
		}
		if err := insertInstall(ctx, tx, serverID, botID, actorID, in.ReadsMessages); err != nil {
			return err
		}
		var err error
		created, err = i.Roles.CreateForBot(ctx, tx, serverID, botID, bot.Name, in.Permissions)
		return err
	})
	if err != nil {
		return err
	}
	i.Perms.InvalidateServer(snap.ServerID)
	i.Audit.Record(ctx, audit.Event{
		ServerID: snap.ServerID, ActorID: actorID, Action: audit.BotAdd, TargetType: audit.TargetMember, TargetID: bot.ID, TargetName: bot.Name,
	})
	i.Events.PublishRoleCreate(role.RoleEvent{ServerID: snap.ServerID, Role: created})
	i.Events.PublishMemberJoin(server.MemberJoinEvent{ServerID: snap.ServerID, Member: *member})
	i.onInstalled(bot.ID)
	i.Events.PublishPermissionsChanged(snap.ServerID)
	return nil
}

// reinstall: o bot já está no servidor. Mexer nas permissões segue a regra de
// editar cargo: só bits que a pessoa tem, num cargo abaixo do dela. Se o cargo
// sumiu, nasce outro.
func (i *Installer) reinstall(ctx context.Context, snap *permission.Snapshot, actorID string, bot Bot, in Install) error {
	current, exists := roleOf(snap, bot.ID)
	changes := !exists || current.Permissions != in.Permissions
	if err := checkPermissionChange(snap, actorID, current, in.Permissions, changes && exists); err != nil {
		return err
	}
	if err := i.Store.SetInstall(ctx, snap.ServerID, bot.ID, actorID, in.ReadsMessages); err != nil || !changes {
		return err
	}
	if !exists {
		return i.restoreRole(ctx, snap.ServerID, bot, in.Permissions)
	}
	return i.changePermissions(ctx, snap.ServerID, actorID, current, in.Permissions)
}

// checkPermissionChange: current é o cargo do bot (sem nenhuma permissão, se sumiu).
func checkPermissionChange(snap *permission.Snapshot, actorID string, current role.Role, next int64, editsRole bool) error {
	if editsRole && !snap.CanManageRole(actorID, current) {
		return ErrRoleHierarchy
	}
	if !permission.CanGrant(snap.Server(actorID), current.Permissions^next) {
		return ErrCannotGrant
	}
	return nil
}

func (i *Installer) restoreRole(ctx context.Context, serverID string, bot Bot, perms int64) error {
	created, err := i.Roles.RestoreForBot(ctx, serverID, bot.ID, bot.Name, perms)
	if err != nil {
		return err
	}
	i.Perms.InvalidateServer(serverID)
	i.Events.PublishRoleCreate(role.RoleEvent{ServerID: serverID, Role: created})
	i.Events.PublishPermissionsChanged(serverID)
	return nil
}

func (i *Installer) changePermissions(ctx context.Context, serverID, actorID string, current role.Role, perms int64) error {
	before := current.Permissions
	current.Permissions = perms
	if err := i.Roles.Update(ctx, &current); err != nil {
		return err
	}
	i.Perms.InvalidateServer(serverID)
	i.Audit.Record(ctx, audit.Event{
		ServerID: serverID, ActorID: actorID, Action: audit.RoleUpdate, TargetType: audit.TargetRole, TargetID: current.ID, TargetName: current.Name,
		Changes: audit.Diff(nil, "permissions", before, perms),
	})
	i.Events.PublishRoleUpdate(role.RoleEvent{ServerID: serverID, Role: current})
	i.Events.PublishPermissionsChanged(serverID)
	return nil
}

func roleOf(snap *permission.Snapshot, botID string) (role.Role, bool) {
	for _, r := range snap.Roles {
		if r.BotID != nil && *r.BotID == botID {
			return r, true
		}
	}
	return role.Role{}, false
}

func (i *Installer) installed(ctx context.Context, serverID, botID string) (*Installed, error) {
	list, err := i.Store.Installed(ctx, serverID)
	if err != nil {
		return nil, err
	}
	for _, item := range list {
		if item.Bot.ID == botID {
			return &item, nil
		}
	}
	return nil, ErrNotFound
}

// Uninstall tira o bot do servidor.
func (i *Installer) Uninstall(ctx context.Context, serverID, actorID, botID string) error {
	if _, err := i.manager(ctx, serverID, actorID); err != nil {
		return err
	}
	if _, err := i.installed(ctx, serverID, botID); err != nil {
		return err
	}
	return i.Remover.RemoveBot(ctx, serverID, actorID, botID)
}

// MemberRemoved: alguém saiu, foi expulso ou banido. Se era um bot, o cargo dele
// sai junto.
func (i *Installer) MemberRemoved(ctx context.Context, serverID, userID string) {
	roleID, err := i.Roles.DeleteForBot(ctx, serverID, userID)
	if err != nil {
		log.Printf("[botapp] cargo de %s no servidor %s: %v", userID, serverID, err)
		return
	}
	if roleID == "" {
		return
	}
	i.Bots.Access.Forget(userID)
	i.roleGone(ctx, serverID, roleID)
}

// leaving: os cargos somem do banco com o bot; os apps e o cache precisam saber.
func (i *Installer) leaving(ctx context.Context, botID string) (left func()) {
	servers, err := i.Store.Servers(ctx, botID)
	if err != nil {
		log.Printf("[botapp] servidores de %s: %v", botID, err)
	}
	return func() {
		for _, s := range servers {
			if s.roleID != "" {
				i.roleGone(ctx, s.ID, s.roleID)
			}
		}
	}
}

// roleGone limpa o que apontava para o cargo e avisa o servidor.
func (i *Installer) roleGone(ctx context.Context, serverID, roleID string) {
	if err := i.Roles.DropOverwrites(ctx, roleID); err != nil {
		log.Printf("[botapp] permissões do cargo %s nos canais: %v", roleID, err)
	}
	i.Perms.InvalidateServer(serverID)
	i.Events.PublishRoleDelete(role.DeleteEvent{ServerID: serverID, RoleID: roleID})
}
