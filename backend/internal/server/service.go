package server

import (
	"context"
	"errors"

	"gin-quickstart/backend/internal/bot"

	"github.com/google/uuid"
)

var (
	ErrOnlyOwnerBot     = errors.New("só o dono do servidor pode remover ou adicionar o Maestro")
	ErrInviteNotFound   = errors.New("invite not found")
	ErrNotInvitee       = errors.New("you are not the invitee")
	ErrInviteNotPending = errors.New("invite is not pending")
	ErrAlreadyMember    = errors.New("you are already a member of this server")
	ErrInvalidCode      = errors.New("código de convite inválido")
	ErrNotServerMember  = errors.New("you are not a member of this server")
	ErrBanned           = errors.New("você foi banido deste servidor")
)

// RoleDefaults cria os cargos fixos (@everyone e Bots) de um servidor novo.
type RoleDefaults interface {
	CreateDefaults(ctx context.Context, serverID string) error
}

type EventPublisher interface {
	PublishServerUpdate(event UpdateEvent)
	PublishServerDelete(event DeleteEvent)
	PublishMemberJoin(event MemberJoinEvent)
	// PublishMemberArrived conta aos bots de quem entrou calado e decidiu ficar.
	PublishMemberArrived(event MemberJoinEvent)
	PublishMemberLeave(event MemberLeaveEvent)
	PublishMemberUpdate(event MemberJoinEvent)
}

type Service struct {
	repository   *Repository
	publisher    EventPublisher
	roles        RoleDefaults
	presence     PresenceLookup
	previews     *previewCache
	audit        AuditRecorder
	links        InviteLinks
	joinStep     JoinStep
	perms        PermissionCache
	revalidate   func(serverID string)
	suspensions  suspensionStore
	enterChecks  enterCheckStore
	inviteRevoke inviteRevokeStore

	// Chamados quando o Maestro é removido de um servidor (fecha o player dele).
	onMusicBotDisabled []func(serverID string)
	// Chamados quando um usuário novo entra no servidor (posta boas-vindas no canal "avisos").
	onMemberJoined []func(ctx context.Context, serverID string, member ServerMember)
}

func ServerService(repository *Repository, publisher EventPublisher, roles RoleDefaults) *Service {
	return &Service{
		repository: repository,
		publisher:  publisher,
		roles:      roles,
		previews:   newPreviewCache(invitePreviewTTL, invitePreviewMaxKeys),
	}
}

func (s *Service) Create(
	ctx context.Context,
	server *Server,
) error {
	if server.Name == "" {
		return errors.New("name is required")
	}

	if server.OwnerID == "" {
		return errors.New("owner_id is required")
	}

	server.ID = uuid.New().String()

	if err := s.repository.Create(ctx, server); err != nil {
		return err
	}

	if s.roles != nil {
		if err := s.roles.CreateDefaults(ctx, server.ID); err != nil {
			return err
		}
	}

	member := &ServerMember{}
	if err := s.repository.AddingUserServer(ctx, server, member, server.OwnerID, "member"); err != nil {
		return err
	}

	fullMember, err := s.repository.FindMemberByUserID(ctx, server.ID, server.OwnerID)
	if err == nil && s.publisher != nil {
		s.publisher.PublishMemberJoin(MemberJoinEvent{
			ServerID: server.ID,
			Member:   *fullMember,
		})
	}

	// Todo servidor nasce com o Maestro (o dono pode remover depois).
	if err := s.repository.AddMemberIfMissing(ctx, server.ID, bot.UserID, "member"); err != nil {
		return err
	}
	if botMember, err := s.repository.FindMemberByUserID(ctx, server.ID, bot.UserID); err == nil && s.publisher != nil {
		s.publisher.PublishMemberJoin(MemberJoinEvent{ServerID: server.ID, Member: *botMember})
	}

	return nil
}

// NotifyMemberJoined dispara o hook de entrada para userID no servidor (ex.: dono na criação).
func (s *Service) NotifyMemberJoined(ctx context.Context, serverID, userID string) {
	if s.repository == nil || len(s.onMemberJoined) == 0 {
		return
	}
	if fullMember, err := s.repository.FindMemberByUserID(ctx, serverID, userID); err == nil {
		s.notifyMemberJoined(ctx, serverID, *fullMember)
	}
}

