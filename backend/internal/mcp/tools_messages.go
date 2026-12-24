package mcp

import (
	"context"
	"encoding/base64"
	"errors"
	"net/http"
	"net/url"
	"strings"
	"unicode/utf8"
)

// Onde a mensagem está: canal (ou tópico) ou conversa.
var (
	inChannel      = id("channel_id", "Canal, tópico ou post.")
	inConversation = id("conversation_id", "DM ou grupo.")
	messageID      = id("message_id", "").must()
)

const (
	roomChannel      = "/api/channels/{channel_id}"
	roomConversation = "/api/conversations/{conversation_id}"
)

// inRoom: a mesma rota no canal e na conversa.
func inRoom(method, suffix string) []string {
	return []string{method + " " + roomChannel + suffix, method + " " + roomConversation + suffix}
}

var messageTools = []tool{
	{
		name: "ler_mensagens", title: "Ler mensagens", desc: "Lê as mensagens de um canal, tópico ou conversa, da mais nova para a mais antiga. Página seguinte: before = id da última.",
		params: []param{inChannel, inConversation, integer("limit", "Padrão 25.").min(1).max(100), id("before", "Só as anteriores a esta mensagem."),
			id("after", "Só as posteriores a esta mensagem."), id("around", "Em volta desta mensagem.")},
		routes: inRoom("GET", "/messages"), run: readMessages, example: `{"channel_id":"…","limit":20}`,
	},
	{
		name: "buscar_mensagens", title: "Buscar mensagens", desc: "Busca num servidor inteiro ou numa conversa, por texto e filtros. Mande pelo menos um filtro.",
		params: []param{id("server_id", ""), inConversation, text("q", `Palavras; "entre aspas" busca a frase.`).max(500), text("from", "@ ou id de quem escreveu."),
			text("in", "Nome ou id do canal."), oneOf("has", "", "link", "image", "video", "audio", "file", "poll"), text("mentions", "@ de quem foi mencionado."),
			text("before", "AAAA-MM-DD."), text("after", "AAAA-MM-DD."), text("during", "AAAA-MM-DD."), flag("pinned", ""),
			oneOf("sort", "", "newest", "oldest", "relevance"), integer("limit", "Padrão 25.").min(1).max(50), integer("offset", "").min(0).max(1000)},
		routes: []string{"GET /api/servers/{server_id}/messages/search", "GET " + roomConversation + "/messages/search"},
		run:    searchMessages, example: `{"server_id":"…","q":"reunião","from":"ana"}`,
	},
	{
		name: "mandar_mensagem", title: "Mandar mensagem", desc: "Manda uma mensagem como a pessoa, num canal, tópico ou conversa.", effect: writes,
		params: append([]param{inChannel, inConversation}, messageParams...),
		routes: append(inRoom("POST", "/messages"), inRoom("POST", "/attachments")...),
		run:    sendMessage, shape: sent, example: `{"channel_id":"…","content":"Oi, gente!"}`,
	},
	{
		name: "mandar_dm", title: "Mandar mensagem direta", desc: "Manda uma DM para uma pessoa (abre a conversa se precisar). Só para amigos ou quem divide um servidor.", effect: writes,
		params: append([]param{id("user_id", "Quem recebe.").must()}, messageParams...),
		routes: []string{"GET /api/conversations/with/{user_id}", "POST " + roomConversation + "/messages", "POST " + roomConversation + "/attachments"},
		run:    sendDirect, shape: sent,
	},
	{
		name: "editar_mensagem", title: "Editar mensagem", desc: "Troca o texto inteiro de uma mensagem da própria pessoa.", effect: writes,
		params: []param{inChannel, inConversation, messageID, text("content", "O texto novo inteiro.").max(4000).must()},
		routes: inRoom("PATCH", "/messages/{message_id}"), shape: sent,
	},
	{
		name: "apagar_mensagem", title: "Apagar mensagem", desc: "Apaga uma mensagem e os anexos dela. Não tem volta. A de outra pessoa pede Gerenciar mensagens.", effect: destroys,
		params: []param{inChannel, inConversation, messageID}, routes: inRoom("DELETE", "/messages/{message_id}"), shape: done,
	},
	{
		name: "reagir", title: "Reagir", desc: "Põe ou tira a reação da pessoa numa mensagem.", effect: writes,
		params: []param{inChannel, inConversation, messageID, text("emoji", "Um emoji (👍) ou, do servidor, <:id_do_emoji>.").max(60).must(), flag("remove", "true tira a reação.")},
		routes: append(inRoom("POST", "/messages/{message_id}/reactions"), inRoom("DELETE", "/messages/{message_id}/reactions")...), run: react, shape: done,
	},
	{
		name: "encaminhar_mensagem", title: "Encaminhar mensagem", desc: "Encaminha uma mensagem para outro canal ou conversa.", effect: writes,
		params: []param{inChannel, inConversation, messageID, id("to_channel_id", "Destino."), id("to_conversation_id", "Destino."), text("comment", "Vai como outra mensagem, depois.").max(4000)},
		routes: inRoom("POST", "/messages/{message_id}/forward"), run: forward, shape: sent,
	},
	{
		name: "ver_fixadas", title: "Ver mensagens fixadas", desc: "Lista as mensagens fixadas de um canal.",
		params: []param{inChannel.must()}, routes: []string{"GET " + roomChannel + "/pins"}, shape: each(shapeMessage),
	},
	{
		name: "fixar_mensagem", title: "Fixar mensagem", desc: "Fixa (ou desafixa) uma mensagem do canal. Pede Gerenciar mensagens.", effect: writes,
		params: []param{inChannel.must(), messageID, flag("unpin", "true desafixa.")},
		routes: []string{"PUT " + roomChannel + "/pins/{message_id}", "DELETE " + roomChannel + "/pins/{message_id}"}, run: toggle("unpin"), shape: done,
	},
	{
		name: "tirar_previas", title: "Tirar prévias de link", desc: "Tira as prévias de link de uma mensagem da própria pessoa. Não dá para voltar.", effect: destroys,
		params: []param{inChannel, inConversation, messageID}, routes: inRoom("POST", "/messages/{message_id}/suppress-embeds"), shape: done,
	},
	{
		name: "abrir_anexo", title: "Abrir anexo", desc: "Mostra uma imagem anexada, ou o texto de um arquivo de texto. O id vem em attachments.",
		params: []param{id("attachment_id", "").must()}, routes: []string{"GET /api/media/token"}, run: openAttachment,
	},
	{
		name: "criar_enquete", title: "Criar enquete", desc: "Cria uma enquete num canal ou conversa.", effect: writes,
		params: []param{inChannel, inConversation, text("question", "").max(300).must(),
			list("answers", "De 2 a 10.", objectSchema(text("text", "").max(55).must(), text("emoji", "Só emoji comum."), text("image_url", "https."))).max(10).must(),
			oneOf("duration_hours", "Padrão 24.", 1, 4, 8, 24, 72, 168, 336), flag("allow_multiselect", "")},
		routes: inRoom("POST", "/polls"), shape: sent, example: `{"channel_id":"…","question":"Jogamos hoje?","answers":[{"text":"Sim"},{"text":"Não"}]}`,
	},
	{
		name: "votar_enquete", title: "Votar numa enquete", desc: "Vota numa enquete, trocando o voto anterior. Lista vazia tira o voto.", effect: writes,
		params: []param{inChannel, inConversation, messageID, list("answer_ids", "Os answer_id da enquete.", schema{"type": "integer"}).must()},
		routes: inRoom("PUT", "/messages/{message_id}/poll/votes"), shape: one(shapePoll),
	},
	{
		name: "encerrar_enquete", title: "Encerrar enquete", desc: "Encerra uma enquete da pessoa. Não reabre.", effect: destroys,
		params: []param{inChannel, inConversation, messageID}, routes: inRoom("POST", "/messages/{message_id}/poll/end"), shape: one(shapePoll),
	},
	{
		name: "listar_conversas", title: "Listar conversas", desc: "Lista as DMs e os grupos, do mais recente ao mais antigo, com as não lidas.",
		params: []param{integer("limit", "Padrão 25.").min(1).max(100), integer("offset", "").min(0).max(100000)}, routes: []string{"GET /api/conversations"}, run: listConversations,
	},
	{
		name: "marcar_como_lida", title: "Marcar conversa como lida", desc: "Marca uma conversa como lida, inteira ou até uma mensagem.", effect: writes,
		params: []param{inConversation.must(), id("message_id", "Até esta; sem ela, tudo.")}, routes: []string{"POST " + roomConversation + "/read"}, shape: done,
	},
	{
		name: "criar_grupo", title: "Criar grupo", desc: "Cria uma conversa em grupo com amigos (até 25 pessoas).", effect: writes,
		params: []param{ids("user_ids", "Pelo menos 2 amigos.").max(24).must(), text("name", "").max(100)},
		routes: []string{"POST /api/conversations/group", "PUT " + roomConversation}, run: createGroup,
	},
	{
		name: "editar_grupo", title: "Editar grupo", desc: "Muda o nome ou a imagem de um grupo e põe ou tira gente.", effect: destroys,
		params: []param{inConversation.must(), text("name", "").max(100), imageParam("image_url", ""), flag("remove_image", ""), ids("add_user_ids", "Só amigos."), ids("remove_user_ids", "Só o dono tira.")},
		routes: []string{"GET " + roomConversation, "PUT " + roomConversation, "POST " + roomConversation + "/icon", "DELETE " + roomConversation + "/icon", "POST " + roomConversation + "/members", "DELETE " + roomConversation + "/members/{user_id}"},
		run:    editGroup,
	},
	{
		name: "sair_do_grupo", title: "Sair do grupo", desc: "Tira a própria pessoa de um grupo. Se ela é a última, o grupo e as mensagens somem.", effect: destroys,
		params: []param{inConversation.must()}, routes: []string{"DELETE " + roomConversation + "/members/{user_id}"},
		run: func(ctx context.Context, c *caller, a args) (any, error) {
			return c.api(ctx, "DELETE "+roomConversation+"/members/{user_id}", a.plus("user_id", "me"), nil, nil)
		}, shape: done,
	},
}

