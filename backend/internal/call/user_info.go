package call

import (
	"context"
	"log"
	"slices"

	"gin-quickstart/backend/internal/user"
)

// userInfo monta os dados públicos de quem está na chamada (vão nos eventos).
func (s *Service) userInfo(ctx context.Context, userID string) (UserInfo, error) {
	u, err := s.userService.FindByID(ctx, userID)
	if err != nil {
		return UserInfo{}, err
	}
	return userInfoOf(u), nil
}

// usersInfo: como o lookupUser, para várias pessoas numa consulta só. Quem não
// foi achado fica de fora do mapa.
func (s *Service) usersInfo(ctx context.Context, ids []string) map[string]UserInfo {
	slices.Sort(ids)
	ids = slices.Compact(ids)
	if s.userService == nil {
		return s.usersInfoOneByOne(ctx, ids)
	}
	users, err := s.userService.FindByIDs(ctx, ids)
	if err != nil {
		log.Printf("[call] dados de quem está na chamada: %v", err)
	}
	out := make(map[string]UserInfo, len(users))
	for _, u := range users {
		info := userInfoOf(u)
		if s.guests != nil {
			info.GuestOf = s.guests.GuestOf(u.ID)
		}
		out[u.ID] = info
	}
	return out
}

// usersInfoOneByOne: sem o serviço de contas (testes), pelo lookupUser.
func (s *Service) usersInfoOneByOne(ctx context.Context, ids []string) map[string]UserInfo {
	out := make(map[string]UserInfo, len(ids))
	for _, id := range ids {
		if info, err := s.lookupUser(ctx, id); err == nil {
			out[id] = info
		}
	}
	return out
}

// userInfoOf: os sons de entrada, de saída e da live vão juntos para quem está
// na call tocar o som da pessoa no call:joined, no call:left e no call:screen,
// sem outra ida ao servidor.
func userInfoOf(u *user.User) UserInfo {
	return UserInfo{
		ID:               u.ID,
		Username:         u.Username,
		DisplayName:      u.DisplayName,
		AvatarURL:        u.AvatarURL,
		NameStyle:        u.NameStyle,
		Look:             u.Look,
		EntranceSoundURL: u.EntranceSoundURL,
		ExitSoundURL:     u.ExitSoundURL,
		LiveSoundURL:     u.LiveSoundURL,
	}
}
