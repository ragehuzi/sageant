import { apiCall } from '@/shared/lib/apiCall.js'

const RUNS = '/api/sageant/agent-runs'

// [{ runId, requestText, intent, status, summary, startedBy, startedAt, finishedAt, stepCount, errorCount }]
export const listRuns = () => apiCall(RUNS)
// { ...run, steps: [{ stepNo, agent, tool, input, output, status, durationMs, createdAt }] }
export const getRun = (id) => apiCall(`${RUNS}/${id}`)
