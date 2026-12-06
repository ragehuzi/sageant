import json
import logging
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import config
from agent import ask
from tools import AuthExpired

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
log = logging.getLogger("sageant.server")

# Limits so one request cannot be huge
MAX_BODY_BYTES = 64 * 1024
MAX_MESSAGES = 40
MAX_CONTENT_CHARS = 4000


class Handler(BaseHTTPRequestHandler):
    def _cors(self):
        # Allow the browser only from the sites listed in AGENT_ALLOWED_ORIGINS
        origin = (self.headers.get("Origin") or "").rstrip("/")
        if origin and origin in config.AGENT_ALLOWED_ORIGINS:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
            self.send_header("Access-Control-Allow-Headers", "Authorization, Content-Type")
            self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")

    def _send(self, status, data):
        body = json.dumps(data).encode("utf-8")
        self.send_response(status)
        self._cors()
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        # Browser pre-check before a cross-site POST
        self.send_response(204)
        self._cors()
        self.end_headers()

    def do_POST(self):
        if self.path != "/chat":
            return self._send(404, {"message": "Not found."})

        # The signed-in person's Sageant token
        auth = self.headers.get("Authorization") or ""
        if not auth.startswith("Bearer ") or not auth[7:].strip():
            return self._send(401, {"message": "Please sign in again."})
        token = auth[7:].strip()

        # Read and check the body: {"messages": [{"role": "user"|"assistant", "content": "..."}]}
        length = int(self.headers.get("Content-Length") or 0)
        if length <= 0 or length > MAX_BODY_BYTES:
            return self._send(400, {"message": "The message is empty or too long."})
        try:
            messages = json.loads(self.rfile.read(length)).get("messages")
        except (ValueError, AttributeError):
            return self._send(400, {"message": "The request is not valid JSON."})
        error = _check_messages(messages)
        if error:
            return self._send(400, {"message": error})

        try:
            reply = ask([{"role": m["role"], "content": m["content"]} for m in messages], token)
        except AuthExpired:
            return self._send(401, {"message": "Your session has expired. Please sign in again."})
        except Exception:
            # Hugging Face or the API failed; details go to the log, not the browser
            log.exception("chat failed")
            return self._send(502, {"message": "The assistant could not answer right now. Please try again."})

        return self._send(200, {"reply": reply})

    def log_message(self, fmt, *args):
        # One short line per request, never headers (they hold the token)
        log.info("%s %s", self.command, self.path)


def _check_messages(messages):
    # Returns an error sentence, or None when the chat is fine
    if not isinstance(messages, list) or not messages:
        return "messages must be a non-empty list."
    if len(messages) > MAX_MESSAGES:
        return f"The chat is too long. Start a new chat (max {MAX_MESSAGES} messages)."
    for m in messages:
        if not isinstance(m, dict) or m.get("role") not in ("user", "assistant"):
            return "Each message needs a role of user or assistant."
        if not isinstance(m.get("content"), str) or not m["content"].strip():
            return "Each message needs some text."
        if len(m["content"]) > MAX_CONTENT_CHARS:
            return f"A message is too long (max {MAX_CONTENT_CHARS} characters)."
    if messages[-1]["role"] != "user":
        return "The last message must be from the user."
    return None


if __name__ == "__main__":
    server = ThreadingHTTPServer((config.AGENT_HOST, config.AGENT_PORT), Handler)
    log.info("Sageant agent listening on http://%s:%s", config.AGENT_HOST, config.AGENT_PORT)
    server.serve_forever()
