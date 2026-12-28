package admin

import (
	"context"
	"errors"
	"log"
	"strings"
	"unicode/utf8"

	"gin-quickstart/backend/internal/user"
)

// AccountEditor: user.AccountService (troca de @ e e-mail pelo painel).
type AccountEditor interface {
	ForceChangeUsername(ctx context.Context, userID, raw string) (u *user.User, before string, changed bool, err error)
	ForceChangeEmail(ctx context.Context, userID, raw string, verified bool) (u *user.User, before string, changed, sendVerify bool, err error)
}

// DisplayNameEditor: user.ProfileService (troca de nome de exibição).
type DisplayNameEditor interface {
	SetDisplayName(ctx context.Context, userID, raw string) (u *user.User, before string, changed bool, err error)
}

// ProfileCleaner: user.ProfileHandler (limpa avatar, banner, bio e nota).
type ProfileCleaner interface {
	CleanProfile(ctx context.Context, userID string, c user.Cleanup) error
}

// EmailVerifier: auth.EmailService (pode ser nil sem mailer configurado).
type EmailVerifier interface {
	SendNewAddressVerification(ctx context.Context, u *user.User) error
}

var (
	userConflictErrors = []error{user.ErrUsernameTaken, user.ErrEmailTaken}
	userInvalidErrors  = []error{
		user.ErrInvalidUsername, user.ErrInvalidAdminUsername, user.ErrUsernameReserved, user.ErrInvalidEmail,
		user.ErrNameEmpty, user.ErrNameTooLong, user.ErrNameInvalidChars, user.ErrNameBlank,
	}
)

// ChangeUsername troca o @ sem o cooldown de 7 dias, preservando formato,
// reservados, unicidade e trilha de auditoria.
func (a *Actions) ChangeUsername(ctx context.Context, actorID, targetID, username, reason string) (ActionResult, error) {
	reason, err := a.prepareEdit(ctx, actorID, targetID, reason, false, false, nil)
	if err != nil {
		return ActionResult{}, err
	}
	u, before, changed, err := a.owners.AccountEdits.ForceChangeUsername(ctx, targetID, username)
	if err != nil {
		return ActionResult{}, translateUserEditErr(err)
	}
	if !changed {
		return ActionResult{}, nil
	}
	detail := actionDetail(a.team.Has(targetID), reason)
	detail["antes"] = "@" + before
	detail["depois"] = "@" + u.Username
	a.recordDetail(ctx, actorID, targetID, ActionChangeUsername, detail)
	return ActionResult{Changed: true}, nil
}

// ChangeDisplayName altera o nome de exibição da conta pelo painel.
func (a *Actions) ChangeDisplayName(ctx context.Context, actorID, targetID, displayName, reason string) (ActionResult, error) {
	reason, err := a.prepareEdit(ctx, actorID, targetID, reason, false, false, nil)
	if err != nil {
		return ActionResult{}, err
	}
	u, before, changed, err := a.owners.DisplayNames.SetDisplayName(ctx, targetID, displayName)
	if err != nil {
		return ActionResult{}, translateUserEditErr(err)
	}
	if !changed {
		return ActionResult{}, nil
	}
	detail := actionDetail(a.team.Has(targetID), reason)
	detail["antes"] = before
	detail["depois"] = u.DisplayName
	a.recordDetail(ctx, actorID, targetID, ActionChangeDisplayName, detail)
	return ActionResult{Changed: true}, nil
}

// ChangeEmail troca o e-mail pelo painel (nunca na própria conta nem em conta
// do time). Pode marcar como verificado ou enviar link ao novo endereço, e
// opcionalmente encerrar todas as sessões ativas.
func (a *Actions) ChangeEmail(ctx context.Context, actorID, targetID, email string, verified, endSessions bool, reason string) (ActionResult, error) {
	reason, err := a.prepareEdit(ctx, actorID, targetID, reason, true, true, ErrTeamEmailTarget)
	if err != nil {
		return ActionResult{}, err
	}
	u, before, emailChanged, sendVerify, err := a.owners.AccountEdits.ForceChangeEmail(ctx, targetID, email, verified)
	if err != nil {
		return ActionResult{}, translateUserEditErr(err)
	}
	if sendVerify {
		a.sendVerification(ctx, targetID, u)
	}
	if !emailChanged && !endSessions {
		return ActionResult{}, nil
	}
	if endSessions {
		if err := a.owners.Sessions.RevokeAllSessions(ctx, targetID); err != nil {
			return ActionResult{}, err
		}
	}
	detail := actionDetail(false, reason)
	detail["antes_mascarado"] = maskEmail(before)
	detail["depois_mascarado"] = maskEmail(u.Email)
	detail["verificado"] = u.EmailVerifiedAt != nil
	detail["sessoes_encerradas"] = endSessions
	a.recordDetail(ctx, actorID, targetID, ActionChangeEmail, detail)
	return ActionResult{Changed: true}, nil
}

