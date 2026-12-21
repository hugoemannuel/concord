package boasvindas

import (
	"context"

	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/role"
)

// store é o que o Service usa do Repository (nos testes, um fake em memória).
type store interface {
	Config(ctx context.Context, serverID string) (Config, error)
	SaveConfig(ctx context.Context, serverID string, cfg Config, askAgain bool) (old Config, err error)
	Member(ctx context.Context, serverID, userID string) (*Member, error)
	Accept(ctx context.Context, serverID, userID string, version int) (bool, error)
	SaveAnswers(ctx context.Context, serverID, userID string, answers Answers, done bool, change roleChange) (RoleResult, error)
	EventRoles(ctx context.Context, roleIDs []string) (map[string]bool, error)
	Warn(ctx context.Context, serverID, userID string) (bool, error)
}

// PermissionSource: as permissões do servidor (permission.Service).
type PermissionSource interface {
	Snapshot(ctx context.Context, serverID string) (*permission.Snapshot, error)
}

// Publisher avisa em tempo real (websocket.Hub).
type Publisher interface {
	// PublishBoasVindasConfig: o dono mudou as boas-vindas (todo o servidor relê).
	PublishBoasVindasConfig(serverID string)
	// PublishBoasVindasMember: a pessoa avançou (os outros aparelhos dela releem).
	PublishBoasVindasMember(serverID, userID string)
	PublishMemberRoles(event role.MemberRolesEvent)
	// PublishMemberAccessChanged: o que esta pessoa vê no servidor mudou.
	PublishMemberAccessChanged(serverID, userID string)
	PublishPermissionsChanged(serverID string)
}

type Service struct {
	store store
	perms PermissionSource
	pub   Publisher
	audit AuditRecorder
	warn  warner
}

func NewService(st store, perms PermissionSource, pub Publisher) *Service {
	return &Service{store: st, perms: perms, pub: pub}
}

// memberSnapshot: as permissões do servidor, se userID é membro dele.
func (s *Service) memberSnapshot(ctx context.Context, serverID, userID string) (*permission.Snapshot, error) {
	snap, err := s.perms.Snapshot(ctx, serverID)
	if err != nil {
		return nil, err
	}
	if !snap.IsMember(userID) {
		return nil, ErrNotMember
	}
	return snap, nil
}

// roleRules junta o snapshot aos cargos que mexem nos eventos.
func (s *Service) roleRules(ctx context.Context, snap *permission.Snapshot, cfg Config) (roleRules, error) {
	events, err := s.store.EventRoles(ctx, cfg.roleIDs())
	return roleRules{snap: snap, events: events}, err
}

// --- o dono monta ---

// AdminConfig: a configuração para quem gerencia o servidor (o handler confere
// Gerenciar servidor).
func (s *Service) AdminConfig(ctx context.Context, serverID string) (AdminView, error) {
	snap, err := s.perms.Snapshot(ctx, serverID)
	if err != nil {
		return AdminView{}, err
	}
	cfg, err := s.store.Config(ctx, serverID)
	if err != nil {
		return AdminView{}, err
	}
	return s.adminView(ctx, snap, cfg)
}

func (s *Service) adminView(ctx context.Context, snap *permission.Snapshot, cfg Config) (AdminView, error) {
	(roleRules{snap: snap}).dropMissing(cfg)
	rules, err := s.roleRules(ctx, snap, cfg)
	if err != nil {
		return AdminView{}, err
	}
	cfg.ChannelIDs = keepChannels(cfg.ChannelIDs, func(id string) bool { _, ok := snap.Channels[id]; return ok })
	return AdminView{Config: cfg, RoleProblems: rules.problems(cfg)}, nil
}

// Save grava o que o dono montou.
func (s *Service) Save(ctx context.Context, serverID, actorID string, in Input) (AdminView, error) {
	snap, err := s.memberSnapshot(ctx, serverID, actorID)
	if err != nil {
		return AdminView{}, err
	}
	old, err := s.store.Config(ctx, serverID)
	if err != nil {
		return AdminView{}, err
	}
	cfg, err := s.prepare(ctx, snap, in, old, actorID)
	if err != nil {
		return AdminView{}, err
	}
	askAgain := in.AskAgain && cfg.Enabled && len(cfg.Rules) > 0
	if old, err = s.store.SaveConfig(ctx, serverID, cfg, askAgain); err != nil {
		return AdminView{}, err
	}
	s.recordConfig(ctx, snap, actorID, old, cfg, askAgain)
	s.pub.PublishBoasVindasConfig(serverID)
	if askAgain || gates(old) != gates(cfg) {
		s.pub.PublishPermissionsChanged(serverID)
	}
	return s.AdminConfig(ctx, serverID)
}

