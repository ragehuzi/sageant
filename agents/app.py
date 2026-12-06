"""Sageant agent service. Run: uvicorn app:app --port 8000 (from the agents folder)."""
from fastapi import FastAPI, Header
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

import llm
import supervisor
from api_client import SageantApi, ToolError

app = FastAPI(title="Sageant agents")


class RunRequest(BaseModel):
    request: str = Field(min_length=1, max_length=1000)


@app.get("/agents/health")
def health():
    return {"ok": True, "router": "llm" if llm.enabled() else "rules", "agents": "crewai" if llm.enabled() else "rules"}


# POST /agents/run  body: { "request": "Check the new orders" }  header: Authorization: Bearer <token>
@app.post("/agents/run")
def run(req: RunRequest, authorization: str | None = Header(default=None)):
    if not authorization or not authorization.lower().startswith("bearer "):
        return JSONResponse({"message": "Please sign in again."}, status_code=401)

    api = SageantApi(authorization)
    try:
        return supervisor.handle(api, req.request.strip())
    except ToolError as err:
        if err.status == 401:
            return JSONResponse({"message": "Your session ended. Please sign in again."}, status_code=401)
        # the run could not even start (e.g. the API is down)
        return JSONResponse({"message": str(err)}, status_code=502)
    finally:
        api.close()
