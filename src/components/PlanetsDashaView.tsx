import { useEffect, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { DashaInfo, LagnaInfo, PlanetPosition } from '../lib/ephemerisEngine';

interface PlanetsDashaViewProps {
  lagna: LagnaInfo;
  planets: PlanetPosition[];
  dasha: DashaInfo;
}

function fmtShortDate(iso: string) {
  return iso.slice(0, 10);
}

export function PlanetsDashaView({ lagna, planets, dasha }: PlanetsDashaViewProps) {
  const [expandedMd, setExpandedMd] = useState<string | null>(dasha.active_mahadasha);

  useEffect(() => {
    setExpandedMd(dasha.active_mahadasha);
  }, [dasha.active_mahadasha, dasha.moon_nakshatra, dasha.balance_years_at_birth]);

  return (
    <div className="flex flex-col gap-6">
      {/* Planetary Positions Table */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
          <h3 className="text-sm font-semibold text-slate-900">Sidereal Planetary Positions</h3>
          <span className="text-xs text-slate-500">
            Whole-Sign houses · TRUE_NODE Rahu · Derived Ketu (+180°)
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-medium text-slate-600">
                <th className="px-4 py-2.5">Body</th>
                <th className="px-3 py-2.5">Rashi</th>
                <th className="px-3 py-2.5 text-right">Deg (DMS)</th>
                <th className="px-3 py-2.5 text-right">Lon (deg)</th>
                <th className="px-3 py-2.5">Nakshatra / Pada</th>
                <th className="px-3 py-2.5 text-right">House</th>
                <th className="px-3 py-2.5 text-right">Speed (°/d)</th>
                <th className="px-4 py-2.5">Motion</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr className="bg-blue-50/40">
                <td className="px-4 py-2.5 font-semibold text-blue-900">Lagna</td>
                <td className="px-3 py-2.5 text-slate-900">
                  {lagna.rashi} <span className="text-slate-500">({lagna.rashi_sanskrit})</span>
                </td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-800">{lagna.deg_dms}</td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">{lagna.lon.toFixed(4)}°</td>
                <td className="px-3 py-2.5 text-slate-700">
                  {lagna.nakshatra} · P{lagna.pada} <span className="text-slate-400">({lagna.nakshatra_lord})</span>
                </td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-800">1</td>
                <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-400">—</td>
                <td className="px-4 py-2.5 text-slate-500">Ascendant</td>
              </tr>
              {planets.map((p) => {
                const isActiveLord =
                  p.name === dasha.active_mahadasha || p.name === dasha.active_antardasha;
                return (
                  <tr key={p.name} className="hover:bg-slate-50/80">
                    <td className="px-4 py-2.5 font-medium text-slate-900">
                      {p.name}
                      {p.is_derived && (
                        <span className="ml-1.5 font-normal text-slate-400">(+180°)</span>
                      )}
                      {isActiveLord && (
                        <span className="ml-1.5 text-[11px] font-medium text-blue-700">
                          · Dasha
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-slate-800">
                      {p.rashi} <span className="text-slate-400">({p.rashi_sanskrit})</span>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-800">
                      {p.deg_dms}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-600">
                      {p.lon.toFixed(4)}°
                    </td>
                    <td className="px-3 py-2.5 text-slate-700">
                      {p.nakshatra} · P{p.pada}{' '}
                      <span className="text-slate-400">({p.nakshatra_lord})</span>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-800">
                      {p.house}
                    </td>
                    <td
                      className={`px-3 py-2.5 text-right font-mono tabular-nums ${
                        p.retrograde ? 'text-amber-800' : 'text-slate-600'
                      }`}
                    >
                      {p.speed >= 0 ? '+' : ''}
                      {p.speed.toFixed(4)}
                    </td>
                    <td className="px-4 py-2.5">
                      {p.retrograde ? (
                        <span className="font-medium text-amber-800">Retrograde</span>
                      ) : (
                        <span className="text-slate-500">Direct</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Vimshottari Mahadasha & Antardasha Timeline */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
          <h3 className="text-sm font-semibold text-slate-900">Vimshottari Dasha Timeline</h3>
          <span className="text-xs font-mono tabular-nums text-slate-600">
            Moon in {dasha.moon_nakshatra} ({dasha.moon_nakshatra_lord}) · Birth balance{' '}
            {dasha.balance_years_at_birth.toFixed(2)} yrs ({(dasha.balance_fraction * 100).toFixed(1)}%)
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {dasha.timeline.map((md) => {
            const isOpen = expandedMd === md.lord || (expandedMd === null && md.is_active);
            return (
              <div key={md.lord} className={md.is_active ? 'bg-blue-50/35' : 'bg-white'}>
                <button
                  type="button"
                  onClick={() => setExpandedMd(isOpen ? '' : md.lord)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-4 px-5 py-3 text-left text-xs transition-colors hover:bg-slate-50"
                >
                  <div className="flex items-center gap-2.5">
                    {isOpen ? (
                      <ChevronDown className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    )}
                    <span className="font-semibold text-slate-900">{md.lord} Mahadasha</span>
                    {md.is_active && (
                      <span className="font-medium text-blue-700">
                        · Active ({dasha.active_mahadasha}–{dasha.active_antardasha})
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-4 font-mono tabular-nums text-slate-600">
                    <span>
                      {fmtShortDate(md.start_utc)} → {fmtShortDate(md.end_utc)}
                    </span>
                    <span className="w-16 text-right text-slate-500">
                      {md.duration_years.toFixed(2)}y
                    </span>
                  </div>
                </button>

                {isOpen && (
                  <div className="overflow-x-auto border-t border-slate-100 bg-slate-50/60 px-5 py-2.5">
                    <table className="w-full text-left text-[11px]">
                      <thead>
                        <tr className="text-slate-500">
                          <th className="py-1 font-medium">Antardasha</th>
                          <th className="py-1 font-medium">Start (UTC)</th>
                          <th className="py-1 font-medium">End (UTC)</th>
                          <th className="py-1 text-right font-medium">Days</th>
                          <th className="py-1 pl-4 font-medium">State</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200/60 font-mono tabular-nums">
                        {md.antardashas.map((ad) => (
                          <tr
                            key={`${md.lord}-${ad.lord}`}
                            className={ad.is_active ? 'font-semibold text-blue-800' : 'text-slate-700'}
                          >
                            <td className="py-1.5 font-sans">
                              {md.lord} / {ad.lord}
                            </td>
                            <td className="py-1.5">{fmtShortDate(ad.start_utc)}</td>
                            <td className="py-1.5">{fmtShortDate(ad.end_utc)}</td>
                            <td className="py-1.5 text-right">{ad.duration_days.toFixed(1)}</td>
                            <td className="py-1.5 pl-4 font-sans">
                              {ad.is_active ? 'Active window' : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
