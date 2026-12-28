package report

import (
	"fmt"
	"strings"
	"unicode/utf8"
)

var messageCategories = map[string]bool{
	"harassment":       true,
	"hate_speech":      true,
	"explicit_content": true,
	"spam_scam":        true,
	"illegal_danger":   true,
	"other":            true,
}

var profileCategories = map[string]bool{
	"explicit_avatar":    true,
	"suspicious_links":   true,
	"inappropriate_info": true,
	"impersonation":      true,
	"other":              true,
}

// serverLookCategories: a aparência do servidor. A conduta usa os motivos de mensagem.
var serverLookCategories = map[string]bool{
	"server_icon":   true,
	"server_banner": true,
	"server_name":   true,
}

// Validate normaliza e confere alvo, destino, categoria e detalhes da denúncia.
func (in *CreateInput) Validate() error {
	if in.Destination != DestServer && in.Destination != DestSalinha {
		return ErrInvalidDestination
	}
	in.Details = strings.TrimSpace(in.Details)
	if utf8.RuneCountInString(in.Details) > MaxTextLength {
		return fmt.Errorf("%w: detalhes acima de %d caracteres", ErrInvalidInput, MaxTextLength)
	}
	if err := validateTargetAndCategory(in); err != nil {
		return err
	}
	if in.Category == "other" && in.Details == "" {
		return fmt.Errorf("%w: descreva o motivo da denúncia", ErrInvalidInput)
	}
	return nil
}

func validateTargetAndCategory(in *CreateInput) error {
	switch in.TargetType {
	case TargetMessage:
		if !hasNonEmpty(in.MessageID) || !messageCategories[in.Category] {
			return ErrInvalidInput
		}
		return nil
	case TargetProfile:
		if !hasNonEmpty(in.ReportedUserID) || !profileCategories[in.Category] {
			return ErrInvalidInput
		}
		return nil
	case TargetServer:
		return validateServerTarget(in)
	default:
		return ErrInvalidInput
	}
}

// validateServerTarget: a administração do servidor nunca recebe a denúncia dele.
func validateServerTarget(in *CreateInput) error {
	if in.Destination != DestSalinha {
		return ErrInvalidDestination
	}
	if !hasNonEmpty(in.ServerID) || !(messageCategories[in.Category] || serverLookCategories[in.Category]) {
		return ErrInvalidInput
	}
	return nil
}

func hasNonEmpty(s *string) bool {
	return s != nil && strings.TrimSpace(*s) != ""
}

// Validate confere ação (resolved/dismissed) e nota da resolução.
func (in *ResolveInput) Validate() error {
	if in.Action != StatusResolved && in.Action != StatusDismissed {
		return ErrInvalidInput
	}
	in.Note = strings.TrimSpace(in.Note)
	if utf8.RuneCountInString(in.Note) > MaxTextLength {
		return fmt.Errorf("%w: nota acima de %d caracteres", ErrInvalidInput, MaxTextLength)
	}
	return nil
}
