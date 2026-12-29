package admin

import (
	"context"
	"errors"
	"log"
	"strings"
	"unicode/utf8"

	"gin-quickstart/backend/internal/server"
	"gin-quickstart/backend/internal/user"
)

const maxServerNameLen = 100

type serverTargetReader interface {
	ServerTarget(ctx context.Context, id string) (ServerTarget, error)
	MemberUsername(ctx context.Context, serverID, userID string) (string, error)
}

// ServerModerator: server.Service.
type ServerModerator interface {
	Suspend(ctx context.Context, serverID, reason string) (bool, error)
	Reactivate(ctx context.Context, serverID string) (bool, error)
	Delete(ctx context.Context, id string) error
	Update(ctx context.Context, id, name string, iconURL *string) (*server.Server, error)
	SetIcon(ctx context.Context, id string, url *string) (*server.Server, *string, error)
	RevokeServerInvites(ctx context.Context, serverID string) (codeCleared bool, invitesCancelled int64, err error)
}

// ServerOwnershipTransferrer: server.OwnershipService.
type ServerOwnershipTransferrer interface {
	Transfer(ctx context.Context, serverID, actorID, toID string) (*server.Server, error)
}

// ServerProfileCleaner: serverprofile.Service.
type ServerProfileCleaner interface {
	AdminClean(ctx context.Context, serverID string, items []string) (bool, error)
}

// ServerInviteLinkRevoker: invitelink.Service.
type ServerInviteLinkRevoker interface {
	RevokeAll(ctx context.Context, serverID string) (linksDeleted int64, nameCleared bool, err error)
}

// MediaRemover: user.ProfileHandler (apaga arquivo antigo do ícone).
type MediaRemover interface {
	RemoveMediaURL(url *string)
}

// ServerActionOwners: os donos das ações sobre servidores.
type ServerActionOwners struct {
	Servers     ServerModerator
	Ownership   ServerOwnershipTransferrer
	Profiles    ServerProfileCleaner
	InviteLinks ServerInviteLinkRevoker
	Media       MediaRemover
}

// ServerActions: as 7 ações do painel sobre um servidor, com travas e auditoria.
type ServerActions struct {
	targets serverTargetReader
	owners  ServerActionOwners
	audit   Recorder
}

func NewServerActions(targets serverTargetReader, owners ServerActionOwners, audit Recorder) *ServerActions {
	return &ServerActions{targets: targets, owners: owners, audit: audit}
}

// Suspend suspende o servidor com motivo obrigatório (1..200 runas). Bloqueia oficial.
func (a *ServerActions) Suspend(ctx context.Context, actorID, serverID, rawReason string) (ActionResult, error) {
	reason, err := requiredReason(rawReason)
	if err != nil {
		return ActionResult{}, err
	}
	t, err := a.loadTarget(ctx, serverID, true)
	if err != nil {
		return ActionResult{}, err
	}
	changed, err := a.owners.Servers.Suspend(ctx, t.ID, reason)
	if err != nil || !changed {
		return ActionResult{}, translateServerErr(err)
	}
	a.record(ctx, actorID, serverID, ActionServerSuspend, map[string]any{"motivo": reason})
	return ActionResult{Changed: true}, nil
}

// Reactivate tira a suspensão do servidor.
func (a *ServerActions) Reactivate(ctx context.Context, actorID, serverID string) (ActionResult, error) {
	t, err := a.loadTarget(ctx, serverID, false)
	if err != nil {
		return ActionResult{}, err
	}
	changed, err := a.owners.Servers.Reactivate(ctx, t.ID)
	if err != nil || !changed {
		return ActionResult{}, translateServerErr(err)
	}
	a.record(ctx, actorID, serverID, ActionServerReactivate, map[string]any{})
	return ActionResult{Changed: true}, nil
}

