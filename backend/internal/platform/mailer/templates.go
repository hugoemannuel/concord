package mailer

import (
	"bytes"
	_ "embed"
	"fmt"
	"html/template"
	"net/url"
	"strings"
	"time"
)

//go:embed templates/base.html
var baseHTML string

//go:embed templates/icon.png
var iconPNG []byte

// iconCID é o Content-ID do ícone; o base.html o cita como cid:salinha-icon.
const iconCID = "salinha-icon"

var baseTemplate = template.Must(template.New("base").Parse(baseHTML))

// content é o que muda de um e-mail para o outro; o layout é o mesmo.
type content struct {
	Subject   string
	Preheader string
	Title     string
	Name      string
	Intro     string
	Button    string
	// URL vazia: e-mail sem botão (só avisa).
	URL     string
	Expires string
	Note    string
	// IconSrc é typed (template.URL) porque o html/template barra o esquema cid:.
	IconSrc template.URL
}

func render(c content, to string) (Message, error) {
	var html bytes.Buffer
	c.IconSrc = template.URL("cid:" + iconCID)
	if err := baseTemplate.Execute(&html, c); err != nil {
		return Message{}, err
	}
	text := fmt.Sprintf("Olá, %s!\n\n%s\n\n", c.Name, c.Intro)
	if c.URL != "" {
		text += c.Button + ": " + c.URL + "\n\n"
	}
	text += c.Expires + "\n\n" + c.Note + "\n"
	return Message{
		To: to, Subject: c.Subject, HTML: html.String(), Text: text,
		Inline: []Inline{{CID: iconCID, ContentType: "image/png", Data: iconPNG}},
	}, nil
}

// link monta APP_URL + path + ?token=...; o token vai escapado.
func link(appURL, path, token string) string {
	return strings.TrimRight(appURL, "/") + path + "?token=" + url.QueryEscape(token)
}

func lifetime(d time.Duration) string {
	if d >= time.Hour && d%time.Hour == 0 {
		h := int(d / time.Hour)
		if h == 1 {
			return "1 hora"
		}
		return fmt.Sprintf("%d horas", h)
	}
	return fmt.Sprintf("%d minutos", int(d/time.Minute))
}

// VerifyEmail monta o e-mail de confirmação de endereço.
func VerifyEmail(to, name, appURL, token string, ttl time.Duration) (Message, error) {
	return render(content{
		Subject:   "Confirme seu e-mail na Salinha",
		Preheader: "Falta só um passo para confirmar seu e-mail.",
		Title:     "Confirme seu e-mail",
		Name:      name,
		Intro:     "Bem-vindo à Salinha! Confirme que este endereço é seu: é por ele que você recupera a conta se esquecer a senha.",
		Button:    "Confirmar e-mail",
		URL:       link(appURL, "/verify-email", token),
		Expires:   "Este link expira em " + lifetime(ttl) + ".",
		Note:      "Não criou uma conta? Pode ignorar este e-mail com tranquilidade.",
	}, to)
}

// VerifyEmailReminder monta o e-mail de lembrete para contas que ainda não
// confirmaram o endereço.
func VerifyEmailReminder(to, name, appURL, token string, ttl time.Duration) (Message, error) {
	return render(content{
		Subject:   "Falta confirmar seu e-mail na Salinha",
		Preheader: "É por ele que você recupera a conta se esquecer a senha.",
		Title:     "Confirme seu e-mail",
		Name:      name,
		Intro:     "Você criou sua conta na Salinha recentemente, mas ainda não confirmou seu e-mail. Clique no botão abaixo para validar seu endereço: é por ele que você recupera a conta se esquecer a senha.",
		Button:    "Confirmar e-mail",
		URL:       link(appURL, "/verify-email", token),
		Expires:   "Este link expira em " + lifetime(ttl) + ".",
		Note:      "Não criou uma conta? Pode ignorar este e-mail com tranquilidade.",
	}, to)
}

// ResetPassword monta o e-mail de redefinição de senha.
func ResetPassword(to, name, appURL, token string, ttl time.Duration) (Message, error) {
	return render(content{
		Subject:   "Redefinir sua senha da Salinha",
		Preheader: "Recebemos um pedido para redefinir sua senha.",
		Title:     "Redefinir sua senha",
		Name:      name,
		Intro:     "Recebemos um pedido para redefinir a senha da sua conta. Clique no botão abaixo para escolher uma nova.",
		Button:    "Redefinir senha",
		URL:       link(appURL, "/reset-password", token),
		Expires:   "Este link expira em " + lifetime(ttl) + " e só pode ser usado uma vez.",
		Note:      "Não foi você? Ignore este e-mail: sua senha continua a mesma.",
	}, to)
}
