package user

import (
	"context"
	"slices"

	"gin-quickstart/backend/internal/cosmetics"
)

// ProfileSnapshot é o perfil inteiro como aparece em Configurações → Perfis:
// os campos editáveis mais avatar, banner, moldura de avatar e a música da nota,
// por referência.
// É o que um perfil salvo guarda e reaplica. O som de entrada fica de fora: é
// da pessoa, não do visual do perfil.
type ProfileSnapshot struct {
	Fields              ProfileInput `json:"fields"`
	AvatarURL           *string      `json:"avatar_url"`
	BannerURL           *string      `json:"banner_url"`
	AvatarDecorationID  *string      `json:"avatar_decoration_id"`
	AvatarDecorationURL *string      `json:"avatar_decoration_url"`
	NoteMusic           *NoteMusic   `json:"note_music,omitempty"`
}

// Snapshot tira a foto do perfil atual, sem ponteiro nem slice em comum com u.
func (u *User) Snapshot() ProfileSnapshot {
	style := u.NameStyle
	style.Colors = slices.Clone(style.Colors)
	theme := u.ProfileTheme
	theme.BorderColors = slices.Clone(theme.BorderColors)
	theme.BackgroundColors = slices.Clone(theme.BackgroundColors)
	return ProfileSnapshot{
		Fields: ProfileInput{
			DisplayName:  u.DisplayName,
			Pronouns:     u.Pronouns,
			Bio:          u.Bio,
			StatusText:   u.StatusText,
			BannerColor:  clonePtr(u.BannerColor),
			Links:        slices.Clone(u.Links),
			NameStyle:    &style,
			ProfileTheme: &theme,
		},
		AvatarURL:           clonePtr(u.AvatarURL),
		BannerURL:           clonePtr(u.BannerURL),
		AvatarDecorationID:  clonePtr(u.AvatarDecorationID),
		AvatarDecorationURL: cosmetics.DecorationURL(u.AvatarDecorationID),
		NoteMusic:           cloneNoteMusic(u.NoteMusic),
	}
}

func clonePtr(s *string) *string {
	if s == nil {
		return nil
	}
	v := *s
	return &v
}

// ValidateSnapshot confere os campos (as regras podem ter mudado desde que a
// foto foi tirada) e que avatar, banner e moldura são válidos.
func ValidateSnapshot(s ProfileSnapshot) (ProfileSnapshot, error) {
	fields, err := ValidateProfile(s.Fields)
	if err != nil {
		return ProfileSnapshot{}, err
	}
	if !profileMediaOrNil(s.AvatarURL) || !profileMediaOrNil(s.BannerURL) {
		return ProfileSnapshot{}, invalid("imagem do perfil inválida")
	}
	if !noteMusicOrNil(s.NoteMusic) {
		return ProfileSnapshot{}, invalid("música da nota inválida")
	}
	if !decorationOrNil(s.AvatarDecorationID) {
		return ProfileSnapshot{}, invalid("moldura de avatar inválida")
	}
	decID := clonePtr(s.AvatarDecorationID)
	return ProfileSnapshot{
		Fields:              fields,
		AvatarURL:           s.AvatarURL,
		BannerURL:           s.BannerURL,
		AvatarDecorationID:  decID,
		AvatarDecorationURL: cosmetics.DecorationURL(decID),
		NoteMusic:           cloneNoteMusic(s.NoteMusic),
	}, nil
}

func decorationOrNil(id *string) bool {
	return id == nil || cosmetics.ValidDecoration(*id)
}

func profileMediaOrNil(url *string) bool {
	if url == nil {
		return true
	}
	_, ok := mediaIDFromURL(url)
	return ok
}

// ApplySnapshot troca o perfil inteiro de uma vez e avisa todo mundo, como
// qualquer edição. Devolve as URLs de mídia que saíram (para quem chama
// apagar o arquivo, se ninguém mais usar).
func (s *ProfileService) ApplySnapshot(ctx context.Context, userID string, snap ProfileSnapshot) (*User, []*string, error) {
	clean, err := ValidateSnapshot(snap)
	if err != nil {
		return nil, nil, err
	}
	u, old, err := s.repo.ApplySnapshot(ctx, userID, clean)
	if err != nil {
		return nil, nil, notFound(err)
	}
	s.publish(u)
	return u, replacedMedia(old, u), nil
}

// replacedMedia tira das URLs antigas as nulas e as que continuam em uso.
func replacedMedia(old []*string, u *User) []*string {
	var out []*string
	for _, url := range old {
		if url != nil && !sameURL(url, u.AvatarURL) && !sameURL(url, u.BannerURL) && !sameURL(url, noteMusicURL(u.NoteMusic)) {
			out = append(out, url)
		}
	}
	return out
}

func sameURL(a, b *string) bool { return b != nil && *a == *b }
