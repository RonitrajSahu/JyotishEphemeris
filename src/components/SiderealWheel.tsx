import { useMemo, useState } from 'react';
import type { LagnaInfo, PlanetPosition, TransitPlanet } from '../lib/ephemerisEngine';
import { RASHIS } from '../lib/ephemerisEngine';

interface SiderealWheelProps {
  lagna: LagnaInfo;
  planets: PlanetPosition[];
  transits: TransitPlanet[];
  showTransits: boolean;
  activeMahadasha: string | null;
  activeAntardasha: string | null;
}

const SHORT_NAMES: Record<string, string> = {
  Sun: 'Su',
  Moon: 'Mo',
  Mercury: 'Me',
  Venus: 'Ve',
  Mars: 'Ma',
  Jupiter: 'Ju',
  Saturn: 'Sa',
  Rahu: 'Ra',
  Ketu: 'Ke',
  Lagna: 'Lg',
};

const SIGN_ABBR = ['Ari', 'Tau', 'Gem', 'Can', 'Leo', 'Vir', 'Lib', 'Sco', 'Sag', 'Cap', 'Aqu', 'Pis'];

interface HoverEntry {
  kind: 'Natal' | 'Gochar' | 'Lagna';
  name: string;
  lon: number;
  rashi: string;
  degDms: string;
  nakshatra: string;
  pada: number;
  house: number;
  speed?: number;
  retrograde?: boolean;
}

function spreadAngles(items: Array<{ id: string; rawDeg: number }>, minGapDeg: number): Map<string, number> {
  const sorted = [...items].sort((a, b) => a.rawDeg - b.rawDeg);
  const placed = sorted.map((it) => ({ ...it, deg: it.rawDeg }));
  for (let pass = 0; pass < 6; pass++) {
    for (let i = 0; i < placed.length; i++) {
      const nextIdx = (i + 1) % placed.length;
      let gap = placed[nextIdx].deg - placed[i].deg;
      if (nextIdx === 0) gap += 360;
      if (gap < minGapDeg) {
        const push = (minGapDeg - gap) / 2;
        placed[i].deg -= push;
        placed[nextIdx].deg += push;
      }
    }
  }
  const map = new Map<string, number>();
  for (const p of placed) {
    map.set(p.id, ((p.deg % 360) + 360) % 360);
  }
  return map;
}

