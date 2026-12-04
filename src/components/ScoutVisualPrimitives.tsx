import { formatDecimalPtBr, getAthleteInitials, POSITION_LABELS } from '../lib/formatters';
import { resolveSafeImageSrc } from '../lib/imageUpload';
import type { AptitudeStatus, RadarAxisMetric, TacticalPosition } from '../types/api';

export function AthleteAvatar({
  photoStorageKey,
  fullName,
  jerseyNumber,
  size = 'md',
  shape = 'rounded',
  borderClassName = 'border-gold-accent',
  preferNumberFallback = false,
}: {
  photoStorageKey: string | null | undefined;
  fullName: string;
  jerseyNumber?: number | null;
  size?: 'sm' | 'md' | 'lg';
  shape?: 'rounded' | 'circle';
  borderClassName?: string;
  preferNumberFallback?: boolean;
}) {
  const safeSrc = resolveSafeImageSrc(photoStorageKey);
  const sizeClass =
    size === 'lg'
      ? 'h-20 w-20 text-2xl'
      : size === 'md'
        ? 'h-14 w-14 text-lg'
        : 'h-9 w-9 text-xs';
  const radiusClass = shape === 'circle' ? 'rounded-full' : size === 'lg' || size === 'md' ? 'rounded-lg' : 'rounded-md';

  if (safeSrc) {
    return (
      <img
        src={safeSrc}
        alt={`Foto de ${fullName}`}
        className={`${sizeClass} ${radiusClass} shrink-0 border-2 ${borderClassName} bg-header-dark object-cover`}
      />
    );
  }

  const fallbackLabel =
    preferNumberFallback && jerseyNumber != null
      ? `#${String(jerseyNumber).padStart(2, '0')}`
      : getAthleteInitials(fullName);

  return (
    <div
      className={`flex ${sizeClass} ${radiusClass} shrink-0 items-center justify-center border-2 ${borderClassName} bg-header-dark font-display font-bold text-gold-accent`}
    >
      {fallbackLabel}
    </div>
  );
}

export function ClubLogoBadge({
  logoStorageKey,
  shortCode,
  name,
  size = 'sm',
}: {
  logoStorageKey: string | null | undefined;
  shortCode: string;
  name: string;
  size?: 'sm' | 'md';
}) {
  const safeSrc = resolveSafeImageSrc(logoStorageKey);
  const sizeClass = size === 'md' ? 'h-10 w-10 text-xs' : 'h-8 w-8 text-[10px]';

  if (safeSrc) {
    return (
      <img
        src={safeSrc}
        alt={`Escudo ${name}`}
        className={`${sizeClass} shrink-0 rounded border border-white/20 bg-white object-cover`}
      />
    );
  }

  return (
    <div
      className={`flex ${sizeClass} shrink-0 items-center justify-center rounded border border-gold-accent/60 bg-header-dark font-display font-bold text-gold-accent`}
    >
      {shortCode.slice(0, 5)}
    </div>
  );
}

const TACTICAL_COORDS: Record<TacticalPosition, { x: number; y: number }> = {
  GK: { x: 14, y: 50 },
  ZAG: { x: 28, y: 50 },
  LD: { x: 32, y: 82 },
  LE: { x: 32, y: 18 },
  ALA: { x: 46, y: 84 },
  VOL: { x: 42, y: 50 },
  MC: { x: 54, y: 50 },
  MEI: { x: 66, y: 50 },
  MD: { x: 58, y: 82 },
  ME: { x: 58, y: 18 },
  PD: { x: 76, y: 82 },
  PE: { x: 76, y: 18 },
  SA: { x: 76, y: 50 },
  CA: { x: 88, y: 50 },
};

export function AptitudeStatusBadge({ status }: { status: AptitudeStatus | null }) {
  if (status === 'apto') {
    return (
      <span className="inline-flex items-center whitespace-nowrap rounded-full bg-success px-2.5 py-0.5 text-[11px] font-bold text-white">
        Apto
      </span>
    );
  }
  if (status === 'restricao_parcial') {
    return (
      <span className="inline-flex items-center whitespace-nowrap rounded-full bg-warning-bg px-2.5 py-0.5 text-[11px] font-bold text-on-warning-bg">
        Restrição
      </span>
    );
  }
  if (status === 'reabilitacao') {
    return (
      <span className="inline-flex items-center whitespace-nowrap rounded-full bg-danger px-2.5 py-0.5 text-[11px] font-bold text-white">
        Reabilitação
      </span>
    );
  }
  return (
    <span className="inline-flex items-center whitespace-nowrap rounded-full bg-surface-subtle px-2.5 py-0.5 text-[11px] font-bold text-text-muted">
      Sem anamnese
    </span>
  );
}

