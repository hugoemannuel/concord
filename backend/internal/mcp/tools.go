package mcp

import "slices"

// allTools é a tabela inteira, na ordem em que a IA a lê.
func allTools() []tool {
	return slices.Concat(serverTools, composeTools, messageTools, channelTools, roleTools, memberTools, inviteTools, topicTools, eventTools, expressionTools,
		profileTools, friendTools, botTools, webhookTools, pluginTools)
}
