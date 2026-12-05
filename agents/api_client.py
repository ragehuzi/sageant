"""Calls to the Sageant API. Every tool call an agent makes goes through Run.tool, which logs it."""
import time

import httpx

from config import settings


class ToolError(Exception):
    """A call to the API failed; status is the HTTP status (0 = API not reachable)."""

    def __init__(self, message: str, status: int = 0):
        super().__init__(message)
        self.status = status


class SageantApi:
    """Uses the signed-in person's own token, so agents can only do what that person may do."""

    def __init__(self, authorization: str):
        self._client = httpx.Client(
            base_url=settings.api_url,
            headers={"Authorization": authorization},
            verify=settings.verify_tls,
            timeout=30,
        )

    def close(self):
        self._client.close()

    def call(self, method: str, path: str, body: dict | None = None):
        try:
            res = self._client.request(method, path, json=body)
        except httpx.HTTPError as err:
            raise ToolError(f"Can't reach the Sageant API ({err.__class__.__name__}).") from err

        data = None
        if res.content:
            try:
                data = res.json()
            except ValueError:
                data = None

        if res.status_code >= 400:
            message = data.get("message") if isinstance(data, dict) else None
            raise ToolError(message or f"The API answered {res.status_code}.", res.status_code)
        return data


class Run:
    """One agent run. Creates the run in the API and logs each step (the API masks phones and secrets)."""

    def __init__(self, api: SageantApi, request_text: str):
        self.api = api
        self.id = api.call("POST", "/api/sageant/agent-runs", {"requestText": request_text})["runId"]

    def tool(self, agent: str, tool: str, method: str, path: str, body: dict | None = None):
        """Run one allowed API call for an agent and log it as a step."""
        started = time.perf_counter()
        step_input = {"method": method, "path": path, "body": body}
        try:
            output = self.api.call(method, path, body)
        except ToolError as err:
            self._log(agent, tool, step_input, {"error": str(err), "status": err.status}, "error", started)
            raise
        self._log(agent, tool, step_input, output, "ok", started)
        return output

    def note(self, agent: str, tool: str, step_input: dict, output: dict):
        """Log a step that made no API call (e.g. the supervisor choosing an intent)."""
        self._log(agent, tool, step_input, output, "ok", time.perf_counter())

    def finish(self, status: str, summary: str, intent: str | None = None):
        body = {"status": status, "summary": summary}
        if intent:
            body["intent"] = intent
        self.api.call("PATCH", f"/api/sageant/agent-runs/{self.id}", body)

    def _log(self, agent, tool, step_input, output, status, started):
        body = {
            "agent": agent,
            "tool": tool,
            "input": step_input,
            "output": output,
            "status": status,
            "durationMs": int((time.perf_counter() - started) * 1000),
        }
        try:
            self.api.call("POST", f"/api/sageant/agent-runs/{self.id}/steps", body)
        except ToolError:
            pass  # a lost log line must not stop the work itself