var messageParams = []param{
	text("content", "Aceita markdown, @usuario e emoji.").max(4000), id("reply_to_id", "Responde a esta mensagem."),
	list("image_urls", "Imagens para anexar: endereço https ou data:image/png;base64,…", schema{"type": "string"}).max(10),
	id("sticker_id", ""), text("gif_url", "https."), ids("mention_role_ids", "Cargos citados no texto como @nome-do-cargo."),
}

func readMessages(ctx context.Context, c *caller, a args) (any, error) {
	route, err := tool{routes: inRoom("GET", "/messages")}.pick(a)
	if err != nil {
		return nil, err
	}
	limit := a.number("limit", 25)
	value, err := c.api(ctx, route, a, toQuery(args(a.only("before", "after", "around")).plus("limit", limit)), nil)
	if err != nil {
		return nil, err
	}
	all := items(value)
	shown := prefix(items(each(shapeMessage)(all)))
	out := map[string]any{"messages": shown}
	if n := len(shown); n > 0 && (n < len(all) || n == limit) {
		out["mais"] = "para continuar, before=" + str(obj(all[n-1]), "id")
	}
	if len(all) == 0 {
		out["aviso"] = "nada aqui (ou a pessoa não pode ver o histórico deste canal)"
	}
	return out, nil
}