// Delete apaga o servidor permanentemente exigindo confirmação do nome exato. Bloqueia oficial.
func (a *ServerActions) Delete(ctx context.Context, actorID, serverID, confirmation, rawReason string) (ActionResult, error) {
	reason, err := suspendReason(rawReason)
	if err != nil {
		return ActionResult{}, err
	}
	t, err := a.loadTarget(ctx, serverID, true)
	if err != nil {
		return ActionResult{}, err
	}
	if strings.TrimSpace(confirmation) == "" || strings.TrimSpace(confirmation) != strings.TrimSpace(t.Name) {
		return ActionResult{}, validationError(errors.New("o nome de confirmação não confere com o nome do servidor"))
	}
	if err := a.owners.Servers.Delete(ctx, t.ID); err != nil {
		return ActionResult{}, err
	}
	a.record(ctx, actorID, serverID, ActionServerDelete, withReason(map[string]any{"nome": t.Name}, reason))
	return ActionResult{Changed: true}, nil
}

// Rename troca o nome do servidor preservando o ícone.
func (a *ServerActions) Rename(ctx context.Context, actorID, serverID, rawName, rawReason string) (ActionResult, error) {
	reason, err := suspendReason(rawReason)
	if err != nil {
		return ActionResult{}, err
	}
	name, err := user.NormalizeName(rawName, maxServerNameLen)
	if err != nil {
		return ActionResult{}, validationError(err)
	}
	t, err := a.loadTarget(ctx, serverID, false)
	if err != nil {
		return ActionResult{}, err
	}
	if name == t.Name {
		return ActionResult{}, nil
	}
	if _, err := a.owners.Servers.Update(ctx, t.ID, name, nil); err != nil {
		return ActionResult{}, err
	}
	detail := withReason(map[string]any{"antes": t.Name, "depois": name}, reason)
	a.record(ctx, actorID, serverID, ActionServerRename, detail)
	return ActionResult{Changed: true}, nil
}

// Clean limpa subconjunto não vazio de ["icone", "descricao", "banner", "faixa", "tag"].
func (a *ServerActions) Clean(ctx context.Context, actorID, serverID string, items []string, rawReason string) (ActionResult, error) {
	cleanIcon, profileItems, err := parseServerCleanItems(items)
	if err != nil {
		return ActionResult{}, err
	}
	reason, err := suspendReason(rawReason)
	if err != nil {
		return ActionResult{}, err
	}
	t, err := a.loadTarget(ctx, serverID, false)
	if err != nil {
		return ActionResult{}, err
	}
	changed, err := a.runClean(ctx, t, cleanIcon, profileItems)
	if err != nil || !changed {
		return ActionResult{}, err
	}
	detail := withReason(map[string]any{"itens": append([]string(nil), items...)}, reason)
	a.record(ctx, actorID, serverID, ActionServerClean, detail)
	return ActionResult{Changed: true}, nil
}

func (a *ServerActions) runClean(ctx context.Context, t ServerTarget, cleanIcon bool, profileItems []string) (bool, error) {
	changed := false
	if cleanIcon && t.IconURL != "" {
		_, old, err := a.owners.Servers.SetIcon(ctx, t.ID, nil)
		if err != nil {
			return false, err
		}
		if a.owners.Media != nil {
			a.owners.Media.RemoveMediaURL(old)
		}
		changed = true
	}
	if len(profileItems) > 0 {
		profileChanged, err := a.owners.Profiles.AdminClean(ctx, t.ID, profileItems)
		if err != nil {
			return false, err
		}
		changed = changed || profileChanged
	}
	return changed, nil
}

// TransferOwner passa a posse do servidor para outro membro humano. Bloqueia oficial.
func (a *ServerActions) TransferOwner(ctx context.Context, actorID, serverID, rawNewOwnerID, rawReason string) (ActionResult, error) {
	reason, err := suspendReason(rawReason)
	if err != nil {
		return ActionResult{}, err
	}
	newOwnerID := normalID(rawNewOwnerID)
	if !uuidRE.MatchString(newOwnerID) {
		return ActionResult{}, validationError(server.ErrInvalidNewOwner)
	}
	t, err := a.loadTarget(ctx, serverID, true)
	if err != nil {
		return ActionResult{}, err
	}
	newOwnerUsername, err := a.targets.MemberUsername(ctx, t.ID, newOwnerID)
	if err != nil {
		return ActionResult{}, err
	}
	if _, err := a.owners.Ownership.Transfer(ctx, t.ID, t.OwnerID, newOwnerID); err != nil {
		return ActionResult{}, translateServerErr(err)
	}
	detail := withReason(map[string]any{"de": t.OwnerUsername, "para": newOwnerUsername}, reason)
	a.record(ctx, actorID, serverID, ActionServerTransfer, detail)
	return ActionResult{Changed: true}, nil
}

