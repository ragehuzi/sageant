import AppShell from '@/shared/components/app-shell/AppShell.jsx'
import Icon from '@/shared/components/Icon.jsx'
import { OpsState, SampleNote, Section, StatusChip, TableSkeleton, TitleCrumb } from '@/shared/components/ops/OpsParts.jsx'
import { queryId, rowOpener } from '@/shared/lib/listing.js'
import { getQueryData, prefetch, useQuery } from '@/shared/lib/cache.js'
import { RUNS_KEY, runKey } from '@/shared/lib/keys.js'
import { Link, navigate } from '@/shared/lib/nav.jsx'
import { formatDateTime, timeAgo } from '@/shared/lib/format.js'
import { getRun, listRuns } from './api.js'
import './AgentRuns.css'

// Plain names for the agents and intents shown in the log.
const AGENT = { supervisor: 'Supervisor', order: 'Order Agent', inventory: 'Inventory Agent', notification: 'Notification Agent' }
const INTENT = { check_orders: 'Check new orders', stock_report: 'Stock report', order_status: 'Order status', unknown: 'Not understood' }

// /agent-runs (list) and /agent-runs/view?id= (one run with its steps)
export default function AgentRunsPage({ path }) {
  const id = queryId()
  if (path === '/agent-runs/view' && id > 0) return <RunView key={id} id={id} />
  return <RunsList />
}

function RunsList() {
  const { data, error, isLoading, refetch } = useQuery(RUNS_KEY, listRuns)

  return (
    <AppShell
      title="Agent runs"
      description="Every request to Sageant and each tool call its agents made, in order."
      permission="agent_runs"
    >
      <SampleNote>Runs are kept by the API in memory and reset when it restarts.</SampleNote>
      <OpsState
        loading={isLoading}
        error={error?.message}
        onRetry={refetch}
        empty={!data?.length}
        emptyTitle="No runs yet"
        emptyText='Ask Sageant something on the Dashboard, for example "Check the new orders". Each run is logged here.'
      >
        <div className="ops-table-wrap">
          <table className="ops-table">
            <thead>
              <tr>
                <th scope="col">Request</th>
                <th scope="col" className="ops-hide-sm">Intent</th>
                <th scope="col">Status</th>
                <th scope="col" className="ops-num ops-hide-sm">Steps</th>
                <th scope="col">Started</th>
              </tr>
            </thead>
            <tbody>
              {(data ?? []).map((r) => (
                <tr
                  key={r.runId}
                  className="is-link"
                  onClick={rowOpener(() => navigate(`/agent-runs/view?id=${r.runId}`))}
                  onPointerEnter={() => prefetch(runKey(r.runId), () => getRun(r.runId))}
                >
                  <td>
                    <Link to={`/agent-runs/view?id=${r.runId}`} className="ops-ellipsis runs-request" title={r.requestText}>
                      {r.requestText}
                    </Link>
                    {r.summary && (
                      <span className="ops-sub ops-ellipsis runs-summary" title={r.summary}>
                        {r.summary}
                      </span>
                    )}
                  </td>
                  <td className="ops-hide-sm">{INTENT[r.intent] ?? r.intent ?? '—'}</td>
                  <td>
                    <StatusChip type="run" value={r.status} />
                  </td>
                  <td className="ops-num ops-hide-sm">
                    {r.stepCount}
                    {r.errorCount > 0 && <span className="ops-alert-text"> ({r.errorCount} failed)</span>}
                  </td>
                  <td>{timeAgo(r.startedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </OpsState>
    </AppShell>
  )
}

function RunView({ id }) {
  const { data, error, isLoading, refetch } = useQuery(runKey(id), () => getRun(id), { staleMs: 5_000 })
  const row = (getQueryData(RUNS_KEY) ?? []).find((r) => r.runId === id)
  const run = data ?? row
  const label = `Run ${id}`

  return (
    <AppShell title={<TitleCrumb to="/agent-runs" parent="Agent runs" current={label} />} crumb={`Agent runs · ${label}`} permission="agent_runs">
      {!run ? (
        <OpsState loading={isLoading} error={error?.message} onRetry={refetch} skeleton={<TableSkeleton rows={4} cols={3} />} />
      ) : (
        <>
          <div className="runs-head">
            <p className="runs-head-request">“{run.requestText}”</p>
            <div className="runs-head-meta">
              <StatusChip type="run" value={run.status} />
              <span>{INTENT[run.intent] ?? run.intent ?? 'Intent not chosen yet'}</span>
              <span>Started {formatDateTime(run.startedAt)}</span>
              {run.finishedAt && <span>Finished {formatDateTime(run.finishedAt)}</span>}
            </div>
            {run.summary && <p className="runs-head-summary">{run.summary}</p>}
            {run.status === 'waiting' && (
              <Link to="/messages" className="btn btn-primary btn-small runs-head-cta">
                <Icon name="messages" />
                Review messages
              </Link>
            )}
          </div>

          <Section title="Steps" id="run-steps" aside={<span className="runs-note">Phone numbers and secrets are masked</span>}>
            {!data ? (
              <TableSkeleton rows={4} cols={3} />
            ) : data.steps.length === 0 ? (
              <p className="ops-muted">No steps were logged.</p>
            ) : (
              <ol className="runs-steps">
                {data.steps.map((s) => (
                  <li key={s.stepNo} className={`runs-step runs-step--${s.status}`}>
                    <span className="runs-step-no" aria-hidden="true">
                      {s.stepNo}
                    </span>
                    <div className="runs-step-body">
                      <div className="runs-step-line">
                        <strong>{AGENT[s.agent] ?? s.agent}</strong>
                        <code>{s.tool}</code>
                        <StatusChip type="step" value={s.status} />
                        {s.durationMs != null && <span className="runs-step-ms">{s.durationMs} ms</span>}
                      </div>
                      <details className="runs-step-details">
                        <summary>Input and output</summary>
                        <div className="runs-json">
                          <div>
                            <span>Input</span>
                            <pre>{JSON.stringify(s.input, null, 2) ?? '—'}</pre>
                          </div>
                          <div>
                            <span>Output</span>
                            <pre>{JSON.stringify(s.output, null, 2) ?? '—'}</pre>
                          </div>
                        </div>
                      </details>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Section>
        </>
      )}
    </AppShell>
  )
}
