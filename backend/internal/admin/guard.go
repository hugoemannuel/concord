package admin

import (
	"strings"
	"unicode/utf8"
)

// maxReasonLen: runas do motivo da suspensão (fica só na auditoria).
const maxReasonLen = 200

// Target: o que as travas precisam saber da conta-alvo.
type Target struct {
	IsBot bool
	// CommunityBot: bot de alguém. O time suspende e reativa; o resto não vale.
	CommunityBot bool
	Removed      bool
	Verified     bool
}

// checkTarget: as travas de toda ação sobre uma conta. Bot e o "Usuário
// removido" nunca; ação destrutiva (encerrar sessões, suspender, tirar o
// Fundador) nunca na própria conta.
func checkTarget(t Target, self, destructive bool) error {
	switch {
	case t.IsBot:
		return ErrBot
	case t.Removed:
		return ErrRemoved
	case self && destructive:
		return ErrSelf
	}
	return nil
}

func suspendReason(raw string) (string, error) {
	reason := strings.TrimSpace(raw)
	if utf8.RuneCountInString(reason) > maxReasonLen {
		return "", ErrInvalid
	}
	return reason, nil
}

// actionDetail: o detalhe da auditoria (alvo do time, motivo).
func actionDetail(targetTeam bool, reason string) map[string]any {
	d := map[string]any{}
	if targetTeam {
		d["alvo_do_time"] = true
	}
	if reason != "" {
		d["motivo"] = reason
	}
	return d
}