func searchMessages(ctx context.Context, c *caller, a args) (any, error) {
	t := tool{routes: []string{"GET /api/servers/{server_id}/messages/search", "GET " + roomConversation + "/messages/search"}}
	route, err := t.pick(a)
	if err != nil {
		return nil, err
	}
	// Tópicos e fóruns entram, e as datas são as de Brasília.
	query := toQuery(a.without(t.pathArgs()...))
	query.Set("topics", "1")
	query.Set("tz_offset", "-180")
	value, err := c.api(ctx, route, a, query, nil)
	if err != nil {
		return nil, err
	}
	out := obj(under(shapeMessage, "results")(value))
	results := items(out["results"])
	shown := prefix(results)
	out["results"] = shown
	if next := a.number("offset", 0) + len(shown); next < int(number(out["total"])) {
		out["mais"] = "para continuar, offset=" + itoa(next)
	}
	return out, nil
}

// attach sobe as imagens na sala e devolve os ids. route é a rota de anexos dela.
func attach(ctx context.Context, c *caller, a args, route string) ([]any, error) {
	var uploaded []any
	for _, raw := range a.strs("image_urls") {
		value, err := c.sendImage(ctx, raw, func(img image) (any, error) { return c.upload(ctx, route, a, nil, img, nil) })
		if err != nil {
			return nil, err
		}
		uploaded = append(uploaded, obj(value)["id"])
	}
	return uploaded, nil
}

