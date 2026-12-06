"""Notification Agent: writes WhatsApp delay notices as drafts. A person approves them before anything is sent."""
from crewai import Agent

from workflow import StateTool

NAME = "notification"


class DraftDelayNotices(StateTool):
    name: str = "draft_delay_notices"
    description: str = (
        "Draft one WhatsApp delay notice for each order check_stock found short. Drafts only: staff approve "
        "before anything is sent, and customers without a number or consent are skipped. Takes no input."
    )

    def done(self) -> bool:
        return super().done() or ("check_stock" in self.state.results and not self.state.short_ids())

    def act(self):
        if "check_stock" not in self.state.results:
            return {"message": "Stock has not been checked yet; nothing drafted.", "draftedCount": 0, "skipped": []}
        ids = self.state.short_ids()
        if not ids:
            return {"message": "No short orders; nothing to draft.", "draftedCount": 0, "skipped": []}
        return self.state.call(NAME, self.name, "POST", "/api/sageant/messages/drafts", {"orderIds": ids, "runId": self.state.run.id})


def make_agent(llm, tools: list[StateTool]) -> Agent:
    return Agent(
        role="Notification Agent",
        goal="Tell customers about delayed orders, only after staff approve each message.",
        backstory="You keep customers informed. You only draft messages; a person always approves them before sending.",
        tools=tools,
        llm=llm,
        allow_delegation=False,
        max_iter=4,
        verbose=False,
    )
