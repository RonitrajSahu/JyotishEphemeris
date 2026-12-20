import type { FormEvent } from 'react';
import type { AyanamsaMode, KundliRequest } from '../lib/ephemerisEngine';
import { AYANAMSA_OPTIONS, CHART_PRESETS, COMMON_TIMEZONES } from './presets';

interface ChartFormSidebarProps {
  draft: KundliRequest;
  onChange: (next: KundliRequest) => void;
  onSubmit: (req: KundliRequest) => void;
  validationErrors: string[];
  activePresetId: string | null;
  onSelectPreset: (presetId: string) => void;
}

export function ChartFormSidebar({
  draft,
  onChange,
  onSubmit,
  validationErrors,
  activePresetId,
  onSelectPreset,
}: ChartFormSidebarProps) {
  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit(draft);
  };

  return (
    <aside className="w-full shrink-0 border-b border-slate-200 bg-white lg:w-[330px] lg:border-r lg:border-b-0">
      <form onSubmit={handleFormSubmit} className="flex flex-col gap-5 p-5" noValidate>
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Chart Parameters</h2>
          <p className="mt-1 text-xs text-slate-500">
            Matches the <span className="font-mono">POST /v1/charts/kundli</span> payload.
          </p>
        </div>

        {/* Presets */}
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-slate-700">Verification Fixtures</span>
          <div className="grid grid-cols-1 gap-1.5">
            {CHART_PRESETS.map((preset) => {
              const active = preset.id === activePresetId;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectPreset(preset.id)}
                  className={`flex flex-col items-start rounded-md border px-3 py-2 text-left transition-colors ${
                    active
                      ? 'border-blue-700 bg-blue-50 text-blue-950'
                      : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <span className="text-xs font-medium">{preset.label}</span>
                  <span className="mt-0.5 text-[11px] text-slate-500">{preset.note}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Subject */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="field-name" className="text-xs font-medium text-slate-700">
            Subject Name
          </label>
          <input
            id="field-name"
            type="text"
            value={draft.name}
            onChange={(e) => onChange({ ...draft, name: e.target.value })}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            placeholder="e.g. Reference Chart"
          />
        </div>

        {/* Date & Time */}
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="field-date" className="text-xs font-medium text-slate-700">
              Date (YYYY-MM-DD)
            </label>
            <input
              id="field-date"
              type="text"
              value={draft.date}
              onChange={(e) => onChange({ ...draft, date: e.target.value })}
              className="rounded-md border border-slate-300 bg-white px-2.5 py-2 font-mono text-xs tabular-nums text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              placeholder="2024-08-15"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="field-time" className="text-xs font-medium text-slate-700">
              Time (24h)
            </label>
            <input
              id="field-time"
              type="text"
              value={draft.time}
              onChange={(e) => onChange({ ...draft, time: e.target.value })}
              className="rounded-md border border-slate-300 bg-white px-2.5 py-2 font-mono text-xs tabular-nums text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              placeholder="14:30:00"
            />
          </div>
        </div>

        {/* Place & Timezone */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="field-place" className="text-xs font-medium text-slate-700">
            Place Label
          </label>
          <input
            id="field-place"
            type="text"
            value={draft.place}
            onChange={(e) => onChange({ ...draft, place: e.target.value })}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            placeholder="New Delhi, India"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="field-timezone" className="text-xs font-medium text-slate-700">
            IANA Timezone
          </label>
          <input
            id="field-timezone"
            list="iana-tz-list"
            type="text"
            value={draft.timezone}
            onChange={(e) => onChange({ ...draft, timezone: e.target.value })}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            placeholder="Asia/Kolkata"
          />
          <datalist id="iana-tz-list">
            {COMMON_TIMEZONES.map((tz) => (
              <option key={tz} value={tz} />
            ))}
          </datalist>
        </div>

        {/* Coordinates */}
        <div className="grid grid-cols-3 gap-2">
          <div className="flex flex-col gap-1">
            <label htmlFor="field-lat" className="text-xs font-medium text-slate-700">
              Latitude
            </label>
            <input
              id="field-lat"
              type="number"
              step="0.0001"
              value={Number.isNaN(draft.latitude) ? '' : draft.latitude}
              onChange={(e) => onChange({ ...draft, latitude: parseFloat(e.target.value) })}
              className="rounded-md border border-slate-300 bg-white px-2 py-2 font-mono text-xs tabular-nums text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="field-lon" className="text-xs font-medium text-slate-700">
              Longitude
            </label>
            <input
              id="field-lon"
              type="number"
              step="0.0001"
              value={Number.isNaN(draft.longitude) ? '' : draft.longitude}
              onChange={(e) => onChange({ ...draft, longitude: parseFloat(e.target.value) })}
              className="rounded-md border border-slate-300 bg-white px-2 py-2 font-mono text-xs tabular-nums text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="field-alt" className="text-xs font-medium text-slate-700">
              Alt (m)
            </label>
            <input
              id="field-alt"
              type="number"
              step="1"
              value={Number.isNaN(draft.altitude) ? '' : draft.altitude}
              onChange={(e) => onChange({ ...draft, altitude: parseFloat(e.target.value) })}
              className="rounded-md border border-slate-300 bg-white px-2 py-2 font-mono text-xs tabular-nums text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            />
          </div>
        </div>

        {/* Ayanamsa */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="field-ayanamsa" className="text-xs font-medium text-slate-700">
            Ayanamsa Mode
          </label>
          <select
            id="field-ayanamsa"
            value={draft.ayanamsa}
            onChange={(e) => onChange({ ...draft, ayanamsa: e.target.value as AyanamsaMode })}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
          >
            {AYANAMSA_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Transit timestamp */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="field-transit-utc" className="text-xs font-medium text-slate-700">
            Transit Timestamp (UTC ISO)
          </label>
          <input
            id="field-transit-utc"
            type="text"
            value={draft.transit_at_utc ?? ''}
            onChange={(e) => onChange({ ...draft, transit_at_utc: e.target.value })}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-xs tabular-nums text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            placeholder="Defaults to current UTC"
          />
        </div>

        {validationErrors.length > 0 && (
          <div
            role="alert"
            className="rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800"
          >
            <p className="font-semibold">Fix input before computing:</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4">
              {validationErrors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        <button
          type="submit"
          className="w-full rounded-md bg-blue-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 whitespace-nowrap shrink-0"
        >
          Compute Kundli
        </button>
      </form>
    </aside>
  );
}