// RevokeInvites limpa código fixo, links temporários, link próprio e cancela convites pendentes.
func (a *ServerActions) RevokeInvites(ctx context.Context, actorID, serverID, rawReason string) (ActionResult, error) {
	reason, err := suspendReason(rawReason)
	if err != nil {
		return ActionResult{}, err
	}
	t, err := a.loadTarget(ctx, serverID, false)
	if err != nil {
		return ActionResult{}, err
	}
	codeCleared, invitesCancelled, err := a.owners.Servers.RevokeServerInvites(ctx, t.ID)
	if err != nil {
		return ActionResult{}, err
	}
	linksDeleted, nameCleared, err := a.owners.InviteLinks.RevokeAll(ctx, t.ID)
	if err != nil {
		return ActionResult{}, err
	}
	linksRevoked := linksDeleted
	if nameCleared {
		linksRevoked++
	}
	if !codeCleared && linksRevoked == 0 && invitesCancelled == 0 {
		return ActionResult{}, nil
	}
	detail := withReason(map[string]any{
		"codigo_limpo":        codeCleared,
		"links_revogados":     linksRevoked,
		"convites_cancelados": invitesCancelled,
	}, reason)
	a.record(ctx, actorID, serverID, ActionServerRevokeInvites, detail)
	return ActionResult{Changed: true}, nil
}

func (a *ServerActions) loadTarget(ctx context.Context, serverID string, forbidOfficial bool) (ServerTarget, error) {
	t, err := a.targets.ServerTarget(ctx, serverID)
	if err != nil {
		return ServerTarget{}, err
	}
	if forbidOfficial && t.Official {
		return ServerTarget{}, ErrOfficialServer
	}
	return t, nil
}

func (a *ServerActions) record(ctx context.Context, actorID, serverID, actionName string, detail map[string]any) {
	err := a.audit.Record(context.WithoutCancel(ctx), Entry{
		ActorID: actorID, Action: actionName, TargetType: TargetServer, TargetID: serverID,
		Detail: detail,
	})
	if err != nil {
		log.Printf("[admin] ERRO auditoria de %s por %s sobre servidor %s: %v", actionName, actorID, serverID, err)
	}
}

func requiredReason(raw string) (string, error) {
	reason := strings.TrimSpace(raw)
	n := utf8.RuneCountInString(reason)
	if n == 0 {
		return "", validationError(errors.New("informe o motivo da suspensão"))
	}
	if n > maxReasonLen {
		return "", validationError(errors.New("o motivo pode ter até 200 caracteres"))
	}
	return reason, nil
}

func withReason(detail map[string]any, reason string) map[string]any {
	if reason != "" {
		detail["motivo"] = reason
	}
	return detail
}

func parseServerCleanItems(items []string) (cleanIcon bool, profileItems []string, err error) {
	if len(items) == 0 {
		return false, nil, validationError(errors.New("escolha pelo menos um item para limpar"))
	}
	seen := make(map[string]bool, len(items))
	for _, item := range items {
		if seen[item] {
			return false, nil, validationError(errors.New("item repetido"))
		}
		seen[item] = true
		switch item {
		case "icone":
			cleanIcon = true
		case "descricao", "banner", "faixa", "tag":
			profileItems = append(profileItems, item)
		default:
			return false, nil, validationError(errors.New("item inválido"))
		}
	}
	return cleanIcon, profileItems, nil
}

func translateServerErr(err error) error {
	switch {
	case err == nil:
		return nil
	case errors.Is(err, server.ErrOfficialServer):
		return ErrOfficialServer
	case errors.Is(err, server.ErrServerNotFound):
		return ErrNotFound
	case errors.Is(err, server.ErrInvalidNewOwner):
		return validationError(err)
	default:
		return err
	}
}
