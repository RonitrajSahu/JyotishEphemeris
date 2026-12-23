import { useState } from 'react';
import { Check, Copy, Play } from 'lucide-react';
import type { KundliContractResponse, KundliRequest } from '../lib/ephemerisEngine';

interface ApiContractViewProps {
  request: KundliRequest;
  response: KundliContractResponse;
  baseUrl: string;
  onBaseUrlChange: (url: string) => void;
  liveHealth: { state: 'idle' | 'loading' | 'ok' | 'error'; detail: string };
  onProbeHealth: () => void;
  onRunLiveKundli: () => Promise<void>;
  liveKundliError: string | null;
  liveKundliActive: boolean;
}

export function ApiContractView({
  request,
  response,
  baseUrl,
  onBaseUrlChange,
  liveHealth,
  onProbeHealth,
  onRunLiveKundli,
  liveKundliError,
  liveKundliActive,
}: ApiContractViewProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [runningPost, setRunningPost] = useState(false);

  const reqJson = JSON.stringify(request, null, 2);
  const resJson = JSON.stringify(response, null, 2);
  const curlCmd = `curl -sS -X POST "${baseUrl.replace(/\/$/, '')}/v1/charts/kundli" \\\n  -H "Content-Type: application/json" \\\n  -d '${JSON.stringify(request, null, 2)}'`;

  const expressSnippet = `// JyotishStudio Node/Express proxy route
const EPHEMERIS_URL = process.env.EPHEMERIS_URL ?? "http://localhost:8000";

app.post("/api/charts/kundli", async (req, res) => {
  const upstream = await fetch(\`\${EPHEMERIS_URL}/v1/charts/kundli\`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req.body),
  });
  const data = await upstream.json();
  res.status(upstream.status).json(data);
});`;

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
    } catch {
      // Clipboard blocked in non-secure context; ignore gracefully.
    }
  };

  const handleLivePost = async () => {
    setRunningPost(true);
    try {
      await onRunLiveKundli();
    } finally {
      setRunningPost(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Live Endpoint Probe */}
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex flex-1 flex-col gap-1.5">
            <label htmlFor="api-base-url" className="text-xs font-medium text-slate-700">
              Local FastAPI Base URL
            </label>
            <input
              id="api-base-url"
              type="url"
              value={baseUrl}
              onChange={(e) => onBaseUrlChange(e.target.value)}
              className="max-w-md rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              placeholder="http://localhost:8000"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onProbeHealth}
              className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              GET /health
            </button>
            <button
              type="button"
              onClick={handleLivePost}
              disabled={runningPost}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              {runningPost ? 'Calling...' : 'POST /v1/charts/kundli'}
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-100 pt-3 text-xs">
          <span className="font-medium text-slate-700">Data source:</span>
          <span className={liveKundliActive ? 'font-medium text-emerald-800' : 'text-slate-600'}>
            {liveKundliActive ? 'Live FastAPI response' : 'In-browser Meeus preview (matches contract)'}
          </span>
          {liveHealth.state !== 'idle' && (
            <>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span
                className={
                  liveHealth.state === 'ok'
                    ? 'font-mono text-emerald-800'
                    : liveHealth.state === 'error'
                      ? 'text-amber-800'
                      : 'text-slate-500'
                }
              >
                {liveHealth.detail}
              </span>
            </>
          )}
        </div>

        {liveKundliError && (
          <p className="mt-2 text-xs text-amber-800">{liveKundliError}</p>
        )}
      </section>

      {/* cURL & Express integration */}
      <div className="grid grid-cols-1 items-stretch gap-6 xl:grid-cols-2">
        <section className="flex min-w-0 flex-col rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
            <h3 className="text-xs font-semibold text-slate-900">cURL Verification Command</h3>
            <button
              type="button"
              onClick={() => copyText('curl', curlCmd)}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              {copiedId === 'curl' ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedId === 'curl' ? 'Copied' : 'Copy'}
            </button>
          </div>
          <pre className="flex-1 overflow-x-auto p-4 font-mono text-[11px] leading-relaxed text-slate-800">
            {curlCmd}
          </pre>
        </section>

        <section className="flex min-w-0 flex-col rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
            <h3 className="text-xs font-semibold text-slate-900">Express Proxy Integration</h3>
            <button
              type="button"
              onClick={() => copyText('express', expressSnippet)}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              {copiedId === 'express' ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedId === 'express' ? 'Copied' : 'Copy'}
            </button>
          </div>
          <pre className="flex-1 overflow-x-auto p-4 font-mono text-[11px] leading-relaxed text-slate-800">
            {expressSnippet}
          </pre>
        </section>
      </div>

      {/* JSON Request & Response */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <section className="flex min-w-0 flex-col rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
            <h3 className="text-xs font-semibold text-slate-900">Request JSON</h3>
            <button
              type="button"
              onClick={() => copyText('req', reqJson)}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              {copiedId === 'req' ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedId === 'req' ? 'Copied' : 'Copy'}
            </button>
          </div>
          <pre className="max-h-[420px] overflow-auto p-4 font-mono text-[11px] leading-relaxed text-slate-800">
            {reqJson}
          </pre>
        </section>

        <section className="flex min-w-0 flex-col rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
            <h3 className="text-xs font-semibold text-slate-900">Response JSON</h3>
            <button
              type="button"
              onClick={() => copyText('res', resJson)}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              {copiedId === 'res' ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedId === 'res' ? 'Copied' : 'Copy'}
            </button>
          </div>
          <pre className="max-h-[420px] overflow-auto p-4 font-mono text-[11px] leading-relaxed text-slate-800">
            {resJson}
          </pre>
        </section>
      </div>
    </div>
  );
}
