import { useMemo, useState } from 'react';
import type { DashaInfo, TransitFactor, TransitPlanet } from '../lib/ephemerisEngine';

interface TransitsFactorsViewProps {
  transits: TransitPlanet[];
  factors: TransitFactor[];
  dasha: DashaInfo;
  transitAtUtc: string;
}

type SignalFilter = 'all' | 'supportive' | 'conflicting' | 'activation';

const CATEGORY_LABELS: Record<TransitFactor['category'], string> = {
  lordship_match: 'Lordship match',
  double_transit: 'Double transit',
  aspect_link: 'Aspect link',
  retrograde_pressure: 'Retrograde pressure',
  nodal_axis: 'Nodal axis',
  house_occupancy: 'House occupancy',
};

const SIGNAL_STYLES: Record<TransitFactor['signal_type'], { label: string; textClass: string }> = {
  supportive: { label: 'Supportive', textClass: 'text-emerald-800' },
  conflicting: { label: 'Conflicting', textClass: 'text-amber-800' },
  activation: { label: 'Activation', textClass: 'text-blue-800' },
  neutral: { label: 'Neutral', textClass: 'text-slate-600' },
};

export function TransitsFactorsView({
  transits,
  factors,
  dasha,
  transitAtUtc,
}: TransitsFactorsViewProps) {
  const [filter, setFilter] = useState<SignalFilter>('all');

  const filtered = useMemo(() => {
    if (filter === 'all') return factors;
    return factors.filter((f) => f.signal_type === filter);
  }, [factors, filter]);

  const counts = useMemo(
    () => ({
      all: factors.length,
      supportive: factors.filter((f) => f.signal_type === 'supportive').length,
      conflicting: factors.filter((f) => f.signal_type === 'conflicting').length,
      activation: factors.filter((f) => f.signal_type === 'activation').length,
    }),
    [factors]
  );

  return (
    <div className="flex flex-col gap-6">
      {/* Transit-over-Dasha Scored Factors */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Transit-over-Dasha Factors
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Active lords:{' '}
              <span className="font-medium text-slate-800">
                {dasha.active_mahadasha ?? '—'} Mahadasha / {dasha.active_antardasha ?? '—'} Antardasha
              </span>{' '}
              · Gochar at <span className="font-mono tabular-nums">{transitAtUtc}</span>
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filter transit factors by signal type"
            className="flex items-center gap-1 rounded-md bg-slate-100 p-1"
          >
            {(['all', 'supportive', 'conflicting', 'activation'] as SignalFilter[]).map((key) => (
              <button
                key={key}
                role="tab"
                type="button"
                aria-selected={filter === key}
                onClick={() => setFilter(key)}
                className={`rounded px-2.5 py-1 text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
                  filter === key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {key} ({counts[key]})
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="px-5 py-8 text-center text-xs text-slate-500">
            No {filter} transit factors match the current epoch and dasha window.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((factor) => {
              const sig = SIGNAL_STYLES[factor.signal_type];
              return (
                <div
                  key={factor.id}
                  className="flex flex-col justify-between gap-2 px-5 py-3.5 sm:flex-row sm:items-start"
                >
                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                      <span className={`font-semibold ${sig.textClass}`}>{sig.label}</span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="font-medium text-slate-700">
                        {CATEGORY_LABELS[factor.category]}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="font-mono text-slate-500">
                        {factor.planet} → {factor.target}
                      </span>
                    </div>
                    <p className="text-sm text-slate-800">{factor.summary}</p>
                  </div>

                  <div className="shrink-0 font-mono text-sm font-semibold tabular-nums sm:text-right">
                    <span className={factor.score >= 0 ? 'text-emerald-800' : 'text-amber-800'}>
                      {factor.score >= 0 ? '+' : ''}
                      {factor.score.toFixed(3)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Gochar Transits Table */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
          <h3 className="text-sm font-semibold text-slate-900">Gochar Transit Positions</h3>
          <span className="text-xs text-slate-500">
            Vedic Drishti &amp; conjunctions within 8.0° orb
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-medium text-slate-600">
                <th className="px-4 py-2.5">Transit Body</th>
                <th className="px-3 py-2.5">Rashi / DMS</th>
                <th className="px-3 py-2.5 text-right">From Lagna</th>
                <th className="px-3 py-2.5 text-right">From Moon</th>
                <th className="px-3 py-2.5">Motion</th>
                <th className="px-4 py-2.5">Natal Aspects &amp; Conjunctions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {transits.map((t) => (
                <tr key={t.name} className="hover:bg-slate-50/80">
                  <td className="px-4 py-2.5 font-medium text-slate-900 whitespace-nowrap">{t.name}</td>
                  <td className="px-3 py-2.5 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                    {t.rashi} {t.deg_dms}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-800">
                    H{t.house_from_lagna}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-800">
                    H{t.house_from_moon}
                  </td>
                  <td className="px-3 py-2.5">
                    {t.retrograde ? (
                      <span className="font-medium text-amber-800">Retrograde</span>
                    ) : (
                      <span className="text-slate-500">Direct</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-slate-600">
                    {t.aspects.length === 0 ? (
                      <span className="text-slate-400">None within orb</span>
                    ) : (
                      t.aspects
                        .slice(0, 4)
                        .map(
                          (a) =>
                            `${a.aspect_type.replace('_', ' ')} ${a.target} (${a.orb_deg.toFixed(1)}°)`
                        )
                        .join(' · ')
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
