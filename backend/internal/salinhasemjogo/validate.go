package salinhasemjogo

import (
	"strings"
	"time"
	"unicode"
	"unicode/utf8"
)

// normalize tira espaços sobrando de jogo e recado.
func normalize(in PublishInput) PublishInput {
	in.Game = strings.Join(strings.Fields(in.Game), " ")
	in.Note = strings.TrimSpace(in.Note)
	if in.Audience == "" {
		in.Audience = AudienceNetwork
	}
	return in
}

// validate confere o pedido de publicação contra os limites da spec.
func validate(in PublishInput, now time.Time) error {
	if in.Audience != AudienceNetwork && in.Audience != AudienceServer {
		return ErrInvalidAudience
	}
	if in.Audience == AudienceServer && in.Kind != KindVagas {
		return ErrInvalidAudience
	}
	if err := validateSize(in); err != nil {
		return err
	}
	if n := utf8.RuneCountInString(in.Game); n == 0 || n > MaxGameRunes || hasControl(in.Game) {
		return ErrInvalidGame
	}
	if utf8.RuneCountInString(in.Note) > MaxNoteRunes || hasControl(strings.ReplaceAll(in.Note, "\n", " ")) {
		return ErrInvalidNote
	}
	if in.StartsAt.Before(now.Add(MinLead)) || in.StartsAt.After(now.Add(MaxLead)) {
		return ErrInvalidTime
	}
	return nil
}

func validateSize(in PublishInput) error {
	switch in.Kind {
	case KindVagas:
		// Quem publica é um lugar; os "já temos" deixam pelo menos uma vaga livre.
		if in.TeamSize < MinVagas || in.TeamSize > MaxVagas || in.Filled < 0 || in.Filled > in.TeamSize-2 {
			return ErrInvalidSize
		}
	case KindDuelo:
		if in.TeamSize < MinDuelo || in.TeamSize > MaxDuelo || in.Filled != 0 {
			return ErrInvalidSize
		}
	default:
		return ErrInvalidKind
	}
	return nil
}

func hasControl(s string) bool {
	return strings.IndexFunc(s, unicode.IsControl) >= 0
}
