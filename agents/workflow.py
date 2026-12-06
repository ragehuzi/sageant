"""Shared state for one run and the base class for the CrewAI tools.

The tools take no free arguments from the LLM: what they act on (which orders to tag or notify,
which order to look up) comes from earlier tool results or from the request itself. Each tool runs
at most once per run, so an agent that repeats itself can't tag twice or draft two messages."""
import json

from crewai.tools import BaseTool
from pydantic import BaseModel, PrivateAttr

from api_client import Run, ToolError

SHORTAGE_TAG = "stock-shortage"


class NoArgs(BaseModel):
    """Tools take no input; everything they need is in the run state."""


class RunState:
    """What the tools of one run share: the logged run, the results so far and the first error."""

    def __init__(self, run: Run, order_number: str | None = None):
        self.run = run
        self.order_number = order_number
        self.results: dict = {}
        self.error: ToolError | None = None
        self.engine = "none"  # rules, crewai or crewai+fallback

    def call(self, agent: str, tool: str, method: str, path: str, body: dict | None = None):
        """One logged API call, made once per run. Returns the API's answer, or raises ToolError."""
        if self.error:
            raise self.error
        if tool not in self.results:
            try:
                self.results[tool] = self.run.tool(agent, tool, method, path, body)
            except ToolError as err:
                self.error = err
                raise
        return self.results[tool]

    def short_ids(self) -> list[int]:
        checked = self.results.get("check_stock") or {"orders": []}
        return [o["orderId"] for o in checked["orders"] if o["status"] == "short"]


class StateTool(BaseTool):
    """A CrewAI tool bound to one run. Subclasses implement act(); the agent sees a short JSON answer."""

    args_schema: type[BaseModel] = NoArgs
    _state: RunState = PrivateAttr()

    def __init__(self, state: RunState, **kwargs):
        super().__init__(**kwargs)
        self._state = state

    @property
    def state(self) -> RunState:
        return self._state

    def act(self):
        raise NotImplementedError

    def done(self) -> bool:
        """True once this tool has nothing left to do in this run."""
        return self.name in self.state.results

    def _run(self, **_ignored) -> str:
        try:
            return _brief(self.act())
        except ToolError as err:
            # the supervisor reads state.error after the crew; the agent is told to stop
            return f"ERROR: {err}. Stop and report this error."


def run_missing(tools: list[StateTool]):
    """Runs, in order, any step the agents skipped. Without an LLM this runs the whole workflow."""
    for tool in tools:
        if tool.state.error:
            raise tool.state.error
        if not tool.done():
            tool.act()


def _brief(data, limit: int = 2000) -> str:
    text = json.dumps(data, ensure_ascii=False, default=str)
    return text if len(text) <= limit else text[:limit] + "... (cut)"