export function TacticalMiniPitchSvg({
  primaryPosition,
  secondaryPosition,
}: {
  primaryPosition: TacticalPosition;
  secondaryPosition: TacticalPosition | null;
}) {
  const pCoord = TACTICAL_COORDS[primaryPosition];
  const sCoord = secondaryPosition ? TACTICAL_COORDS[secondaryPosition] : null;

  const pX = (pCoord.x / 100) * 240 + 10;
  const pY = (pCoord.y / 100) * 150 + 10;
  const sX = sCoord ? (sCoord.x / 100) * 240 + 10 : null;
  const sY = sCoord ? (sCoord.y / 100) * 150 + 10 : null;

  return (
    <svg
      viewBox="0 0 260 170"
      className="h-auto w-full rounded border border-border-strong"
      role="img"
      aria-label={`Mini-campo tático indicando posição principal ${POSITION_LABELS[primaryPosition]}${secondaryPosition ? ` e secundária ${POSITION_LABELS[secondaryPosition]}` : ''}`}
    >
      <rect x="0" y="0" width="260" height="170" rx="6" fill="#15803D" />
      <rect x="26" y="0" width="26" height="170" fill="#228844" opacity="0.45" />
      <rect x="78" y="0" width="26" height="170" fill="#228844" opacity="0.45" />
      <rect x="130" y="0" width="26" height="170" fill="#228844" opacity="0.45" />
      <rect x="182" y="0" width="26" height="170" fill="#228844" opacity="0.45" />
      <rect x="234" y="0" width="26" height="170" fill="#228844" opacity="0.45" />

      <rect
        x="10"
        y="10"
        width="240"
        height="150"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="1.5"
        opacity="0.85"
      />
      <line x1="130" y1="10" x2="130" y2="160" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.85" />
      <circle
        cx="130"
        cy="85"
        r="22"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="1.5"
        opacity="0.85"
      />
      <circle cx="130" cy="85" r="2" fill="#FFFFFF" opacity="0.85" />
      <rect
        x="10"
        y="42"
        width="34"
        height="86"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="1.5"
        opacity="0.85"
      />
      <rect
        x="10"
        y="62"
        width="12"
        height="46"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="1.5"
        opacity="0.85"
      />
      <rect
        x="216"
        y="42"
        width="34"
        height="86"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="1.5"
        opacity="0.85"
      />
      <rect
        x="238"
        y="62"
        width="12"
        height="46"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="1.5"
        opacity="0.85"
      />

      {secondaryPosition && sX !== null && sY !== null && (
        <g>
          <circle cx={sX} cy={sY} r="13" fill="#FFFFFF" stroke="#111827" strokeWidth="2" />
          <text
            x={sX}
            y={sY + 3.5}
            textAnchor="middle"
            fill="#111827"
            fontFamily="Archivo, sans-serif"
            fontSize="9.5"
            fontWeight="700"
          >
            {secondaryPosition}
          </text>
        </g>
      )}

      <g>
        <circle cx={pX} cy={pY} r="15.5" fill="#F2C811" stroke="#111827" strokeWidth="2.5" />
        <text
          x={pX}
          y={pY + 4}
          textAnchor="middle"
          fill="#111827"
          fontFamily="Archivo, sans-serif"
          fontSize="10.5"
          fontWeight="700"
        >
          {primaryPosition}
        </text>
      </g>
    </svg>
  );
}

const HEX_ANGLES_DEG = [-90, -30, 30, 90, 150, 210];
const RADAR_CX = 160;
const RADAR_CY = 130;
const RADAR_RADIUS = 94;

function polarPoint(angleDeg: number, pct: number): { x: number; y: number } {
  const rad = (angleDeg * Math.PI) / 180;
  const r = (Math.max(0, Math.min(100, pct)) / 100) * RADAR_RADIUS;
  return {
    x: Number((RADAR_CX + r * Math.cos(rad)).toFixed(1)),
    y: Number((RADAR_CY + r * Math.sin(rad)).toFixed(1)),
  };
}

function buildPolygonPoints(pcts: number[]): string {
  return HEX_ANGLES_DEG.map((deg, idx) => {
    const pt = polarPoint(deg, pcts[idx] ?? 0);
    return `${pt.x},${pt.y}`;
  }).join(' ');
}

