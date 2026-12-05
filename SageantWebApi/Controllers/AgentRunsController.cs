using System.ComponentModel.DataAnnotations;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SageantWebApi.Data;

namespace SageantWebApi.Controllers
{
    // Run history: the agent service writes each run and every tool call here.
    // Inputs and outputs are masked before they are kept. Sample data in memory (no tables yet).
    [Authorize]
    [Route("api/sageant/agent-runs")]
    [ApiController]
    public class AgentRunsController : ControllerBase
    {
        private static readonly string[] Agents = ["supervisor", "order", "inventory", "notification"];
        private static readonly string[] RunStatuses = ["running", "waiting", "done", "failed"];

        private readonly AppDbContext _db;
        private readonly SampleStore _store;

        public AgentRunsController(AppDbContext db, SampleStore store)
        {
            _db = db;
            _store = store;
        }

        private SampleOrg Org => _store.For(Access.OrgId(User));

        private ObjectResult NoPermission(string code) =>
            StatusCode(StatusCodes.Status403Forbidden, new { message = $"Your role does not include {code}." });

        // GET api/sageant/agent-runs  (newest first)
        [HttpGet]
        public async Task<IActionResult> GetAll()
        {
            if (!await Access.Can(User, _db, "agent_runs.read"))
                return NoPermission("agent_runs.read");

            var org = Org;
            lock (org.Gate)
                return Ok(org.Runs.OrderByDescending(r => r.StartedAt).Select(Summary).ToList());
        }

        // GET api/sageant/agent-runs/{id}  (run with all its steps)
        [HttpGet("{id:long}")]
        public async Task<IActionResult> GetOne(long id)
        {
            if (!await Access.Can(User, _db, "agent_runs.read"))
                return NoPermission("agent_runs.read");

            var org = Org;
            lock (org.Gate)
            {
                var run = org.Runs.FirstOrDefault(r => r.RunId == id);
                return run is null ? NotFound(new { message = "Agent run not found." }) : Ok(Detail(run));
            }
        }

        // POST api/sageant/agent-runs
        // body: { "requestText": "Check today's new orders" }  any signed-in person may start a run
        [HttpPost]
        public IActionResult Start([FromBody] StartRunRequest req)
        {
            var text = req.RequestText.Trim();
            if (text.Length == 0)
                return BadRequest(new { message = "Request cannot be empty." });

            var org = Org;
            lock (org.Gate)
            {
                var run = new SampleRun { RunId = org.NextRunId(), RequestText = text, StartedBy = Access.Actor(User) };
                org.Runs.Add(run);
                return StatusCode(StatusCodes.Status201Created, Summary(run));
            }
        }

        // POST api/sageant/agent-runs/{id}/steps
        // body: { "agent": "inventory", "tool": "check_stock", "input": {...}, "output": {...}, "status": "ok", "durationMs": 120 }
        [HttpPost("{id:long}/steps")]
        public IActionResult AddStep(long id, [FromBody] AddStepRequest req)
        {
            if (!Agents.Contains(req.Agent))
                return BadRequest(new { message = "Unknown agent." });
            if (req.Status != "ok" && req.Status != "error")
                return BadRequest(new { message = "Status must be ok or error." });

            var org = Org;
            lock (org.Gate)
            {
                var run = org.Runs.FirstOrDefault(r => r.RunId == id);
                if (run is null)
                    return NotFound(new { message = "Agent run not found." });
                // only the person who started the run may write to it
                if (run.StartedBy != Access.Actor(User))
                    return NoPermission("this run");
                if (run.Status is "done" or "failed")
                    return Conflict(new { message = "This run has finished." });

                var step = new SampleStep
                {
                    StepNo = run.Steps.Count + 1,
                    Agent = req.Agent,
                    Tool = req.Tool.Trim(),
                    Input = Mask.Text(Json(req.Input)),
                    Output = Mask.Text(Json(req.Output)),
                    Status = req.Status,
                    DurationMs = req.DurationMs
                };
                run.Steps.Add(step);
                return StatusCode(StatusCodes.Status201Created, StepRow(step));
            }
        }

        // PATCH api/sageant/agent-runs/{id}
        // body: { "intent": "check_orders", "status": "waiting", "summary": "..." }  send only what changes
        [HttpPatch("{id:long}")]
        public IActionResult Update(long id, [FromBody] UpdateRunRequest req)
        {
            if (req.Status is not null && !RunStatuses.Contains(req.Status))
                return BadRequest(new { message = "Unknown status." });

            var org = Org;
            lock (org.Gate)
            {
                var run = org.Runs.FirstOrDefault(r => r.RunId == id);
                if (run is null)
                    return NotFound(new { message = "Agent run not found." });
                if (run.StartedBy != Access.Actor(User))
                    return NoPermission("this run");

                if (req.Intent is not null) run.Intent = req.Intent.Trim();
                if (req.Summary is not null) run.Summary = Mask.Text(req.Summary.Trim());
                if (req.Status is not null)
                {
                    run.Status = req.Status;
                    run.FinishedAt = req.Status is "done" or "failed" ? DateTime.UtcNow : null;
                }
                return Ok(Detail(run));
            }
        }

        private static string? Json(JsonElement? value) =>
            value is null || value.Value.ValueKind is JsonValueKind.Undefined or JsonValueKind.Null
                ? null
                : value.Value.GetRawText();

        // the stored JSON text goes back as JSON, not as a quoted string
        private static JsonElement? Parse(string? json)
        {
            if (json is null) return null;
            using var doc = JsonDocument.Parse(json);
            return doc.RootElement.Clone();
        }

        private static object Summary(SampleRun r) => new
        {
            r.RunId,
            r.RequestText,
            r.Intent,
            r.Status,
            r.Summary,
            r.StartedBy,
            r.StartedAt,
            r.FinishedAt,
            stepCount = r.Steps.Count,
            errorCount = r.Steps.Count(s => s.Status == "error")
        };

        private static object StepRow(SampleStep s) => new
        {
            s.StepNo,
            s.Agent,
            s.Tool,
            input = Parse(s.Input),
            output = Parse(s.Output),
            s.Status,
            s.DurationMs,
            s.CreatedAt
        };

        private static object Detail(SampleRun r) => new
        {
            r.RunId,
            r.RequestText,
            r.Intent,
            r.Status,
            r.Summary,
            r.StartedBy,
            r.StartedAt,
            r.FinishedAt,
            steps = r.Steps.Select(StepRow).ToList()
        };
    }

    public record StartRunRequest([Required, MaxLength(1000)] string RequestText);

    public record AddStepRequest(
        [Required, MaxLength(30)] string Agent,
        [Required, MaxLength(60)] string Tool,
        JsonElement? Input,
        JsonElement? Output,
        [Required, MaxLength(10)] string Status,
        int? DurationMs);

    public record UpdateRunRequest([MaxLength(30)] string? Intent, [MaxLength(20)] string? Status, [MaxLength(2000)] string? Summary);
}