// CleanProfile limpa um subconjunto não vazio e sem duplicatas de
// ["avatar", "banner", "bio", "nota", "digitando"].
func (a *Actions) CleanProfile(ctx context.Context, actorID, targetID string, items []string, reason string) (ActionResult, error) {
	cleanup, clearTyping, err := parseCleanItems(items)
	if err != nil {
		return ActionResult{}, err
	}
	reason, err = a.prepareEdit(ctx, actorID, targetID, reason, true, false, nil)
	if err != nil {
		return ActionResult{}, err
	}
	changed, err := a.runProfileClean(ctx, targetID, cleanup, clearTyping)
	if err != nil || !changed {
		return ActionResult{}, err
	}
	detail := actionDetail(a.team.Has(targetID), reason)
	detail["itens"] = append([]string(nil), items...)
	a.recordDetail(ctx, actorID, targetID, ActionCleanProfile, detail)
	return ActionResult{Changed: true}, nil
}

func (a *Actions) prepareEdit(ctx context.Context, actorID, targetID, rawReason string, destructive, noTeam bool, teamErr error) (string, error) {
	reason, err := suspendReason(rawReason)
	if err != nil {
		return "", err
	}
	t, err := a.targets.Target(ctx, targetID)
	if err != nil {
		return "", err
	}
	if err := checkTarget(t, actorID == targetID, destructive); err != nil {
		return "", err
	}
	if noTeam && a.team.Has(targetID) {
		return "", teamErr
	}
	return reason, nil
}

func (a *Actions) sendVerification(ctx context.Context, targetID string, u *user.User) {
	if a.owners.EmailVerifier == nil {
		return
	}
	if err := a.owners.EmailVerifier.SendNewAddressVerification(ctx, u); err != nil {
		log.Printf("[admin] envio de confirmação de e-mail para %s: %v", targetID, err)
	}
}

func (a *Actions) runProfileClean(ctx context.Context, targetID string, cleanup user.Cleanup, clearTyping bool) (bool, error) {
	changed := false
	if cleanup != (user.Cleanup{}) {
		if err := a.owners.ProfileCleaners.CleanProfile(ctx, targetID, cleanup); err != nil {
			return false, translateUserEditErr(err)
		}
		changed = true
	}
	if clearTyping {
		typingChanged, err := a.owners.TypingPhrases.ClearPhrase(ctx, targetID)
		if err != nil {
			return false, err
		}
		changed = changed || typingChanged
	}
	return changed, nil
}

func parseCleanItems(items []string) (user.Cleanup, bool, error) {
	if len(items) == 0 {
		return user.Cleanup{}, false, validationError(errors.New("escolha pelo menos um item para limpar"))
	}
	var cleanup user.Cleanup
	var clearTyping bool
	seen := make(map[string]bool, len(items))
	for _, item := range items {
		if seen[item] {
			return user.Cleanup{}, false, validationError(errors.New("item de perfil repetido"))
		}
		seen[item] = true
		if !applyCleanItem(&cleanup, &clearTyping, item) {
			return user.Cleanup{}, false, validationError(errors.New("item de perfil inválido"))
		}
	}
	return cleanup, clearTyping, nil
}

func applyCleanItem(c *user.Cleanup, clearTyping *bool, item string) bool {
	switch item {
	case "avatar":
		c.Avatar = true
	case "banner":
		c.Banner = true
	case "bio":
		c.Bio = true
	case "nota":
		c.StatusText = true
	case "digitando":
		*clearTyping = true
	default:
		return false
	}
	return true
}

func translateUserEditErr(err error) error {
	if errors.Is(err, user.ErrUserNotFound) {
		return ErrNotFound
	}
	if matchesAny(err, userConflictErrors) {
		return conflictError(err)
	}
	if matchesAny(err, userInvalidErrors) {
		return validationError(err)
	}
	return err
}

func matchesAny(err error, targets []error) bool {
	for _, target := range targets {
		if errors.Is(err, target) {
			return true
		}
	}
	return false
}

// maskEmail oculta a parte local para o log de auditoria ("m***@dominio.com").
func maskEmail(email string) string {
	at := strings.IndexByte(email, '@')
	if at <= 0 {
		return "***"
	}
	r, _ := utf8.DecodeRuneInString(email[:at])
	return string(r) + "***" + email[at:]
}
