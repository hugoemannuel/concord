package permission

import (
	"sort"
	"time"
)

// ChannelInfo: o que o cálculo precisa de um canal.
type ChannelInfo struct {
	ID         string
	Type       string
	Overwrites []Overwrite
	// CategoryID: categoria onde o canal está ("" = solto no topo da lista).
	CategoryID string
	// AgeRestricted: canal 18+ (ver age.go).
	AgeRestricted bool
}

// Snapshot é o estado de permissões de um servidor inteiro (cargos, quem tem
// qual cargo e as sobrescritas dos canais), lido de uma vez. Com ele dá para
// responder "fulano vê este canal?" para todos os membros sem ir ao banco de
// novo — é o que o WebSocket usa para filtrar quem recebe cada evento.
type Snapshot struct {
	ServerID string
	OwnerID  string
	Everyone Role
	Roles    map[string]Role
	// MemberRoles: userID -> ids dos cargos (sem o @everyone). Estar no mapa
	// é ser membro.
	MemberRoles map[string][]string
	Channels    map[string]ChannelInfo
	Categories  map[string]CategoryInfo
	// topics: os tópicos já conhecidos (topic.go); não são lidos com o snapshot.
	topics *topicIndex
	// Unaccepted: quem ainda não aceitou as regras do servidor (rules_gate.go).
	Unaccepted map[string]bool
	// Adults: quem confirmou ter 18 anos -> a partir de quando vale (age.go).
	// Vazio nos servidores sem canal 18+.
	Adults map[string]time.Time
	// Suspended: o servidor foi suspenso pela equipe da Salinha (ADR 0154).
	Suspended bool
}

// NewSnapshot monta um snapshot à mão (testes e fakes): o @everyone tem id
// "everyone" e as permissões dadas.
func NewSnapshot(serverID, ownerID string, everyonePerms int64) *Snapshot {
	everyone := Role{ID: "everyone", ServerID: serverID, Name: EveryoneName, Permissions: everyonePerms, IsDefault: true}
	return &Snapshot{
		ServerID:    serverID,
		OwnerID:     ownerID,
		Everyone:    everyone,
		Roles:       map[string]Role{everyone.ID: everyone},
		MemberRoles: map[string][]string{},
		Channels:    map[string]ChannelInfo{},
	}
}

func (s *Snapshot) WithRole(id string, position int, perms int64) *Snapshot {
	s.Roles[id] = Role{ID: id, ServerID: s.ServerID, Name: id, Position: position, Permissions: perms}
	return s
}

func (s *Snapshot) WithMember(userID string, roleIDs ...string) *Snapshot {
	s.MemberRoles[userID] = append([]string{}, roleIDs...)
	return s
}

func (s *Snapshot) WithChannel(id string, channelType string, overwrites ...Overwrite) *Snapshot {
	for i := range overwrites {
		overwrites[i].ChannelID = id
	}
	s.Channels[id] = ChannelInfo{ID: id, Type: channelType, Overwrites: overwrites}
	return s
}

// WithSuspended marca o servidor como suspenso no snapshot (testes e fakes).
func (s *Snapshot) WithSuspended() *Snapshot {
	s.Suspended = true
	return s
}

func (s *Snapshot) IsMember(userID string) bool {
	if s.Suspended {
		return false
	}
	_, ok := s.MemberRoles[userID]
	return ok
}

// RolesOf: cargos do membro, do mais alto para o mais baixo (sem @everyone).
func (s *Snapshot) RolesOf(userID string) []Role {
	ids := s.MemberRoles[userID]
	roles := make([]Role, 0, len(ids))
	for _, id := range ids {
		if r, ok := s.Roles[id]; ok && !r.IsDefault {
			roles = append(roles, r)
		}
	}
	sort.Slice(roles, func(i, j int) bool { return roles[i].Position > roles[j].Position })
	return roles
}

// Highest: posição do cargo mais alto do membro (0 se só tem @everyone).
func (s *Snapshot) Highest(userID string) int {
	return HighestPosition(s.RolesOf(userID))
}

// IsOwner: userID é o dono do servidor.
func (s *Snapshot) IsOwner(userID string) bool {
	return userID != "" && userID == s.OwnerID
}