// SetMusicBot remove (enabled=false) ou readiciona o Maestro. Só o dono.
func (s *Service) SetMusicBot(ctx context.Context, serverID, actorID string, enabled bool) error {
	srv, err := s.repository.FindByID(ctx, serverID)
	if err != nil {
		return err
	}
	if srv.OwnerID != actorID {
		return ErrOnlyOwnerBot
	}
	if !enabled {
		if err := s.repository.RemoveMember(ctx, serverID, bot.UserID); err != nil {
			return err
		}
		if s.publisher != nil {
			s.publisher.PublishMemberLeave(MemberLeaveEvent{ServerID: serverID, UserID: bot.UserID})
		}
		s.notifyMusicBotDisabled(serverID)
		return nil
	}
	if err := s.repository.AddMemberIfMissing(ctx, serverID, bot.UserID, "member"); err != nil {
		return err
	}
	if m, err := s.repository.FindMemberByUserID(ctx, serverID, bot.UserID); err == nil && s.publisher != nil {
		s.publisher.PublishMemberJoin(MemberJoinEvent{ServerID: serverID, Member: *m})
	}
	return nil
}

func (s *Service) FindByID(ctx context.Context, id string) (*Server, error) {
	return s.repository.FindByID(ctx, id)
}

// SetPrimaryChannel troca o canal principal e avisa o servidor.
func (s *Service) SetPrimaryChannel(ctx context.Context, serverID string, channelID string) (*Server, error) {
	if err := s.repository.SetPrimaryChannel(ctx, serverID, channelID); err != nil {
		return nil, err
	}

	updated, err := s.repository.FindByID(ctx, serverID)
	if err != nil {
		return nil, err
	}

	if s.publisher != nil {
		s.publisher.PublishServerUpdate(UpdateEvent{
			ServerID: updated.ID,
			Server:   *updated,
		})
	}

	return updated, nil
}

func (s *Service) Update(ctx context.Context, id string, name string, iconURL *string) (*Server, error) {
	if name == "" {
		return nil, errors.New("name is required")
	}

	srv, err := s.repository.FindByID(ctx, id)
	if err != nil {
		return nil, errors.New("server not found")
	}

	icon := srv.IconURL
	if iconURL != nil {
		icon = *iconURL
	}
	if err := s.repository.Update(ctx, id, name, icon); err != nil {
		return nil, err
	}

	updated, err := s.repository.FindByID(ctx, id)
	if err != nil {
		return nil, err
	}

	if s.publisher != nil {
		s.publisher.PublishServerUpdate(UpdateEvent{
			ServerID: srv.ID,
			Server:   *updated,
		})
	}

	return updated, nil
}

// SetIcon troca o ícone (nil tira), avisa os membros com server:update e
// devolve o ícone antigo para quem chama apagar o arquivo.
func (s *Service) SetIcon(ctx context.Context, id string, url *string) (*Server, *string, error) {
	old, err := s.repository.SetIcon(ctx, id, url)
	if err != nil {
		return nil, nil, errors.New("server not found")
	}
	updated, err := s.repository.FindByID(ctx, id)
	if err != nil {
		return nil, nil, err
	}
	if s.publisher != nil {
		s.publisher.PublishServerUpdate(UpdateEvent{ServerID: updated.ID, Server: *updated})
	}
	return updated, old, nil
}

func (s *Service) Delete(ctx context.Context, id string) error {
	store := s.suspensionStore()
	srv, err := store.FindByID(ctx, id)
	if err != nil {
		return errors.New("server not found")
	}
	var memberIDs []string
	if srv.SuspendedAt != nil {
		memberIDs, _ = store.ListMemberIDs(ctx, id)
	}
	if err := store.Delete(ctx, id); err != nil {
		return err
	}
	s.previews.forgetServer(id)
	s.publishDelete(srv, memberIDs)
	return nil
}

func (s *Service) ListByUserID(ctx context.Context, userID string) ([]Server, error) {
	return s.repository.ListByUserID(ctx, userID)
}

func (s *Service) ListMembers(ctx context.Context, serverID string) ([]ServerMember, error) {
	return s.repository.ListMembers(ctx, serverID)
}

func (s *Service) IsMember(ctx context.Context, serverID string, userID string) (bool, error) {
	return s.repository.IsMember(ctx, serverID, userID)
}

// CanDirectMessage: DM é liberada entre amigos ou entre quem divide um
// servidor (como no Discord). Aqui só a parte do servidor.
func (s *Service) SharesServer(ctx context.Context, userA string, userB string) (bool, error) {
	return s.repository.SharesServer(ctx, userA, userB)
}

func (s *Service) MutualServers(ctx context.Context, userA string, userB string) ([]MutualServer, error) {
	return s.repository.MutualServers(ctx, userA, userB)
}
