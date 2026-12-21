package message

import (
	"context"
	"errors"
	"net/http"

	"gin-quickstart/backend/internal/permission"

	"github.com/gin-gonic/gin"
)

// A recusa de quem ainda não aceitou as regras do servidor (ADR 0119). Quem barra
// é o permission.Snapshot; aqui a recusa só ganha o motivo.

// rulesAccessError é um ErrNoRoomAccess que também diz que faltam as regras.
type rulesAccessError struct{}

func (rulesAccessError) Error() string { return permission.ErrRulesPending.Error() }

func (rulesAccessError) Unwrap() []error { return []error{ErrNoRoomAccess, permission.ErrRulesPending} }

// channelWriteAccess é o channelAccess de quem vai agir na sala: a recusa por
// falta do aceite volta com o motivo (e a pessoa é avisada, uma vez só).
func channelWriteAccess(ctx context.Context, perms PermissionChecker, channelID, userID string, want int64) error {
	err := channelAccess(ctx, perms, channelID, userID, want)
	if errors.Is(err, ErrNoRoomAccess) && rulesPending(ctx, perms, channelID, userID) {
		return rulesAccessError{}
	}
	return err
}

func rulesPending(ctx context.Context, perms PermissionChecker, channelID, userID string) bool {
	return errors.Is(permission.Refusal(ctx, perms, channelID, userID), permission.ErrRulesPending)
}

// requireRulesAccepted barra (e já responde) quem não aceitou as regras. É para a
// ação que não pede nenhuma permissão além de ver o canal: votar em enquete.
func requireRulesAccepted(c *gin.Context, perms PermissionChecker, channelID, userID string) bool {
	if rulesPending(c.Request.Context(), perms, channelID, userID) {
		respondRulesPending(c)
		return false
	}
	return true
}

func respondRulesPending(c *gin.Context) {
	c.JSON(http.StatusForbidden, gin.H{"error": permission.ErrRulesPending.Error(), "code": "rules_pending"})
}
