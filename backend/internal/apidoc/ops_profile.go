package apidoc

import (
	"gin-quickstart/backend/internal/badge"
	"gin-quickstart/backend/internal/cosmetics"
	"gin-quickstart/backend/internal/memberprofile"
	"gin-quickstart/backend/internal/namestyle"
	"gin-quickstart/backend/internal/profiletheme"
	"gin-quickstart/backend/internal/user"
)

// choices: uma lista de nomes do domínio como opções de um campo.
func choices(name, desc string, options []string) field {
	return typed(name, "string", desc).with("enum", options)
}

// percent: de 1 a 100; 0 é o padrão do app.
func percent(name, desc string) field { return integer(name, desc).min(0).max(100) }

const anyFrame = "Id de uma moldura (ex.: gato_preto, coroa_real, sakura_caindo)."

var (
	pronounsField = text("pronouns", "").max(user.MaxPronouns)
	bioField      = text("bio", "Sobre mim.").max(user.MaxBio)
	noteField     = text("status_text", "A nota do perfil.").max(user.MaxStatusText)
	bannerColor   = text("banner_color", "#rrggbb.")
	linksField    = list("links", "Sem repetir.", fields([]field{text("url", "http ou https.").max(user.MaxLinkLength).must()})).max(user.MaxLinks)
	nameStyle     = nested("name_style", "Vai inteiro.",
		choices("font", "", namestyle.Fonts).must(), choices("effect", "", namestyle.Effects).must(),
		texts("colors", "#rrggbb. gradient, flow e shadow3d pedem 2; neon, toon, pop e glow, 1; rainbow, fire e chrome, nenhuma; nos outros é opcional.").max(2))
	profileTheme = nested("profile_theme", "O visual do cartão de perfil. Vai inteiro: ajuste que não veio volta ao padrão.",
		choices("border", "", profiletheme.Borders).must(), texts("border_colors", "#rrggbb. solid e neon levam 1; gradient, 2; as outras, nenhuma.").max(2),
		choices("background", "", profiletheme.Backgrounds).must(), texts("background_colors", "#rrggbb. solid leva 1; gradient, 2; os outros, nenhuma.").max(2),
		choices("effect", "", profiletheme.Effects).must(),
		text("effect_color", "#rrggbb."), percent("effect_density", "Padrão 50."), percent("effect_speed", "Padrão 50."),
		choices("border_animation", "", profiletheme.BorderAnimations), integer("border_width", "Padrão 2.").min(0).max(profiletheme.MaxBorderWidth),
		integer("background_angle", "Em graus; padrão 180.").min(0).max(360), choices("texture", "", profiletheme.Textures),
		percent("effect_size", "Padrão 50."), choices("effect_direction", "", profiletheme.EffectDirections), percent("effect_opacity", "Padrão 100."),
		choices("effect_palette", "", profiletheme.EffectPalettes), text("effect_color2", "#rrggbb; a segunda cor da mistura duo."),
		choices("effect_area", "", profiletheme.EffectAreas), percent("effect_glow", "Padrão 0."))
)

const upTo10MB = "Até 10 MB."