export function SiderealWheel({
  lagna,
  planets,
  transits,
  showTransits,
  activeMahadasha,
  activeAntardasha,
}: SiderealWheelProps) {
  const [hovered, setHovered] = useState<HoverEntry | null>(null);

  const cx = 240;
  const cy = 240;
  const rOuter = 216;
  const rTransitRing = 188;
  const rSignOuter = 164;
  const rSignInner = 132;
  const rNatalRing = 104;
  const rCore = 56;

  // Orient the wheel so the Lagna rashi sits cleanly at the 9 o'clock (Ascendant) horizon.
  const baseSignOffset = lagna.rashi_index * 30;
  const degToSvgAngle = (sidLon: number) => {
    const rel = sidLon - baseSignOffset;
    // Counter-clockwise zodiac starting from 180° (left horizon)
    return ((180 - rel) * Math.PI) / 180;
  };

  const polar = (r: number, sidLon: number) => {
    const a = degToSvgAngle(sidLon);
    return { x: cx + r * Math.cos(a), y: cy - r * Math.sin(a) };
  };

  const natalAngles = useMemo(
    () =>
      spreadAngles(
        planets.map((p) => ({ id: p.name, rawDeg: p.lon })),
        11
      ),
    [planets]
  );

  const transitAngles = useMemo(
    () =>
      spreadAngles(
        transits.map((t) => ({ id: t.name, rawDeg: t.lon })),
        10
      ),
    [transits]
  );

  const dashaLords = new Set([activeMahadasha, activeAntardasha].filter(Boolean));

  return (
    <div className="flex flex-col gap-3">
      <div className="relative mx-auto w-full max-w-[390px]">
        <svg
          viewBox="0 0 480 480"
          className="h-auto w-full select-none"
          role="img"
          aria-label={`Sidereal Whole-Sign wheel centered on ${lagna.rashi} Lagna`}
          data-testid="sidereal-wheel"
        >
          {/* Outer background ring */}
          <circle cx={cx} cy={cy} r={rOuter} fill="#ffffff" stroke="#cbd5e1" strokeWidth="1" />
          <circle
            cx={cx}
            cy={cy}
            r={rSignOuter}
            fill="#f8fafc"
            stroke="#cbd5e1"
            strokeWidth="1"
          />
          <circle cx={cx} cy={cy} r={rSignInner} fill="#ffffff" stroke="#cbd5e1" strokeWidth="1" />
          <circle
            cx={cx}
            cy={cy}
            r={rCore}
            fill="#f8fafc"
            stroke="#e2e8f0"
            strokeWidth="1"
          />

          {/* Subtle radial house spokes & rashi labels */}
          {Array.from({ length: 12 }, (_, hIdx) => {
            const signIdx = (lagna.rashi_index + hIdx) % 12;
            const startLon = signIdx * 30;
            const midLon = startLon + 15;
            const p1 = polar(rCore, startLon);
            const p2 = polar(showTransits ? rOuter : rSignOuter, startLon);
            const labelPos = polar((rSignOuter + rSignInner) / 2, midLon);
            const hNumPos = polar(rCore + 15, midLon);

            return (
              <g key={signIdx}>
                <line
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke={hIdx === 0 || hIdx === 6 || hIdx === 3 || hIdx === 9 ? '#94a3b8' : '#e2e8f0'}
                  strokeWidth={hIdx === 0 ? '1.4' : '1'}
                />
                <text
                  x={labelPos.x}
                  y={labelPos.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#334155"
                  fontSize="10.5"
                  fontFamily="var(--font-mono)"
                  fontWeight={hIdx === 0 ? '600' : '500'}
                >
                  {SIGN_ABBR[signIdx]}
                </text>
                <text
                  x={hNumPos.x}
                  y={hNumPos.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#64748b"
                  fontSize="9"
                  fontFamily="var(--font-mono)"
                >
                  {hIdx + 1}
                </text>
              </g>
            );
          })}

          {/* Lagna marker arrow on inner sign ring */}
          {(() => {
            const pt = polar(rSignInner, lagna.lon);
            const tip = polar(rSignInner - 12, lagna.lon);
            return (
              <g
                className="cursor-pointer"
                onMouseEnter={() =>
                  setHovered({
                    kind: 'Lagna',
                    name: 'Lagna (Ascendant)',
                    lon: lagna.lon,
                    rashi: lagna.rashi,
                    degDms: lagna.deg_dms,
                    nakshatra: lagna.nakshatra,
                    pada: lagna.pada,
                    house: 1,
                  })
                }
                onMouseLeave={() => setHovered(null)}
              >
                <line x1={pt.x} y1={pt.y} x2={tip.x} y2={tip.y} stroke="#1d4ed8" strokeWidth="2.2" />
                <circle cx={pt.x} cy={pt.y} r="4.5" fill="#1d4ed8" />
                <text
                  x={tip.x - 4}
                  y={tip.y}
                  textAnchor="end"
                  dominantBaseline="central"
                  fill="#1d4ed8"
                  fontSize="9.5"
                  fontFamily="var(--font-mono)"
                  fontWeight="600"
                >
                  Lg
                </text>
              </g>
            );
          })()}

          {/* Natal planets */}
          {planets.map((p) => {
            const placedDeg = natalAngles.get(p.name) ?? p.lon;
            const dotPt = polar(rSignInner - 4, p.lon);
            const lblPt = polar(rNatalRing, placedDeg);
            const isDashaLord = dashaLords.has(p.name);
            const color = isDashaLord ? '#1d4ed8' : p.retrograde ? '#b45309' : '#0f172a';

            return (
              <g
                key={p.name}
                className="cursor-pointer"
                onMouseEnter={() =>
                  setHovered({
                    kind: 'Natal',
                    name: p.name,
                    lon: p.lon,
                    rashi: p.rashi,
                    degDms: p.deg_dms,
                    nakshatra: p.nakshatra,
                    pada: p.pada,
                    house: p.house,
                    speed: p.speed,
                    retrograde: p.retrograde,
                  })
                }
                onMouseLeave={() => setHovered(null)}
              >
                <line
                  x1={dotPt.x}
                  y1={dotPt.y}
                  x2={lblPt.x}
                  y2={lblPt.y}
                  stroke={isDashaLord ? '#93c5fd' : '#e2e8f0'}
                  strokeWidth="0.9"
                />
                <circle cx={dotPt.x} cy={dotPt.y} r="2.2" fill={color} />
                <circle
                  cx={lblPt.x}
                  cy={lblPt.y}
                  r="11.5"
                  fill={isDashaLord ? '#eff6ff' : '#ffffff'}
                  stroke={isDashaLord ? '#1d4ed8' : p.retrograde ? '#d97706' : '#cbd5e1'}
                  strokeWidth={isDashaLord ? '1.3' : '1'}
                />
                <text
                  x={lblPt.x}
                  y={lblPt.y + 0.5}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={color}
                  fontSize="9"
                  fontFamily="var(--font-mono)"
                  fontWeight="600"
                >
                  {SHORT_NAMES[p.name] ?? p.name.slice(0, 2)}
                  {p.retrograde ? 'R' : ''}
                </text>
              </g>
            );
          })}

          {/* Optional Gochar transit ring */}
          {showTransits &&
            transits.map((t) => {
              const placedDeg = transitAngles.get(t.name) ?? t.lon;
              const tickIn = polar(rSignOuter, t.lon);
              const tickOut = polar(rSignOuter + 6, t.lon);
              const lblPt = polar(rTransitRing, placedDeg);
              const isSlow = t.name === 'Jupiter' || t.name === 'Saturn';
              const isNode = t.name === 'Rahu' || t.name === 'Ketu';
              const stroke = isSlow ? '#047857' : isNode ? '#b45309' : '#64748b';

              return (
                <g
                  key={`t-${t.name}`}
                  className="cursor-pointer"
                  onMouseEnter={() =>
                    setHovered({
                      kind: 'Gochar',
                      name: t.name,
                      lon: t.lon,
                      rashi: t.rashi,
                      degDms: t.deg_dms,
                      nakshatra: t.nakshatra,
                      pada: t.pada,
                      house: t.house_from_lagna,
                      speed: t.speed,
                      retrograde: t.retrograde,
                    })
                  }
                  onMouseLeave={() => setHovered(null)}
                >
                  <line x1={tickIn.x} y1={tickIn.y} x2={tickOut.x} y2={tickOut.y} stroke={stroke} strokeWidth="1.2" />
                  <circle cx={lblPt.x} cy={lblPt.y} r="10" fill="#f8fafc" stroke={stroke} strokeWidth="1" strokeDasharray={t.retrograde ? '2 1.5' : undefined} />
                  <text
                    x={lblPt.x}
                    y={lblPt.y + 0.5}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill={stroke}
                    fontSize="8.5"
                    fontFamily="var(--font-mono)"
                    fontWeight="600"
                  >
                    {SHORT_NAMES[t.name] ?? t.name.slice(0, 2)}
                  </text>
                </g>
              );
            })}

          {/* Center readout */}
          <text
            x={cx}
            y={cy - 12}
            textAnchor="middle"
            fill="#64748b"
            fontSize="9"
            fontFamily="var(--font-mono)"
          >
            {RASHIS[lagna.rashi_index][1]}
          </text>
          <text
            x={cx}
            y={cy + 3}
            textAnchor="middle"
            fill="#0f172a"
            fontSize="12"
            fontWeight="600"
          >
            {lagna.rashi}
          </text>
          <text
            x={cx}
            y={cy + 18}
            textAnchor="middle"
            fill="#475569"
            fontSize="9"
            fontFamily="var(--font-mono)"
            className="tabular-nums"
          >
            {lagna.deg_dms}
          </text>
        </svg>
      </div>

      {/* Live crosshair probe readout */}
      <div className="flex min-h-[40px] flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 text-xs text-slate-600">
        {hovered ? (
          <>
            <span className="font-medium text-slate-900">
              {hovered.kind} {hovered.name}
              {hovered.retrograde ? ' (Retrograde)' : ''}
            </span>
            <span className="font-mono tabular-nums text-slate-700">
              {hovered.rashi} {hovered.degDms} · {hovered.nakshatra} P{hovered.pada} · House {hovered.house}
              {hovered.speed !== undefined ? ` · ${hovered.speed >= 0 ? '+' : ''}${hovered.speed.toFixed(4)}°/d` : ''}
            </span>
          </>
        ) : (
          <>
            <span>Hover any planet marker on the dial for exact sidereal coordinates.</span>
            <span className="font-mono text-slate-500">
              Blue = Dasha lord · Amber = Retrograde · Outer ring = Gochar
            </span>
          </>
        )}
      </div>
    </div>
  );
}
