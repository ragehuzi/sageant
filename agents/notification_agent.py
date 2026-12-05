"""Notification Agent: writes WhatsApp delay notices as drafts. A person approves them before anything is sent."""
from api_client import Run


class NotificationAgent:
    name = "notification"
    role = "Notification Agent"
    goal = "Tell customers about delayed orders, only after staff approve each message."

    def __init__(self, run: Run):
        self.run = run

    # tool: draft one delay notice per short order (the API skips customers without a number or consent)
    def draft_delay_notices(self, order_ids: list[int]) -> dict:
        return self.run.tool(
            self.name,
            "draft_delay_notices",
            "POST",
            "/api/sageant/messages/drafts",
            {"orderIds": order_ids, "runId": self.run.id},
        )