var profileOps = map[string]op{
	"GET /api/users/me":          {answer: user.User{}},
	"GET /api/users/:id/profile": {answer: user.PublicProfile{}, note: "Sem amizade nem servidor em comum, username vem vazio. note_music é a música da nota (o trecho, o nome e a duração em milissegundos); ausente, a nota não tem música."},
	"GET /api/users/:id/badges": {answer: struct {
		UserID          string              `json:"user_id"`
		Self            bool                `json:"self"`
		Badges          []badge.PublicBadge `json:"badges"`
		HiddenRemaining int                 `json:"hidden_remaining"`
		Streak          *badge.PublicStreak `json:"streak,omitempty"`
	}{}, note: "Só as que a pessoa já ganhou. Nas suas (self true), cada uma traz também value, progress, next_threshold, next_tier_name e next_at, as datas vêm com a hora, e streak traz longest e at_risk."},
	"PUT /api/users/me/profile": {body: []field{text("display_name", "").max(user.MaxDisplayName).must(), pronounsField, bioField, noteField, bannerColor, linksField, nameStyle, profileTheme}, answer: user.User{},
		note: "Mande o perfil inteiro: campo que não veio fica vazio. Só name_style e profile_theme ficam como estão se não vierem."},
	"PUT /api/users/me/status":       {body: []field{oneOf("status", "", user.StatusOnline, user.StatusIdle, user.StatusDND, user.StatusInvisible).must()}, answer: user.User{}},
	"PUT /api/users/me/status-text":  {body: []field{noteField.must()}, answer: user.User{}, note: "Texto vazio limpa a nota. A música da nota (note_music) fica como está: ela só muda pelo app."},
	"POST /api/users/me/avatar":      {file: imageFile, answer: user.User{}, note: upTo10MB},
	"DELETE /api/users/me/avatar":    {answer: user.User{}},
	"POST /api/users/me/banner":      {file: imageFile, answer: user.User{}, note: upTo10MB},
	"DELETE /api/users/me/banner":    {answer: user.User{}},
	"POST /api/users/me/nameplate":   {file: imageFile, answer: user.User{}, note: "A faixa é a imagem atrás do nome nas listas. Enviar já passa a usá-la (modo custom). " + upTo10MB},
	"DELETE /api/users/me/nameplate": {answer: user.User{}},
	"PUT /api/users/me/nameplate-mode": {body: []field{oneOf("mode", "off: sem faixa; banner: usa o seu banner; custom: a imagem enviada.", cosmetics.ModeOff, cosmetics.ModeBanner, cosmetics.ModeCustom).must()}, answer: user.User{},
		note: "custom só vale depois de enviar uma imagem em /nameplate."},
	"PUT /api/users/me/decoration":    {body: []field{text("preset_id", anyFrame+" null tira.").orNull().must()}, answer: user.User{}},
	"DELETE /api/users/me/decoration": {answer: user.User{}},

	"GET /api/servers/:id/my-profile": {answer: memberprofile.View{}, note: "profile só traz o que é diferente do seu perfil comum. A nota vale inteira: com status_text próprio, note_music é a música só deste servidor, e ausente quer dizer sem música."},
	"PATCH /api/servers/:id/my-profile": {
		body: []field{pronounsField.orNull(), bioField.orNull(), noteField.orNull(), bannerColor.orNull(), linksField.orNull(), nameStyle.orNull(), profileTheme.orNull(),
			oneOf("nameplate_mode", "off: sem faixa; banner: usa o banner; custom: a imagem enviada.", cosmetics.ModeOff, cosmetics.ModeBanner, cosmetics.ModeCustom, nil).orNull(),
			text("avatar_decoration_id", anyFrame+" none tira só neste servidor.").orNull()},
		answer: memberprofile.View{}, note: "Campo que não veio fica como está; null volta ao do perfil comum (em status_text, junto com a música da nota). O nome no servidor é o apelido, que não muda por aqui."},
	"DELETE /api/servers/:id/my-profile":           {answer: memberprofile.View{}, note: "O apelido fica."},
	"POST /api/servers/:id/my-profile/avatar":      {file: imageFile, answer: memberprofile.View{}, note: upTo10MB},
	"DELETE /api/servers/:id/my-profile/avatar":    {answer: memberprofile.View{}},
	"POST /api/servers/:id/my-profile/banner":      {file: imageFile, answer: memberprofile.View{}, note: upTo10MB},
	"DELETE /api/servers/:id/my-profile/banner":    {answer: memberprofile.View{}},
	"POST /api/servers/:id/my-profile/nameplate":   {file: imageFile, answer: memberprofile.View{}, note: "Enviar já passa a usá-la neste servidor. " + upTo10MB},
	"DELETE /api/servers/:id/my-profile/nameplate": {answer: memberprofile.View{}},
}
