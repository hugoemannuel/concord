package apidoc

import (
	"gin-quickstart/backend/internal/botcommand"
	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/richmessage"
)

// Os formatos que um bot manda. Os que ele recebe saem dos tipos (types.go); os de
// mandar aceitam mais (cor em texto, emoji como objeto), então são escritos aqui.
var handWritten = map[string]object{
	"NovoEmbed": fields([]field{
		text("title", "").max(256), text("description", "Aceita a formatação do chat e [texto](https://endereço).").max(4096), text("url", "Link do título."),
		{name: "color", schema: object{"type": []any{"integer", "string"}, "description": "Inteiro ou \"#rrggbb\"."}},
		text("timestamp", "Data em ISO 8601."),
		nested("author", "", text("name", "").max(256).must(), text("url", ""), text("icon_url", "")),
		nested("footer", "", text("text", "").max(2048).must(), text("icon_url", "")),
		nested("image", "Imagem grande.", text("url", "https://, ou attachment://nome num webhook com arquivo.").must()),
		nested("thumbnail", "Imagem pequena, no canto.", text("url", "").must()),
		list("fields", "", fields([]field{text("name", "").max(256).must(), text("value", "").max(1024).must(), flag("inline", "Lado a lado.")})).max(richmessage.MaxFields),
	}),
	"NovaLinha": fields([]field{
		{name: "type", schema: object{"const": richmessage.TypeRow}, required: true},
		list("components", "De 1 a 5 botões, ou uma lista sozinha.", object{"anyOf": []any{ref("NovoBotao"), ref("NovaLista")}}).max(richmessage.MaxButtonsInRow).must(),
	}),
	"NovoBotao": fields([]field{
		{name: "type", schema: object{"const": richmessage.TypeButton}, required: true},
		integer("style", "1 azul, 2 cinza, 3 verde, 4 vermelho, 5 link. Sem o campo, 1.").min(1).max(richmessage.StyleLink),
		text("label", "Obrigatório sem emoji.").max(80), text("emoji", "Um emoji: \"🎉\"."),
		text("custom_id", "Volta no evento do clique; único na mensagem. Obrigatório nos estilos 1 a 4.").max(100),
		text("url", "Obrigatório no estilo 5."), flag("disabled", ""),
	}),
	"NovaLista": fields([]field{
		{name: "type", schema: object{"const": richmessage.TypeSelect}, required: true},
		text("custom_id", "").max(100).must(), text("placeholder", "").max(150),
		integer("min_values", "Padrão 1.").min(0).max(richmessage.MaxOptions), integer("max_values", "Padrão 1.").min(1).max(richmessage.MaxOptions), flag("disabled", ""),
		list("options", "", fields([]field{text("label", "").max(100).must(), text("value", "").max(100).must(), text("description", "").max(100), text("emoji", ""), flag("default", "")})).max(richmessage.MaxOptions).must(),
	}),
	"MencoesPermitidas": fields([]field{
		list("parse", "Quem o texto pode avisar. Sem o campo, só pessoas; [] não avisa ninguém. roles e everyone ainda pedem a permissão.", object{"enum": []any{"users", "roles", "everyone"}}),
	}),
	"NovoComando": fields([]field{
		text("name", "De 1 a 32 letras minúsculas, números, - ou _.").max(32).must(), text("description", "").max(100).must(),
		list("options", "", fields([]field{
			text("name", "").max(32).must(), text("description", "").max(100).must(),
			oneOf("type", "", botcommand.String, botcommand.Integer, botcommand.Number, botcommand.Boolean, botcommand.User, botcommand.Channel, botcommand.Role).must(),
			flag("required", ""),
			list("choices", "Escolhas prontas (string, integer e number).", fields([]field{text("name", "").max(100).must(), {name: "value", schema: object{"type": []any{"string", "number"}}, required: true}})).max(botcommand.MaxChoices),
			number("min", "O menor valor; em string, o menor tamanho."), number("max", "O maior valor; em string, o maior tamanho."),
		})).max(botcommand.MaxOptions),
	}),
	"CampoDeModal": fields([]field{
		text("id", "").max(100).must(), text("label", "").max(45).must(), oneOf("style", "short é uma linha; long, várias.", "short", "long"),
		flag("required", ""), text("placeholder", "").max(100), integer("max_length", "").min(1).max(botcommand.MaxText),
	}),
}

// richFields: o que só bot (e, em parte, webhook) pode mandar numa mensagem.
var richFields = []field{
	list("embeds", "Cartões; só de bot e webhook. Até 6.000 letras somadas.", ref("NovoEmbed")).max(richmessage.MaxEmbeds),
	list("components", "Botões e listas; só de bot (webhook: só botão de link).", ref("NovaLinha")).max(richmessage.MaxRows),
	refers("allowed_mentions", "MencoesPermitidas"),
}

// withRich junta os campos de mensagem rica aos próprios.
func withRich(own ...field) []field { return append(own, richFields...) }

var contentField = text("content", "O texto, com a formatação do chat.").max(message.MaxMessageLength)
