"""Um bot da Salinha em Python: um comando com botão e a resposta a quem o menciona.

Precisa de Python 3.10 ou mais novo e de um pacote:  pip install websockets
Rode com:  SALINHA_TOKEN=sb_... python bot.py
(no Windows, no PowerShell:  $env:SALINHA_TOKEN="sb_..."; python bot.py)
"""
import asyncio
import json
import os
import random
import time
import urllib.error
import urllib.parse
import urllib.request

from websockets.asyncio.client import connect
from websockets.exceptions import ConnectionClosed

TOKEN = os.environ["SALINHA_TOKEN"]
API = os.environ.get("SALINHA_URL", "https://app-salinha.bhrx.com.br").rstrip("/") + "/api"

COMMANDS = [
    {
        "name": "dado",
        "description": "Rola um dado",
        "options": [{"name": "lados", "description": "Quantos lados", "type": "integer", "min": 2, "max": 100}],
    }
]


def request(method, path, body=None):
    """Um pedido à API. No 429, espera o que a Salinha pede e tenta de novo."""
    # O endereço de uma interação já leva a autorização dela: o token do bot não vai.
    headers = {"Content-Type": "application/json", "User-Agent": "salinha-bot"}
    if not path.startswith("/interactions/"):
        headers["Authorization"] = f"Bot {TOKEN}"
    data = None if body is None else json.dumps(body).encode()
    for _ in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(API + path, data, headers, method=method)) as answer:
                raw = answer.read()
                return json.loads(raw) if raw else None
        except urllib.error.HTTPError as error:
            try:
                problem = json.loads(error.read())
            except ValueError:  # servidor reiniciando: a resposta não é JSON
                problem = {}
            if error.code == 401:
                raise SystemExit("O token do bot não vale. Gere outro em Configurações > Bots e API.") from None
            if error.code != 429 or problem.get("retry_after", 1) > 30:
                raise RuntimeError(f"A Salinha recusou ({error.code}): {problem.get('error')}") from None
            time.sleep(problem.get("retry_after", 1))
    raise RuntimeError("Pedidos demais.")


async def api(method, path, body=None):
    """O pedido roda ao lado, para o bot não parar de ouvir enquanto espera."""
    return await asyncio.to_thread(request, method, path, body)


async def answer(interaction, kind, data):
    """Responde a um comando ou botão: o prazo é de 3 segundos."""
    return await api("POST", f"/interactions/{interaction['id']}/{interaction['token']}/callback", {"type": kind, "data": data})


def roll(sides):
    again = {"type": 2, "style": 1, "label": "De novo", "custom_id": f"de-novo:{sides}"}
    return {"content": f"Deu {random.randint(1, sides)}!", "components": [{"type": 1, "components": [again]}]}


async def on_interaction(event):
    if event["type"] == "command" and event["command"]["name"] == "dado":
        await answer(event, "reply", roll(event["command"]["options"].get("lados", 6)))
    elif event["type"] == "component" and event["component"]["custom_id"].startswith("de-novo:"):
        # update troca a mensagem do botão, em vez de mandar outra.
        await answer(event, "update", roll(int(event["component"]["custom_id"].split(":")[1])))


async def on_message(event):
    message = event["message"]
    if message["author"].get("is_bot"):
        return
    room = f"/channels/{event['channel_id']}" if "channel_id" in event else f"/conversations/{event['conversation_id']}"
    await api("POST", f"{room}/messages", {"content": f"Oi, {message['author']['display_name']}!", "reply_to_id": message["id"]})


HANDLERS = {"interaction.create": on_interaction, "message.create": on_message}


async def handle(handler, data):
    try:
        await handler(data)
    except Exception as error:  # um evento com problema não derruba o bot
        print("Erro:", error)


async def listen():
    """Uma conexão: recebe os eventos até ela cair."""
    gateway = await api("GET", "/bots/@me/gateway")
    tasks = set()
    async with connect(f"{gateway['url']}?ticket={urllib.parse.quote(gateway['ticket'])}") as socket:
        async for raw in socket:
            event = json.loads(raw)
            if event["type"] == "ping":
                await socket.send('{"type":"pong"}')
            elif event["type"] == "ready":
                print(event["data"]["bot"]["name"], "está no ar")
            elif event["type"] in HANDLERS:
                task = asyncio.create_task(handle(HANDLERS[event["type"]], event["data"]))
                tasks.add(task)
                task.add_done_callback(tasks.discard)


async def main():
    registered = False
    wait = 1
    while True:
        since = time.monotonic()
        try:
            if not registered:
                await api("PUT", "/bots/@me/commands", COMMANDS)
                registered = True
            await listen()
        except ConnectionClosed as closed:
            if closed.rcvd and closed.rcvd.code == 4001:
                raise SystemExit("O token do bot não vale mais. Gere outro em Configurações > Bots e API.")
        except Exception as error:  # rede fora ou Salinha reiniciando: tenta de novo
            print("Sem conexão:", error)
        if time.monotonic() - since > 30:
            wait = 1
        await asyncio.sleep(wait + random.random())
        wait = min(wait * 2, 60)


asyncio.run(main())