func sendMessage(ctx context.Context, c *caller, a args) (any, error) {
	route, err := tool{routes: inRoom("POST", "/messages")}.pick(a)
	if err != nil {
		return nil, err
	}
	body := a.only("content", "reply_to_id", "sticker_id", "gif_url", "mention_role_ids")
	if len(body) == 0 && !a.has("image_urls") {
		return nil, errors.New("a mensagem está vazia: mande content, image_urls, sticker_id ou gif_url")
	}
	uploaded, err := attach(ctx, c, a, strings.Replace(route, "/messages", "/attachments", 1))
	if err != nil {
		return nil, err
	}
	if len(uploaded) > 0 {
		body["attachment_ids"] = uploaded
	}
	return c.api(ctx, route, a, nil, body)
}

func sendDirect(ctx context.Context, c *caller, a args) (any, error) {
	conversation, err := c.get(ctx, "/api/conversations/with/{user_id}", a, nil)
	if err != nil {
		return nil, err
	}
	return sendMessage(ctx, c, a.without("user_id").plus("conversation_id", conversation["id"]))
}

func react(ctx context.Context, c *caller, a args) (any, error) {
	emoji := strings.TrimSpace(a.str("emoji"))
	if utf8.RuneCountInString(emoji) == 0 || (emoji[0] < 0x80 && !strings.HasPrefix(emoji, "<:") && !strings.ContainsAny(emoji, "\u20e3")) {
		return nil, errors.New("emoji: mande o próprio emoji (👍) ou <:id_do_emoji> de listar_emojis, não o nome")
	}
	if a.flag("remove") {
		route, err := tool{routes: inRoom("DELETE", "/messages/{message_id}/reactions")}.pick(a)
		if err != nil {
			return nil, err
		}
		return c.api(ctx, route, a, url.Values{"emoji": {emoji}}, nil)
	}
	route, err := tool{routes: inRoom("POST", "/messages/{message_id}/reactions")}.pick(a)
	if err != nil {
		return nil, err
	}
	return c.api(ctx, route, a, nil, map[string]any{"emoji": emoji})
}

func forward(ctx context.Context, c *caller, a args) (any, error) {
	route, err := tool{routes: inRoom("POST", "/messages/{message_id}/forward")}.pick(a)
	if err != nil {
		return nil, err
	}
	body := a.only("comment")
	if a.has("to_channel_id") == a.has("to_conversation_id") {
		return nil, errors.New("diga um destino só: to_channel_id ou to_conversation_id")
	}
	if a.has("to_channel_id") {
		body["channel_id"] = a["to_channel_id"]
	} else {
		body["conversation_id"] = a["to_conversation_id"]
	}
	return c.api(ctx, route, a, nil, body)
}

// toggle usa a primeira rota, ou a segunda quando o argumento é true.
func toggle(undo string) func(context.Context, *caller, args) (any, error) {
	return func(ctx context.Context, c *caller, a args) (any, error) {
		route := c.routes[0]
		if a.flag(undo) {
			route = c.routes[1]
		}
		return c.api(ctx, route, a, nil, nil)
	}
}

const maxPicture = 3 << 20

