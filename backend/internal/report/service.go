package report

import (
	"context"
	"strings"

	"gin-quickstart/backend/internal/audit"
	"gin-quickstart/backend/internal/permission"
)

type store interface {
	Create(ctx context.Context, in Report) (*Report, error)
	FindByID(ctx context.Context, id string) (*Report, error)
	ListByServer(ctx context.Context, serverID string, filter ListFilter) ([]Report, error)
	ListSalinha(ctx context.Context, filter ListFilter) ([]Report, error)
	CountOpenByServer(ctx context.Context, serverID string) (int, error)
	CountOpenSalinha(ctx context.Context) (int, error)
	Resolve(ctx context.Context, id string, status Status, actorID, note string) (*Report, error)
}

type MessageLookup interface {
	FindByID(ctx context.Context, id string) (*MessageData, error)
}

type ChannelLookup interface {
	FindChannelInfo(ctx context.Context, channelID string) (serverID, name string, err error)
}

type ConversationLookup interface {
	IsMember(ctx context.Context, conversationID, userID string) (bool, error)
}

type UserLookup interface {
	FindActivePublic(ctx context.Context, userID string) (*UserData, error)
}

type MemberProfileLookup interface {
	IsMember(ctx context.Context, serverID, userID string) (bool, error)
	ServerName(ctx context.Context, serverID string) (string, error)
	FindMemberSnapshot(ctx context.Context, serverID, userID string) (*MemberSnapshotData, error)
}

type PermissionChecker interface {
	CanInChannel(ctx context.Context, serverID, channelID, userID string, want int64) (bool, error)
	// AgeBlocked: o canal é 18+ e userID não confirmou a idade.
	AgeBlocked(ctx context.Context, channelID, userID string) bool
	HasServerPerm(ctx context.Context, serverID, userID string, want int64) (bool, error)
}

type AuditRecorder interface {
	Record(ctx context.Context, event audit.Event)
}

type Publisher interface {
	PublishServerReportsChanged(serverID string)
	PublishSalinhaReportsChanged(userIDs []string)
}

type Service struct {
	store          store
	messages       MessageLookup
	channels       ChannelLookup
	conversations  ConversationLookup
	users          UserLookup
	memberProfiles MemberProfileLookup
	perms          PermissionChecker
	audit          AuditRecorder
	pub            Publisher
	tech           map[string]bool
	techIDs        []string
}

func NewService(
	store store,
	messages MessageLookup,
	channels ChannelLookup,
	conversations ConversationLookup,
	users UserLookup,
	memberProfiles MemberProfileLookup,
	perms PermissionChecker,
	audit AuditRecorder,
	pub Publisher,
	techIDs []string,
) *Service {
	tech := make(map[string]bool, len(techIDs))
	cleaned := make([]string, 0, len(techIDs))
	for _, id := range techIDs {
		id = strings.TrimSpace(id)
		if id == "" || tech[id] {
			continue
		}
		tech[id] = true
		cleaned = append(cleaned, id)
	}
	return &Service{
		store:          store,
		messages:       messages,
		channels:       channels,
		conversations:  conversations,
		users:          users,
		memberProfiles: memberProfiles,
		perms:          perms,
		audit:          audit,
		pub:            pub,
		tech:           tech,
		techIDs:        cleaned,
	}
}

// Create valida, congela o snapshot da evidência e envia para a fila escolhida.
func (s *Service) Create(ctx context.Context, reporterID string, in CreateInput) (*Report, error) {
	if err := in.Validate(); err != nil {
		return nil, err
	}
	var rec Report
	var err error
	if in.TargetType == TargetMessage {
		rec, err = s.prepareMessageReport(ctx, reporterID, in)
	} else {
		rec, err = s.prepareProfileReport(ctx, reporterID, in)
	}
	if err != nil {
		return nil, err
	}
	created, err := s.store.Create(ctx, rec)
	if err != nil {
		return nil, err
	}
	s.notifyCreated(created)
	return created, nil
}

// ListServer lista denúncias do servidor para quem tem permission.Administrator.
func (s *Service) ListServer(ctx context.Context, actorID, serverID string, filter ListFilter) ([]Report, error) {
	if err := s.requireServerAdmin(ctx, serverID, actorID); err != nil {
		return nil, err
	}
	reports, err := s.store.ListByServer(ctx, serverID, filter)
	if err != nil {
		return nil, err
	}
	for i := range reports {
		s.hideAdultEvidence(ctx, actorID, &reports[i])
	}
	return reports, nil
}