// Server: permissões do membro no servidor (0 se não é membro ou servidor
// suspenso), já com a trava das regras.
func (s *Snapshot) Server(userID string) int64 {
	if s.Suspended {
		return 0
	}
	base := s.ungated(userID)
	return s.gate(userID, base, base)
}

// ungated: as permissões pelos cargos, sem a trava das regras. Roda a cada
// checagem e por conexão no broadcast: soma os bits sem alocar.
func (s *Snapshot) ungated(userID string) int64 {
	roleIDs, ok := s.MemberRoles[userID]
	if !ok {
		return 0
	}
	var rolePerms int64
	for _, id := range roleIDs {
		if r, ok := s.Roles[id]; ok && !r.IsDefault {
			rolePerms |= r.Permissions
		}
	}
	return baseFrom(s.OwnerID, userID, s.Everyone.Permissions, rolePerms)
}

// Channel: o que o membro pode no canal como sala de chat. Tópico herda do pai
// (sem escrever, se foi fechado por moderador) e no fórum ninguém escreve.
func (s *Snapshot) Channel(channelID string, userID string) int64 {
	if ch, ok := s.Channels[channelID]; ok {
		return asRoom(s.Granted(channelID, userID), ch.Type)
	}
	ref, ok := s.Topic(channelID)
	if !ok {
		return 0
	}
	return inTopic(s.Granted(ref.ParentID, userID), ref.Locked)
}

// Granted: o que cargos e sobrescritas dão ao membro no canal, sem olhar o tipo
// de sala: é o que decide quem cria post num fórum. 0 se não é membro, se o canal
// não é do servidor, se o membro não vê a categoria ou se o canal é 18+ e ele não
// confirmou a idade (age.go): canal, tópico e post fecham juntos aqui.
func (s *Snapshot) Granted(channelID string, userID string) int64 {
	if s.AgeBlocked(channelID, userID) {
		return 0
	}
	return s.Listed(channelID, userID)
}

// Listed: como Granted, sem olhar o aviso de idade. Só para a lista de canais e
// para administrar o canal; nunca para o que está dentro dele.
func (s *Snapshot) Listed(channelID string, userID string) int64 {
	ch, ok := s.Channels[channelID]
	if !ok || !s.IsMember(userID) || !s.passesCategory(ch, userID) {
		return 0
	}
	base := s.ungated(userID)
	return s.gate(userID, base, ForChannel(base, ch.Type, ch.Overwrites, s.Everyone.ID, userID, s.MemberRoles[userID]))
}

// CanView: o membro abre o canal e lê o que está dentro (para a lista de canais,
// CanList).
func (s *Snapshot) CanView(channelID string, userID string) bool {
	return s.Channel(channelID, userID)&ViewChannel != 0
}

// VisibleChannels: ids dos canais que o membro enxerga.
func (s *Snapshot) VisibleChannels(userID string) map[string]bool {
	visible := make(map[string]bool)
	for id := range s.Channels {
		if s.CanView(id, userID) {
			visible[id] = true
		}
	}
	return visible
}

// CanActOn: hierarquia entre dois membros deste servidor.
func (s *Snapshot) CanActOn(actorID, targetID string) bool {
	return CanActOn(s.OwnerID, actorID, targetID, s.Highest(actorID), s.Highest(targetID))
}

// CanEditRolesOf: o ator pode dar ou tirar cargos do alvo?
func (s *Snapshot) CanEditRolesOf(actorID, targetID string) bool {
	return CanEditRolesOf(s.OwnerID, actorID, targetID)
}

// CanManageRole: o ator pode editar/atribuir este cargo?
func (s *Snapshot) CanManageRole(actorID string, role Role) bool {
	return CanManageRole(s.IsOwner(actorID), s.Highest(actorID), role)
}

// CanManageNicknameOf: o ator pode mudar o apelido do alvo neste servidor?
func (s *Snapshot) CanManageNicknameOf(actorID, targetID string) bool {
	return CanManageNicknameOf(s.OwnerID, actorID, targetID, s.Highest(actorID), s.Highest(targetID))
}

// CanModerateVoice: o ator pode moderar o alvo em voz (cargo mais alto >= alvo, sem imunidade especial do dono)?
func (s *Snapshot) CanModerateVoice(actorID, targetID string) bool {
	return CanModerateVoice(s.OwnerID, actorID, s.Highest(actorID), s.Highest(targetID))
}