// prepare confere o pedido: textos e limites, canais que existem e cargos que
// quem salva pode pôr.
func (s *Service) prepare(ctx context.Context, snap *permission.Snapshot, in Input, old Config, actorID string) (Config, error) {
	cfg, err := normalize(in)
	if err != nil {
		return cfg, err
	}
	cfg.ChannelIDs = keepChannels(cfg.ChannelIDs, func(id string) bool { _, ok := snap.Channels[id]; return ok })
	(roleRules{snap: snap}).dropMissing(cfg)
	rules, err := s.roleRules(ctx, snap, cfg)
	if err != nil {
		return cfg, err
	}
	cfg.RoleSetters, err = rules.assign(cfg, old.RoleSetters, actorID)
	return cfg, err
}

// gates: esta configuração barra quem não aceitou.
func gates(c Config) bool { return c.Enabled && len(c.Rules) > 0 }

func keepChannels(ids []string, keep func(string) bool) []string {
	kept := []string{}
	for _, id := range ids {
		if keep(id) {
			kept = append(kept, id)
		}
	}
	return kept
}

// --- a pessoa responde ---

// View: o que o membro vê e onde ele parou.
func (s *Service) View(ctx context.Context, serverID, userID string) (View, error) {
	snap, err := s.memberSnapshot(ctx, serverID, userID)
	if err != nil {
		return View{}, err
	}
	cfg, err := s.store.Config(ctx, serverID)
	if err != nil || !cfg.Enabled {
		return emptyView(), err
	}
	member, err := s.store.Member(ctx, serverID, userID)
	if err != nil {
		return emptyView(), err
	}
	return viewOf(cfg, member, snap, userID), nil
}

// Accept: a pessoa aceitou a versão das regras que leu.
func (s *Service) Accept(ctx context.Context, serverID, userID string, version int) (View, error) {
	if _, err := s.enabledConfig(ctx, serverID, userID); err != nil {
		return View{}, err
	}
	ok, err := s.store.Accept(ctx, serverID, userID, version)
	if err != nil {
		return View{}, err
	}
	if !ok {
		return View{}, ErrRulesChanged
	}
	s.pub.PublishBoasVindasMember(serverID, userID)
	return s.View(ctx, serverID, userID)
}

// Answer grava as respostas e acerta os cargos que a pessoa ganha por elas.
func (s *Service) Answer(ctx context.Context, serverID, userID string, raw Answers, done bool) (View, error) {
	cfg, err := s.enabledConfig(ctx, serverID, userID)
	if err != nil {
		return View{}, err
	}
	snap, err := s.memberSnapshot(ctx, serverID, userID)
	if err != nil {
		return View{}, err
	}
	if snap.RulesPending(userID) {
		return View{}, permission.ErrRulesPending
	}
	answers, err := checkAnswers(cfg, raw, done)
	if err != nil {
		return View{}, err
	}
	rules, err := s.roleRules(ctx, snap, cfg)
	if err != nil {
		return View{}, err
	}
	res, err := s.store.SaveAnswers(ctx, serverID, userID, answers, done, rolesFor(cfg, answers, rules))
	if err != nil {
		return View{}, err
	}
	s.announce(ctx, snap, userID, res)
	return s.View(ctx, serverID, userID)
}

// enabledConfig: a configuração, se está ligada e userID é membro.
func (s *Service) enabledConfig(ctx context.Context, serverID, userID string) (Config, error) {
	if _, err := s.memberSnapshot(ctx, serverID, userID); err != nil {
		return Config{}, err
	}
	cfg, err := s.store.Config(ctx, serverID)
	if err == nil && !cfg.Enabled {
		err = ErrDisabled
	}
	return cfg, err
}

// announce avisa os aparelhos da pessoa e, se os cargos mudaram, o servidor.
func (s *Service) announce(ctx context.Context, snap *permission.Snapshot, userID string, res RoleResult) {
	if res.changed() {
		s.pub.PublishMemberRoles(role.MemberRolesEvent{ServerID: snap.ServerID, UserID: userID, RoleIDs: res.RoleIDs})
		s.pub.PublishMemberAccessChanged(snap.ServerID, userID)
		s.recordRoles(ctx, snap, userID, res)
	}
	s.pub.PublishBoasVindasMember(snap.ServerID, userID)
}