// OpenCountServer devolve o número de denúncias abertas no servidor.
func (s *Service) OpenCountServer(ctx context.Context, actorID, serverID string) (int, error) {
	if err := s.requireServerAdmin(ctx, serverID, actorID); err != nil {
		return 0, err
	}
	return s.store.CountOpenByServer(ctx, serverID)
}

// ResolveServer finaliza uma denúncia do servidor e registra na auditoria.
func (s *Service) ResolveServer(ctx context.Context, actorID, serverID, reportID string, in ResolveInput) (*Report, error) {
	if err := in.Validate(); err != nil {
		return nil, err
	}
	if err := s.requireServerAdmin(ctx, serverID, actorID); err != nil {
		return nil, err
	}
	existing, err := s.store.FindByID(ctx, reportID)
	if err != nil {
		return nil, err
	}
	if existing.Destination != DestServer || existing.ServerID == nil || *existing.ServerID != serverID {
		return nil, ErrNotFound
	}
	updated, err := s.store.Resolve(ctx, reportID, in.Action, actorID, in.Note)
	if err != nil {
		return nil, err
	}
	s.recordAudit(ctx, serverID, actorID, updated, in.Note)
	if s.pub != nil {
		s.pub.PublishServerReportsChanged(serverID)
	}
	s.hideAdultEvidence(ctx, actorID, updated)
	return updated, nil
}

// SalinhaSummary informa se a pessoa é do time tech e quantas denúncias estão abertas.
func (s *Service) SalinhaSummary(ctx context.Context, actorID string) (SalinhaSummary, error) {
	if !s.tech[actorID] {
		return SalinhaSummary{}, nil
	}
	count, err := s.store.CountOpenSalinha(ctx)
	if err != nil {
		return SalinhaSummary{}, err
	}
	return SalinhaSummary{CanManage: true, OpenCount: count}, nil
}

// ListSalinha lista as denúncias da fila da Salinha para o time tech.
func (s *Service) ListSalinha(ctx context.Context, actorID string, filter ListFilter) ([]Report, error) {
	if !s.tech[actorID] {
		return nil, ErrForbidden
	}
	return s.store.ListSalinha(ctx, filter)
}

// ResolveSalinha finaliza uma denúncia destinada à Salinha.
func (s *Service) ResolveSalinha(ctx context.Context, actorID, reportID string, in ResolveInput) (*Report, error) {
	if !s.tech[actorID] {
		return nil, ErrForbidden
	}
	if err := in.Validate(); err != nil {
		return nil, err
	}
	existing, err := s.store.FindByID(ctx, reportID)
	if err != nil {
		return nil, err
	}
	if existing.Destination != DestSalinha {
		return nil, ErrNotFound
	}
	updated, err := s.store.Resolve(ctx, reportID, in.Action, actorID, in.Note)
	if err != nil {
		return nil, err
	}
	if s.pub != nil && len(s.techIDs) > 0 {
		s.pub.PublishSalinhaReportsChanged(s.techIDs)
	}
	return updated, nil
}

func (s *Service) requireServerAdmin(ctx context.Context, serverID, actorID string) error {
	ok, err := s.perms.HasServerPerm(ctx, serverID, actorID, permission.Administrator)
	if err != nil {
		return err
	}
	if !ok {
		return ErrForbidden
	}
	return nil
}

func (s *Service) notifyCreated(rep *Report) {
	if s.pub == nil || rep == nil {
		return
	}
	if rep.Destination == DestServer && rep.ServerID != nil {
		s.pub.PublishServerReportsChanged(*rep.ServerID)
	} else if rep.Destination == DestSalinha && len(s.techIDs) > 0 {
		s.pub.PublishSalinhaReportsChanged(s.techIDs)
	}
}

func (s *Service) recordAudit(ctx context.Context, serverID, actorID string, rep *Report, note string) {
	if s.audit == nil || rep == nil {
		return
	}
	action := audit.ReportResolve
	if rep.Status == StatusDismissed {
		action = audit.ReportDismiss
	}
	targetType, targetID := audit.TargetReport, rep.ID
	if rep.ReportedUserID != nil {
		targetType = audit.TargetMember
		targetID = *rep.ReportedUserID
	}
	s.audit.Record(ctx, audit.Event{
		ServerID:   serverID,
		ActorID:    actorID,
		Action:     action,
		TargetType: targetType,
		TargetID:   targetID,
		Changes: []audit.Change{
			{Field: "target_type", After: string(rep.TargetType)},
			{Field: "category", After: rep.Category},
		},
		Reason: note,
	})
}
