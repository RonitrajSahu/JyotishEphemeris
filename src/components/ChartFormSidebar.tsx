import { useState, type FormEvent } from 'react';
import { Loader2, MapPin, Search } from 'lucide-react';
import type { AyanamsaMode, KundliRequest } from '../lib/ephemerisEngine';
import { searchPlaces, type PlaceResult } from '../lib/geocoding';
import { AYANAMSA_OPTIONS, CHART_PRESETS, COMMON_TIMEZONES } from './presets';

export type CoordMode = 'auto' | 'manual';

interface ChartFormSidebarProps {
  draft: KundliRequest;
  coordMode: CoordMode;
  onCoordModeChange: (mode: CoordMode) => void;
  resolvedPlaceLabel: string | null;
  onResolvedPlaceChange: (place: PlaceResult | null) => void;
  onChange: (next: KundliRequest) => void;
  onSubmit: (req: KundliRequest) => void;
  isResolvingSubmit: boolean;
  validationErrors: string[];
  activePresetId: string | null;
  onSelectPreset: (presetId: string) => void;
}

export function ChartFormSidebar({
  draft,
  coordMode,
  onCoordModeChange,
  resolvedPlaceLabel,
  onResolvedPlaceChange,
  onChange,
  onSubmit,
  isResolvingSubmit,
  validationErrors,
  activePresetId,
  onSelectPreset,
}: ChartFormSidebarProps) {
  const [lookupState, setLookupState] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<PlaceResult[]>([]);

  const handleLookupPlace = async () => {
    const query = draft.place.trim();
    if (query.length < 2) {
      setLookupState('error');
      setLookupError('Enter at least 2 characters to search for a place.');
      setSuggestions([]);
      return;
    }
    setLookupState('loading');
    setLookupError(null);
    try {
      const matches = await searchPlaces(query, { count: 6 });
      setSuggestions(matches);
      setLookupState('done');
      if (matches.length === 0) {
        setLookupError(`No matching place found for "${query}". Try a nearby city or switch to Manual.`);
      }
    } catch (err) {
      setLookupState('error');
      setSuggestions([]);
      setLookupError(
        err instanceof Error
          ? `${err.message} You can switch to Manual entry.`
          : 'Place lookup failed. You can switch to Manual entry.'
      );
    }
  };

  const applyPlaceResult = (match: PlaceResult) => {
    onChange({
      ...draft,
      place: match.label,
      latitude: match.latitude,
      longitude: match.longitude,
      altitude: match.altitude,
      timezone: match.timezone,
    });
    onResolvedPlaceChange(match);
    setSuggestions([]);
    setLookupError(null);
    setLookupState('idle');
  };

  const handlePlaceInput = (value: string) => {
    onChange({ ...draft, place: value });
    if (resolvedPlaceLabel && value !== resolvedPlaceLabel) {
      onResolvedPlaceChange(null);
    }
    if (suggestions.length > 0) setSuggestions([]);
    if (lookupError) setLookupError(null);
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSuggestions([]);
    onSubmit(draft);
  };

  return (
    <aside className="w-full shrink-0 border-b border-slate-200 bg-white lg:w-[340px] lg:border-r lg:border-b-0">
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
                  onClick={() => {
                    setSuggestions([]);
                    setLookupError(null);
                    setLookupState('idle');
                    onSelectPreset(preset.id);
                  }}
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

        {/* Place & Coordinate Mode */}
        <div className="flex flex-col gap-2.5 border-t border-slate-100 pt-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-700">Location &amp; Coordinates</span>
            <div
              role="group"
              aria-label="Coordinate entry mode"
              className="flex items-center rounded-md bg-slate-100 p-0.5"
            >
              <button
                type="button"
                aria-pressed={coordMode === 'auto'}
                onClick={() => onCoordModeChange('auto')}
                className={`rounded px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  coordMode === 'auto'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Auto from place
              </button>
              <button
                type="button"
                aria-pressed={coordMode === 'manual'}
                onClick={() => onCoordModeChange('manual')}
                className={`rounded px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  coordMode === 'manual'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Manual
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="field-place" className="text-xs font-medium text-slate-700">
              Place Name
            </label>
            <div className="flex gap-1.5">
              <input
                id="field-place"
                type="text"
                value={draft.place}
                onChange={(e) => handlePlaceInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && coordMode === 'auto') {
                    e.preventDefault();
                    void handleLookupPlace();
                  }
                }}
                className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
                placeholder="e.g. Varanasi, India"
              />
              <button
                type="button"
                onClick={() => void handleLookupPlace()}
                disabled={lookupState === 'loading'}
                aria-label="Look up place coordinates"
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {lookupState === 'loading' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Search className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Lookup
              </button>
            </div>
          </div>

          {/* Lookup suggestions list */}
          {suggestions.length > 0 && (
            <div
              role="listbox"
              aria-label="Matching places"
              className="flex flex-col divide-y divide-slate-100 overflow-hidden rounded-md border border-slate-200 bg-white shadow-xs"
            >
              {suggestions.map((match, idx) => (
                <button
                  key={`${match.label}-${match.latitude}-${idx}`}
                  type="button"
                  role="option"
                  aria-selected={false}
                  onClick={() => applyPlaceResult(match)}
                  className="flex flex-col items-start px-3 py-2 text-left transition-colors hover:bg-blue-50"
                >
                  <span className="text-xs font-medium text-slate-900">{match.label}</span>
                  <span className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-500">
                    {match.latitude.toFixed(4)}°, {match.longitude.toFixed(4)}° · {match.altitude.toFixed(0)} m · {match.timezone}
                  </span>
                </button>
              ))}
            </div>
          )}

          {lookupError && (
            <p role="alert" className="text-[11px] leading-snug text-amber-800">
              {lookupError}
            </p>
          )}

          {coordMode === 'auto' ? (
            <div className="rounded-md border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-start gap-2">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="font-mono text-[11px] tabular-nums text-slate-900">
                      {Number.isFinite(draft.latitude) ? draft.latitude.toFixed(4) : '—'}°,{' '}
                      {Number.isFinite(draft.longitude) ? draft.longitude.toFixed(4) : '—'}° ·{' '}
                      {Number.isFinite(draft.altitude) ? `${draft.altitude} m` : '—'}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                      {draft.timezone || '—'} ·{' '}
                      {resolvedPlaceLabel ? 'Matched via Open-Meteo' : 'Updates automatically on Compute'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onCoordModeChange('manual')}
                  className="text-[11px] font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0"
                >
                  Edit
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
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
            </div>
          )}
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
          disabled={isResolvingSubmit}
          className="w-full rounded-md bg-blue-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 whitespace-nowrap shrink-0"
        >
          {isResolvingSubmit ? 'Resolving place...' : 'Compute Kundli'}
        </button>
      </form>
    </aside>
  );
}