export function HexagonRadarChart({
  axes,
  secondaryAxes,
  secondaryMode = 'benchmark',
  showPercentInLabels = true,
  ariaLabel,
}: {
  axes: RadarAxisMetric[];
  secondaryAxes?: RadarAxisMetric[];
  secondaryMode?: 'benchmark' | 'athleteB';
  showPercentInLabels?: boolean;
  ariaLabel: string;
}) {
  const orderedAxes = axes.slice(0, 6);
  const primaryValues = orderedAxes.map((a) => a.valuePct);
  const secondaryValues =
    secondaryMode === 'athleteB' && secondaryAxes
      ? secondaryAxes.slice(0, 6).map((a) => a.valuePct)
      : orderedAxes.map((a) => a.benchmarkPct);

  const primaryPoints = buildPolygonPoints(primaryValues);
  const secondaryPoints = buildPolygonPoints(secondaryValues);

  const labelPlacements = [
    { x: 160, y: 21, anchor: 'middle' as const },
    { x: 250, y: 79, anchor: 'start' as const },
    { x: 250, y: 185, anchor: 'start' as const },
    { x: 160, y: 244, anchor: 'middle' as const },
    { x: 70, y: 185, anchor: 'end' as const },
    { x: 70, y: 79, anchor: 'end' as const },
  ];

  return (
    <svg viewBox="0 0 320 260" className="mx-auto h-auto w-full max-w-xs" role="img" aria-label={ariaLabel}>
      {/* Concentric Hexagons: 100%, 75%, 50%, 25% */}
      <polygon
        points={buildPolygonPoints([100, 100, 100, 100, 100, 100])}
        fill="#F3F4F6"
        stroke="#C5C6C8"
        strokeWidth="1"
      />
      <polygon
        points={buildPolygonPoints([75, 75, 75, 75, 75, 75])}
        fill="none"
        stroke="#E1E2E4"
        strokeWidth="1"
      />
      <polygon
        points={buildPolygonPoints([50, 50, 50, 50, 50, 50])}
        fill="none"
        stroke="#E1E2E4"
        strokeWidth="1"
      />
      <polygon
        points={buildPolygonPoints([25, 25, 25, 25, 25, 25])}
        fill="none"
        stroke="#E1E2E4"
        strokeWidth="1"
      />

      {/* Spokes */}
      {HEX_ANGLES_DEG.map((deg, idx) => {
        const outer = polarPoint(deg, 100);
        return (
          <line
            key={idx}
            x1={RADAR_CX}
            y1={RADAR_CY}
            x2={outer.x}
            y2={outer.y}
            stroke="#C5C6C8"
            strokeWidth="1"
          />
        );
      })}

      {/* Secondary Polygon (Benchmark OR Athlete B) */}
      {secondaryMode === 'athleteB' ? (
        <polygon
          points={secondaryPoints}
          fill="#006D30"
          fillOpacity="0.18"
          stroke="#006D30"
          strokeWidth="2"
          strokeDasharray="4 3"
        />
      ) : (
        <polygon
          points={secondaryPoints}
          fill="none"
          stroke="#5C5F60"
          strokeWidth="1.5"
          strokeDasharray="4 3"
        />
      )}

      {/* Primary Athlete Polygon */}
      <polygon
        points={primaryPoints}
        fill="#F2C811"
        fillOpacity="0.35"
        stroke="#111827"
        strokeWidth="2.5"
      />

      {/* Primary Vertices */}
      {HEX_ANGLES_DEG.map((deg, idx) => {
        const pt = polarPoint(deg, primaryValues[idx] ?? 0);
        return (
          <circle
            key={idx}
            cx={pt.x}
            cy={pt.y}
            r="3.8"
            fill="#F2C811"
            stroke="#111827"
            strokeWidth="1.5"
          />
        );
      })}

      {/* Labels */}
      {orderedAxes.map((axis, idx) => {
        const pos = labelPlacements[idx];
        const labelText = showPercentInLabels
          ? `${axis.shortLabel} (${formatDecimalPtBr(axis.valuePct, 0)}%)`
          : axis.shortLabel;
        return (
          <text
            key={axis.key}
            x={pos.x}
            y={pos.y}
            textAnchor={pos.anchor}
            fill="#111827"
            fontFamily="Lato, sans-serif"
            fontSize="10"
            fontWeight="700"
          >
            {labelText}
          </text>
        );
      })}
    </svg>
  );
}
