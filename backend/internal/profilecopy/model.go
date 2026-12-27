// Package profilecopy é o "Copiar perfil": leva a personalização do perfil de
// alguém para o meu, do jeito que ela aparece para mim (ADR 0140).
package profilecopy

import (
	"errors"

	"gin-quickstart/backend/internal/cosmetics"
	"gin-quickstart/backend/internal/memberprofile"
	"gin-quickstart/backend/internal/namestyle"
	"gin-quickstart/backend/internal/user"
)

// ErrCannotCopy: o meu próprio perfil e o dos bots não são copiados.
var ErrCannotCopy = errors.New("não dá para copiar esse perfil")

// lookOf junta o perfil global com o que a pessoa trocou no servidor (vazio =
// só o global): é o visual que o cartão mostra.
func lookOf(profile user.PublicProfile, server memberprofile.Overrides) user.ProfileLook {
	look := user.ProfileLook{
		BannerColor:        pick(server.BannerColor, profile.BannerColor),
		NameStyle:          profile.NameStyle,
		ProfileTheme:       profile.ProfileTheme,
		NameplateURL:       nameplateOf(profile, server),
		AvatarDecorationID: decorationOf(profile, server),
	}
	if server.NameStyle != nil {
		look.NameStyle = *server.NameStyle
	}
	if look.NameStyle.Font == "" {
		look.NameStyle = namestyle.Default()
	}
	if server.ProfileTheme != nil {
		look.ProfileTheme = *server.ProfileTheme
	}
	return look
}

func pick(first, second *string) *string {
	if first != nil {
		return first
	}
	return second
}

// nameplateOf: NameplateURL do servidor já é a faixa efetiva quando ela depende
// dele; vazia com um modo escolhido lá quer dizer "sem faixa neste servidor".
func nameplateOf(profile user.PublicProfile, server memberprofile.Overrides) *string {
	if server.NameplateMode != nil {
		return server.NameplateURL
	}
	return pick(server.NameplateURL, profile.NameplateURL)
}

func decorationOf(profile user.PublicProfile, server memberprofile.Overrides) *string {
	id := pick(server.AvatarDecorationID, profile.AvatarDecorationID)
	if id == nil || !cosmetics.ValidDecoration(*id) {
		return nil
	}
	return id
}
