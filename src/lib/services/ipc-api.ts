import fallbackData from '../data/ipc-fallback.json';
import type { IpcPoint } from '../calc/ipc-purchasing-power';

export interface IpcDatasetResult {
  points: IpcPoint[];
  sourceMode: 'live' | 'fallback';
  lastPublishedMonth: string;
  note: string;
}

const INDEC_SERIES_URL =
  'https://apis.datos.gob.ar/series/api/series/?ids=148.3_INIVELNAL_DICI_M_26&limit=36&sort=desc';

export function getFallbackIpcDataset(): IpcDatasetResult {
  return {
    points: fallbackData.points,
    sourceMode: 'fallback',
    lastPublishedMonth: fallbackData.lastPublishedMonth,
    note: fallbackData.note,
  };
}

export async function fetchIndecIpcDataset(): Promise<IpcDatasetResult> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return getFallbackIpcDataset();
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);

  try {
    const res = await fetch(INDEC_SERIES_URL, { signal: controller.signal });
    if (!res.ok) {
      return getFallbackIpcDataset();
    }
    const payload = (await res.json()) as {
      data?: Array<[string, number | null]>;
    };

    if (!Array.isArray(payload.data) || payload.data.length < 2) {
      return getFallbackIpcDataset();
    }

    // API returns newest first: [dateStr, indexValue]
    const chronological = payload.data
      .filter((row): row is [string, number] => typeof row[0] === 'string' && typeof row[1] === 'number')
      .map(([dateStr, value]) => ({
        period: dateStr.slice(0, 7),
        indexValue: Number(value.toFixed(2)),
      }))
      .sort((a, b) => a.period.localeCompare(b.period));

    const computed: IpcPoint[] = chronological.map((item, idx) => {
      if (idx === 0) {
        return { ...item, monthlyPct: 0 };
      }
      const prev = chronological[idx - 1].indexValue;
      const pct = prev > 0 ? Number((((item.indexValue / prev) - 1) * 100).toFixed(2)) : 0;
      return { ...item, monthlyPct: pct };
    });

    // Keep points from 2025-01 onward if available, or all
    const filtered = computed.filter((p) => p.period >= '2025-01');
    const points = filtered.length >= 3 ? filtered : computed;

    if (points.length < 3) {
      return getFallbackIpcDataset();
    }

    // Compare against fallback so we never regress older than fallback
    const latestLive = points[points.length - 1].period;
    if (latestLive < fallbackData.lastPublishedMonth) {
      return getFallbackIpcDataset();
    }

    return {
      points,
      sourceMode: 'live',
      lastPublishedMonth: latestLive,
      note: `Serie oficial INDEC sincronizada en vivo (${latestLive}).`,
    };
  } catch {
    return getFallbackIpcDataset();
  } finally {
    clearTimeout(timeout);
  }
}
