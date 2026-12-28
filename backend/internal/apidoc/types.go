package apidoc

import (
	"encoding"
	"encoding/json"
	"fmt"
	"reflect"
	"strings"
	"time"
)

// types vira o esquema dos tipos Go que a API devolve: campo novo no código
// aparece na referência sozinho.
type types struct {
	named object
	// owner: de que tipo é cada nome, para dois tipos com o mesmo nome não se
	// misturarem.
	owner map[string]reflect.Type
}

func newTypes() *types {
	t := &types{named: object{}, owner: map[string]reflect.Type{}}
	t.named["Erro"] = fields([]field{
		text("error", "O que houve, para gente ler.").must(),
		text("code", "Código estável, para o programa decidir."),
		integer("retry_after", "Segundos até poder tentar de novo (429)."),
		text("scope", "O escopo que falta (missing_scope)."),
		list("errors", "Um item por campo errado (invalid_message).", fields([]field{text("path", "").must(), text("message", "").must()})),
	})
	for name, schema := range handWritten {
		t.named[name] = schema
	}
	return t
}

// renamed: tipos cujo nome em Go diz pouco fora do pacote, ou se repete.
var renamed = map[string]string{
	"message.Author": "Autor", "message.Message": "Mensagem", "message.Attachment": "Anexo", "message.Poll": "Enquete",
	"channel.Channel": "Canal", "permission.Role": "Cargo", "server.Server": "Servidor", "server.ServerMember": "Membro",
	"botapp.Bot": "Bot", "botapp.PublicBot": "BotPublico", "botapp.BotServer": "ServidorDoBot", "botapp.Installed": "Instalacao",
	"webhook.Webhook": "Webhook", "botrules.Report": "ConferenciaDasRegras", "richmessage.Problem": "Problema", "interaction.Event": "Interacao",
	"richmessage.Embed": "Embed", "richmessage.Row": "Linha", "richmessage.Component": "Componente",
	"richmessage.Option": "OpcaoDaLista", "richmessage.Author": "AutorDoEmbed", "richmessage.Footer": "RodapeDoEmbed", "richmessage.Media": "ImagemDoEmbed", "richmessage.Field": "CampoDoEmbed",
	"botcommand.Command": "Comando", "botcommand.Option": "OpcaoDoComando", "botcommand.Choice": "Escolha",
	"interaction.User": "QuemUsou", "interaction.Member": "MembroDaInteracao", "interaction.Message": "MensagemDaInteracao",
	"interaction.CommandUse": "ComandoUsado", "interaction.ComponentUse": "ComponenteUsado", "interaction.ModalUse": "ModalEnviado",
	"serverprofile.Theme": "FundoDoServidor", "serverprofile.ThemeCustom": "FundoFeitoAMao", "audit.Page": "PaginaDaAuditoria",
	"message.Interaction": "InteracaoDaMensagem", "message.InteractionUser": "AutorDaInteracao",
	"topic.Page": "PaginaDeTopicos", "forum.Page": "PaginaDoForum", "forum.Tag": "EtiquetaDoForum",
}

var (
	timeType    = reflect.TypeFor[time.Time]()
	rawType     = reflect.TypeFor[json.RawMessage]()
	textMarshal = reflect.TypeFor[encoding.TextMarshaler]()
)

// of é o esquema de um valor.
func (t *types) of(v any) object {
	if schema, ok := v.(object); ok {
		return schema
	}
	return t.schema(reflect.TypeOf(v))
}

var kinds = map[reflect.Kind]string{
	reflect.String: "string", reflect.Bool: "boolean", reflect.Float32: "number", reflect.Float64: "number",
	reflect.Int: "integer", reflect.Int8: "integer", reflect.Int16: "integer", reflect.Int32: "integer", reflect.Int64: "integer",
	reflect.Uint: "integer", reflect.Uint8: "integer", reflect.Uint16: "integer", reflect.Uint32: "integer", reflect.Uint64: "integer",
}

func (t *types) schema(r reflect.Type) object {
	switch {
	case r == timeType:
		return object{"type": "string", "format": "date-time"}
	case r == rawType:
		return object{}
	case r.Kind() != reflect.Pointer && r.Implements(textMarshal):
		return object{"type": "string"}
	}
	switch r.Kind() {
	case reflect.Pointer:
		return nullable(t.schema(r.Elem()))
	case reflect.Slice, reflect.Array:
		return listOf(t.schema(r.Elem()))
	case reflect.Map:
		return object{"type": "object", "additionalProperties": t.schema(r.Elem())}
	case reflect.Struct:
		return t.structure(r)
	}
	if kind, ok := kinds[r.Kind()]; ok {
		return object{"type": kind}
	}
	return object{}
}

func nullable(s object) object {
	if kind, ok := s["type"].(string); ok {
		s["type"] = []any{kind, "null"}
		return s
	}
	if len(s) == 0 {
		return s
	}
	return object{"anyOf": []any{s, object{"type": "null"}}}
}

// structure: tipo com nome vira um componente; sem nome, vai no lugar.
func (t *types) structure(r reflect.Type) object {
	if r.Name() == "" {
		return t.object(r)
	}
	name := r.String()
	if short, ok := renamed[name]; ok {
		name = short
	} else {
		name = r.Name()
	}
	if owner, ok := t.owner[name]; ok {
		if owner != r {
			panic(fmt.Sprintf("apidoc: %s e %s com o mesmo nome; ponha um em renamed", owner, r))
		}
		return ref(name)
	}
	t.owner[name] = r
	t.named[name] = t.object(r)
	return ref(name)
}

func (t *types) object(r reflect.Type) object {
	properties, required := object{}, []string{}
	t.collect(r, properties, &required)
	s := object{"type": "object", "properties": properties}
	if len(required) > 0 {
		s["required"] = required
	}
	return s
}

// collect junta os campos, os de structs embutidas inclusive. Sem omitempty, o
// campo vem sempre.
func (t *types) collect(r reflect.Type, properties object, required *[]string) {
	for i := range r.NumField() {
		f := r.Field(i)
		tag, options, _ := strings.Cut(f.Tag.Get("json"), ",")
		if f.Anonymous && tag == "" {
			t.collect(f.Type, properties, required)
			continue
		}
		if !f.IsExported() || tag == "-" {
			continue
		}
		if tag == "" {
			tag = f.Name
		}
		properties[tag] = t.schema(f.Type)
		if !strings.Contains(options, "omit") {
			*required = append(*required, tag)
		}
	}
}
