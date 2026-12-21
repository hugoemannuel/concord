package role

import (
	"context"
	"errors"
	"log"
	"path"
	"slices"
	"unicode"
	"unicode/utf8"

	"gin-quickstart/backend/internal/audit"
)

// Ícone do cargo (ADR 0112): uma imagem enviada ou um emoji, ao lado do nome
// de quem tem o cargo. O arquivo tem um UUID novo a cada troca e é apagado
// quando o ícone muda, sai ou o cargo é apagado.

const (
	// IconDir é a pasta das imagens dentro de UPLOADS_DIR.
	IconDir = "role-icons"
	// IconPath é onde elas são servidas (icon_handler.go).
	IconPath = "/api/role-icons/"
)

const maxEmojiBytes = 32

var ErrInvalidEmoji = errors.New("escolha um emoji só")

// Icon é o ícone pedido: a URL da imagem, o emoji ou nenhum dos dois (tira).
type Icon struct {
	URL   *string
	Emoji *string
}

// iconFiles: a pasta das imagens (media.Store).
type iconFiles interface {
	Remove(name string) error
}

// SetIconFiles liga a pasta das imagens (no boot).
func (s *Service) SetIconFiles(files iconFiles) {
	s.icons = files
}

// CheckIcon: o ator pode trocar o ícone do cargo? A regra é a das outras
// edições (Gerenciar cargos, cargo abaixo do seu); o @everyone não tem ícone.
func (s *Service) CheckIcon(ctx context.Context, serverID, actorID, roleID string) (Role, error) {
	snap, _, err := s.actor(ctx, serverID, actorID)
	if err != nil {
		return Role{}, err
	}
	current, ok := snap.Roles[roleID]
	if !ok {
		return Role{}, ErrRoleNotFound
	}
	if !snap.CanManageRole(actorID, current) {
		return Role{}, ErrRoleHierarchy
	}
	if current.IsDefault {
		return Role{}, ErrEveryoneRole
	}
	return current, nil
}

// SetIcon troca (ou tira) o ícone, avisa os membros e apaga a imagem antiga.
func (s *Service) SetIcon(ctx context.Context, serverID, actorID, roleID string, icon Icon) (*Role, error) {
	current, err := s.CheckIcon(ctx, serverID, actorID, roleID)
	if err != nil {
		return nil, err
	}
	if icon.Emoji != nil && !validEmoji(*icon.Emoji) {
		return nil, ErrInvalidEmoji
	}
	updated, old, err := s.repository.SetIcon(ctx, serverID, roleID, icon)
	if err != nil {
		return nil, err
	}
	s.removeIcon(old)
	s.recordRole(ctx, actorID, audit.RoleUpdate, current, *updated)
	if s.publisher != nil {
		s.publisher.PublishRoleUpdate(RoleEvent{ServerID: serverID, Role: *updated})
	}
	return updated, nil
}

// removeIcon apaga a imagem que deixou de ser usada. Falhou, a faxina pega depois.
func (s *Service) removeIcon(url *string) {
	if url == nil || s.icons == nil {
		return
	}
	if err := s.icons.Remove(path.Base(*url)); err != nil {
		log.Printf("[role] apagar o ícone %s: %v", *url, err)
	}
}

// validEmoji: um emoji só (com tom de pele, bandeira e emoji composto contando
// como um). Letra, número solto e o "<" dos emojis do servidor não valem.
func validEmoji(emoji string) bool {
	if len(emoji) > maxEmojiBytes || !utf8.ValidString(emoji) {
		return false
	}
	symbols, joined, flags := 0, false, 0
	for _, r := range emoji {
		switch {
		case r == zeroWidthJoiner:
			joined = true
			continue
		case isEmojiModifier(r):
			continue
		case isFlagLetter(r):
			flags++
		case !isEmojiBase(r, emoji):
			return false
		case !joined:
			symbols++
		}
		joined = false
	}
	return (symbols == 1 && flags == 0) || (symbols == 0 && flags == 2)
}

const (
	zeroWidthJoiner = '\u200d'
	keycap          = '\u20e3'
)

// isEmojiModifier: o que muda o emoji anterior (variação, tecla, tom de pele e
// as marcas das bandeiras de região).
func isEmojiModifier(r rune) bool {
	return r == '\ufe0f' || r == keycap || (r >= 0x1F3FB && r <= 0x1F3FF) || (r >= 0xE0020 && r <= 0xE007F)
}

// isFlagLetter: cada bandeira de país é um par destas.
func isFlagLetter(r rune) bool {
	return r >= 0x1F1E6 && r <= 0x1F1FF
}

// isEmojiBase: um desenho; ou o dígito, # ou * de um emoji de tecla.
func isEmojiBase(r rune, emoji string) bool {
	if r < utf8.RuneSelf {
		last, _ := utf8.DecodeLastRuneInString(emoji)
		return last == keycap && (unicode.IsDigit(r) || r == '#' || r == '*')
	}
	return unicode.In(r, unicode.So, unicode.Sm) || slices.Contains(oddEmojis, r)
}

// oddEmojis: os emojis que o Unicode classifica como letra ou pontuação.
var oddEmojis = []rune{'\u2139', '\u203c', '\u2049', '\u3030', '\u303d'}
