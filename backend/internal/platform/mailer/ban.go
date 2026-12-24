package mailer

// ContactEmail: o contato público, o mesmo dos termos (site/termos.html).
const ContactEmail = "contato@salinha.bhrx.com.br"

// AccountBanned monta o e-mail de banimento: quem foi banido não entra mais no
// app, então é por aqui que fica sabendo. servers: o destino dos servidores
// dela, em uma frase (vazio = não tinha nenhum).
func AccountBanned(to, name, reason, servers string) (Message, error) {
	return render(content{
		Subject:   "Sua conta da Salinha foi banida",
		Preheader: "O time da Salinha analisou uma denúncia sobre a sua conta.",
		Title:     "Sua conta foi banida",
		Name:      name,
		Intro:     "O time da Salinha analisou uma denúncia sobre a sua conta e decidiu bani-la por ir contra as regras de conduta. Motivo: " + reason,
		Expires:   servers,
		Note:      "Você não consegue mais entrar com esta conta. Se acha que foi um engano, escreva para " + ContactEmail + ".",
	}, to)
}