// openAttachment mostra o anexo sem entregar à IA o endereço dele: o token de
// mídia abriria todos os anexos que a pessoa vê.
func openAttachment(ctx context.Context, c *caller, a args) (any, error) {
	token, err := c.get(ctx, "/api/media/token", nil, nil)
	if err != nil {
		return nil, err
	}
	path := "/api/media/" + url.PathEscape(a.str("attachment_id"))
	status, header, data, err := c.raw(ctx, http.MethodGet, path, url.Values{"token": {str(token, "token")}}, "", nil)
	if err != nil {
		return nil, err
	}
	kind, _, _ := strings.Cut(header.Get("Content-Type"), ";")
	switch {
	case status >= 400:
		return nil, errors.New("o anexo não existe ou a pessoa não pode ver")
	case strings.HasPrefix(kind, "image/") && len(data) <= maxPicture:
		return media{kind: kind, data: base64.StdEncoding.EncodeToString(data), info: map[string]any{"attachment_id": a.str("attachment_id")}}, nil
	case utf8.Valid(data) && !strings.HasPrefix(kind, "image/"):
		return map[string]any{"tipo": kind, "texto": string(data)}, nil
	}
	return nil, errors.New("só dá para abrir por aqui imagem de até 3 MB e arquivo de texto (este é " + kind + ")")
}

func listConversations(ctx context.Context, c *caller, a args) (any, error) {
	all, err := c.list(ctx, "/api/conversations", nil, url.Values{"include_groups": {"1"}})
	if err != nil {
		return nil, err
	}
	return page(all, a, shapeConversation), nil
}

// page corta uma lista que a API devolve inteira.
func page(all []any, a args, shape func(map[string]any) any) map[string]any {
	offset, limit := a.number("offset", 0), a.number("limit", 25)
	start := min(offset, len(all))
	end := min(start+limit, len(all))
	shown := prefix(items(each(shape)(all[start:end])))
	end = start + len(shown)
	out := map[string]any{"itens": shown, "total": len(all)}
	if end < len(all) {
		out["mais"] = "para continuar, offset=" + itoa(end)
	}
	return out
}

func shapeConversation(m map[string]any) any {
	out := args(m).only("id", "type", "name", "unread_count")
	if other := obj(m["other_user"]); other != nil {
		out["with"], out["user_id"] = person(other), other["id"]
	} else {
		var names []any
		for _, member := range items(m["members"]) {
			names = append(names, person(member))
		}
		out["members"] = names
	}
	if last := obj(m["last_message"]); last != nil {
		out["last_message"] = map[string]any{"content": excerpt(str(last, "content"), 100), "created_at": last["created_at"]}
	}
	return out
}

func createGroup(ctx context.Context, c *caller, a args) (any, error) {
	if len(a.strs("user_ids")) < 2 {
		return nil, errors.New("um grupo precisa de pelo menos 2 amigos; com uma pessoa só, use mandar_dm")
	}
	group, err := c.api(ctx, "POST /api/conversations/group", a, nil, a.only("user_ids"))
	if err != nil {
		return nil, err
	}
	out := args(obj(group)).only("id", "type")
	steps := newSteps()
	if a.has("name") {
		steps.do("nome", func() (any, error) {
			return c.api(ctx, "PUT "+roomConversation, args{"conversation_id": out["id"]}, nil, a.only("name"))
		})
	}
	return steps.with(out), nil
}

func editGroup(ctx context.Context, c *caller, a args) (any, error) {
	steps := newSteps()
	if a.has("name") {
		steps.do("nome", func() (any, error) { return c.api(ctx, "PUT "+roomConversation, a, nil, a.only("name")) })
	}
	steps.image(ctx, c, a, roomConversation+"/icon", "image_url", "remove_image", nil)
	if users := a.strs("add_user_ids"); len(users) > 0 {
		steps.do("entraram", func() (any, error) {
			return c.api(ctx, "POST "+roomConversation+"/members", a, nil, map[string]any{"user_ids": users})
		})
	}
	for _, user := range a.strs("remove_user_ids") {
		steps.do("saiu "+user, func() (any, error) {
			return c.api(ctx, "DELETE "+roomConversation+"/members/{user_id}", a.plus("user_id", user), nil, nil)
		})
	}
	if err := steps.err(); err != nil {
		return nil, err
	}
	group, err := c.get(ctx, roomConversation, a, nil)
	if err != nil {
		return nil, err
	}
	return steps.with(shapeConversation(group)), nil
}
