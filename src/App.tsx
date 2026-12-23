import { useMemo, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import {
  computeKundliPreview,
  mergeContractIntoPreview,
  toContractResponse,
  validateKundliRequest,
  type KundliContractResponse,
  type KundliRequest,
} from './lib/ephemerisEngine';
import { searchPlaces, type PlaceResult } from './lib/geocoding';
import { CHART_PRESETS } from './components/presets';
import { ChartFormSidebar, type CoordMode } from './components/ChartFormSidebar';
import { SiderealWheel } from './components/SiderealWheel';
import { PlanetsDashaView } from './components/PlanetsDashaView';
import { TransitsFactorsView } from './components/TransitsFactorsView';
import { ApiContractView } from './components/ApiContractView';
import { ServiceCodeView } from './components/ServiceCodeView';

type ActiveTab = 'workbench' | 'transits' | 'api' | 'code';

const NAV_ITEMS: Array<{ id: ActiveTab; label: string }> = [
  { id: 'workbench', label: 'Workbench' },
  { id: 'transits', label: 'Transits' },
  { id: 'api', label: 'API Contract' },
  { id: 'code', label: 'Service Code' },
];

export default function App() {
  const initialPreset = CHART_PRESETS[0];
  const [activeTab, setActiveTab] = useState<ActiveTab>('workbench');
  const [activePresetId, setActivePresetId] = useState<string | null>(initialPreset.id);
  const [draft, setDraft] = useState<KundliRequest>(initialPreset.request);
  const [committedReq, setCommittedReq] = useState<KundliRequest>(initialPreset.request);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [coordMode, setCoordMode] = useState<CoordMode>('auto');
  const [resolvedPlace, setResolvedPlace] = useState<PlaceResult | null>(null);
  const [isResolvingSubmit, setIsResolvingSubmit] = useState(false);
  const [showTransitRing, setShowTransitRing] = useState(true);
  const [copiedKey, setCopiedKey] = useState(false);

  const [baseUrl, setBaseUrl] = useState('http://localhost:8000');
  const [liveHealth, setLiveHealth] = useState<{
    state: 'idle' | 'loading' | 'ok' | 'error';
    detail: string;
  }>({ state: 'idle', detail: '' });
  const [liveResponse, setLiveResponse] = useState<KundliContractResponse | null>(null);
  const [liveKundliError, setLiveKundliError] = useState<string | null>(null);

  const previewResponse = useMemo(() => computeKundliPreview(committedReq), [committedReq]);
  const previewContract = useMemo(
    () =>
      toContractResponse(previewResponse, {
        epheMode: 'local',
        epheVersion: 'Meeus analytical preview',
      }),
    [previewResponse]
  );
  const contractResponse = liveResponse ?? previewContract;
  const response = useMemo(
    () => (liveResponse ? mergeContractIntoPreview(previewResponse, liveResponse) : previewResponse),
    [previewResponse, liveResponse]
  );

  const handleCompute = async (req: KundliRequest) => {
    let nextReq: KundliRequest = { ...req };

    // In Auto mode, automatically resolve coordinates, altitude, and timezone when the place changed.
    const needsAutoGeocode =
      coordMode === 'auto' &&
      req.place.trim() !== committedReq.place.trim() &&
      resolvedPlace?.label !== req.place.trim();

    if (needsAutoGeocode) {
      if (req.place.trim().length < 2) {
        setValidationErrors(['Enter a place name (at least 2 characters) or switch to Manual entry.']);
        return;
      }
      setIsResolvingSubmit(true);
      setValidationErrors([]);
      try {
        const matches = await searchPlaces(req.place.trim(), { count: 1 });
        if (matches.length === 0) {
          setValidationErrors([
            `Could not find "${req.place.trim()}". Use Lookup or switch to Manual entry.`,
          ]);
          return;
        }
        const top = matches[0];
        nextReq = {
          ...req,
          place: top.label,
          latitude: top.latitude,
          longitude: top.longitude,
          altitude: top.altitude,
          timezone: top.timezone,
        };
        setDraft(nextReq);
        setResolvedPlace(top);
      } catch (err) {
        setValidationErrors([
          err instanceof Error
            ? `Place lookup failed (${err.message}). Switch to Manual entry to continue.`
            : 'Place lookup failed. Switch to Manual entry to continue.',
        ]);
        return;
      } finally {
        setIsResolvingSubmit(false);
      }
    }

    const errors = validateKundliRequest(nextReq);
    setValidationErrors(errors);
    if (errors.length > 0) return;
    setCommittedReq(nextReq);
    setLiveResponse(null);
    setLiveKundliError(null);
  };

  const handleSelectPreset = (presetId: string) => {
    const found = CHART_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setActivePresetId(found.id);
    setDraft({ ...found.request });
    setResolvedPlace(null);
    setValidationErrors([]);
    setCommittedReq({ ...found.request });
    setLiveResponse(null);
    setLiveKundliError(null);
  };

  const handleDraftChange = (next: KundliRequest) => {
    setDraft(next);
    setActivePresetId(null);
  };

  const handleProbeHealth = async () => {
    setActiveTab('api');
    setLiveHealth({ state: 'loading', detail: 'Probing /health...' });
    const target = `${baseUrl.replace(/\/$/, '')}/health`;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(target, { signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) {
        setLiveHealth({ state: 'error', detail: `HTTP ${res.status} from ${target}` });
        return;
      }
      const data = await res.json();
      setLiveHealth({
        state: 'ok',
        detail: `ok=${String(data.ok)} · ephe_mode=${String(data.ephe_mode)} · ephe_version=${String(data.ephe_version ?? 'unknown')} · ephe_path=${String(data.ephe_path)}`,
      });
    } catch {
      setLiveHealth({
        state: 'error',
        detail: `Unreachable at ${target} — start uvicorn locally on port 8000`,
      });
    }
  };

  const handleRunLiveKundli = async () => {
    const errors = validateKundliRequest(draft);
    setValidationErrors(errors);
    if (errors.length > 0) return;
    setLiveKundliError(null);
    const target = `${baseUrl.replace(/\/$/, '')}/v1/charts/kundli`;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const payload = {
        ...draft,
        transit_at_utc: draft.transit_at_utc?.trim() ? draft.transit_at_utc.trim() : undefined,
      };
      const res = await fetch(target, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) {
        const errText = await res.text();
        setLiveKundliError(`Upstream returned HTTP ${res.status}: ${errText.slice(0, 180)}`);
        return;
      }
      const data = (await res.json()) as KundliContractResponse;
      setCommittedReq({ ...draft });
      setLiveResponse(data);
    } catch {
      setLiveKundliError(
        `Could not reach ${target} from this browser session. Using in-browser Meeus preview instead.`
      );
    }
  };

  const copyChartKey = async () => {
    try {
      await navigator.clipboard.writeText(contractResponse.chart_key);
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 1500);
    } catch {
      // Ignore clipboard failures in restricted environments.
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      {/* Top Bar Contract: exactly 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-20 flex items-center justify-between gap-8 border-b border-slate-200 bg-white px-5 py-3.5 sm:px-6">
        <button
          type="button"
          onClick={() => setActiveTab('workbench')}
          className="text-base font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          JyotishEphemeris
        </button>

        <nav aria-label="Primary navigation" className="hidden items-center gap-6 md:flex">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`border-b-2 py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-blue-700 text-slate-900'
                    : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={handleProbeHealth}
          className="rounded-md bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          Probe Service
        </button>
      </header>

      {/* Mobile section navigation */}
      <nav
        aria-label="Mobile section navigation"
        className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 bg-white px-4 py-2 md:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                active ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      <div className="flex flex-1 flex-col lg:flex-row">
        {activeTab !== 'code' && (
          <ChartFormSidebar
            draft={draft}
            coordMode={coordMode}
            onCoordModeChange={setCoordMode}
            resolvedPlaceLabel={resolvedPlace?.label ?? null}
            onResolvedPlaceChange={setResolvedPlace}
            onChange={handleDraftChange}
            onSubmit={(req) => {
              void handleCompute(req);
            }}
            isResolvingSubmit={isResolvingSubmit}
            validationErrors={validationErrors}
            activePresetId={activePresetId}
            onSelectPreset={handleSelectPreset}
          />
        )}

        <main className="min-w-0 flex-1 p-5 sm:p-6">
          <div className="mx-auto flex max-w-[1140px] flex-col gap-6">
            {/* Compact contextual heading */}
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 pb-4">
              <div>
                <h1 className="text-xl font-semibold tracking-tight text-slate-900">
                  {activeTab === 'workbench' && response.input.name}
                  {activeTab === 'transits' && 'Gochar Transits & Dasha Factors'}
                  {activeTab === 'api' && 'FastAPI Contract & Endpoint Tester'}
                  {activeTab === 'code' && 'Python Microservice Source Files'}
                </h1>
                <p className="mt-1 text-xs text-slate-600">
                  {activeTab === 'code'
                    ? 'FastAPI · pyswisseph · zoneinfo · threading.Lock · Pytest fixtures'
                    : `${response.input.place} · ${response.time.local_iso} · UTC ${response.time.utc_iso} (${response.time.is_dst ? 'DST' : 'Standard'})`}
                </p>
              </div>
              {activeTab !== 'code' && (
                <span className="font-mono text-xs text-slate-500">
                  {liveResponse ? 'Live localhost:8000' : 'Preview (Meeus model)'} · ephe_mode: {contractResponse.ephe_mode} · {contractResponse.ephe_version}
                </span>
              )}
            </div>

            {activeTab === 'workbench' && (
              <>
                {/* 4-column observatory KPI strip */}
                <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 sm:grid-cols-2 xl:grid-cols-4">
                  <div className="bg-white px-4 py-3.5">
                    <p className="text-[11px] font-medium text-slate-500">Julian Day UT</p>
                    <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-slate-900">
                      {response.time.jd_ut.toFixed(6)}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                      Offset {response.time.utc_offset}
                    </p>
                  </div>

                  <div className="bg-white px-4 py-3.5">
                    <p className="text-[11px] font-medium text-slate-500">
                      Ayanamsa ({response.ayanamsa.mode})
                    </p>
                    <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-slate-900">
                      {response.ayanamsa.value_deg.toFixed(4)}°
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                      {response.ayanamsa.value_dms}
                    </p>
                  </div>

                  <div className="bg-white px-4 py-3.5">
                    <p className="text-[11px] font-medium text-slate-500">Lagna (Whole-Sign)</p>
                    <p className="mt-1 text-lg font-semibold text-slate-900">
                      {response.lagna.rashi}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-500">
                      {response.lagna.deg_dms} · {response.lagna.nakshatra} P{response.lagna.pada}
                    </p>
                  </div>

                  <div className="bg-white px-4 py-3.5">
                    <p className="text-[11px] font-medium text-slate-500">Active Vimshottari</p>
                    <p className="mt-1 text-lg font-semibold text-blue-800">
                      {response.dasha.active_mahadasha ?? '—'}–{response.dasha.active_antardasha ?? '—'}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {response.transit_factors.length} transit factors scored
                    </p>
                  </div>
                </div>

                {/* Deterministic readable chart_key bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5">
                  <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs">
                    <span className="font-medium text-slate-600">chart_key</span>
                    <code
                      data-testid="chart-key"
                      className="truncate font-mono text-[11.5px] text-slate-900"
                    >
                      {contractResponse.chart_key}
                    </code>
                  </div>
                  <button
                    type="button"
                    onClick={copyChartKey}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0"
                  >
                    {copiedKey ? (
                      <Check className="h-3.5 w-3.5 text-emerald-700" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedKey ? 'Copied' : 'Copy key'}
                  </button>
                </div>

                {/* Sidereal Wheel + Whole-Sign Houses Grid */}
                <div className="grid grid-cols-1 items-stretch gap-6 xl:grid-cols-12">
                  <section className="flex flex-col rounded-lg border border-slate-200 bg-white p-5 xl:col-span-7">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-sm font-semibold text-slate-900">
                        Sidereal Chart Wheel
                      </h2>
                      <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                        <input
                          type="checkbox"
                          checked={showTransitRing}
                          onChange={(e) => setShowTransitRing(e.target.checked)}
                          className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700 focus:ring-blue-700"
                        />
                        Show Gochar ring
                      </label>
                    </div>
                    <SiderealWheel
                      lagna={response.lagna}
                      planets={response.planets}
                      transits={response.transits}
                      showTransits={showTransitRing}
                      activeMahadasha={response.dasha.active_mahadasha}
                      activeAntardasha={response.dasha.active_antardasha}
                    />
                  </section>

                  <section className="flex flex-col rounded-lg border border-slate-200 bg-white xl:col-span-5">
                    <div className="border-b border-slate-200 px-5 py-3.5">
                      <h2 className="text-sm font-semibold text-slate-900">
                        Whole-Sign Houses (Bhavas)
                      </h2>
                    </div>
                    <div className="divide-y divide-slate-100">
                      {response.houses.map((h) => (
                        <div
                          key={h.house}
                          className="flex items-center justify-between gap-3 px-5 py-2 text-xs"
                        >
                          <div className="flex items-center gap-3">
                            <span className="w-7 font-mono font-medium tabular-nums text-slate-500">
                              H{String(h.house).padStart(2, '0')}
                            </span>
                            <span className="font-medium text-slate-900">{h.rashi}</span>
                            <span className="text-slate-400">{h.lord}</span>
                          </div>
                          <span className="text-right font-mono text-[11.5px] text-slate-700">
                            {h.planets.length > 0 ? h.planets.join(', ') : '—'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>

                {/* Natal planets table + Vimshottari timeline */}
                <PlanetsDashaView
                  lagna={response.lagna}
                  planets={response.planets}
                  dasha={response.dasha}
                />
              </>
            )}

            {activeTab === 'transits' && (
              <TransitsFactorsView
                transits={response.transits}
                factors={response.transit_factors}
                dasha={response.dasha}
                transitAtUtc={response.time.transit_at_utc}
              />
            )}

            {activeTab === 'api' && (
              <ApiContractView
                request={draft}
                response={contractResponse}
                baseUrl={baseUrl}
                onBaseUrlChange={setBaseUrl}
                liveHealth={liveHealth}
                onProbeHealth={handleProbeHealth}
                onRunLiveKundli={handleRunLiveKundli}
                liveKundliError={liveKundliError}
                liveKundliActive={liveResponse !== null}
              />
            )}

            {activeTab === 'code' && <ServiceCodeView />}
          </div>
        </main>
      </div>
    </div>
  );
}
