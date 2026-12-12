import { HealthRecord } from '@/types';

/**
 * Parse CSV health data from common sources (Mi Fitness, Apple Health exports via Shortcuts, Google Fit, generic).
 * Auto-detects columns by header name (case-insensitive, Japanese/English).
 */

const COLUMN_MAP: Record<string, keyof HealthRecord> = {
  // Date
  'date': 'date',
  'day': 'date',
  '日付': 'date',
  'timestamp': 'date',

  // Sleep
  'sleep': 'sleepHours',
  'sleep_hours': 'sleepHours',
  'sleep hours': 'sleepHours',
  'sleep_duration': 'sleepHours',
  '睡眠': 'sleepHours',
  '睡眠時間': 'sleepHours',
  'total_sleep': 'sleepHours',

  // Steps
  'steps': 'steps',
  'step_count': 'steps',
  '歩数': 'steps',

  // Heart rate
  'heart_rate': 'heartRateAvg',
  'heartrate': 'heartRateAvg',
  'hr_avg': 'heartRateAvg',
  'avg_hr': 'heartRateAvg',
  '心拍': 'heartRateAvg',
  '平均心拍': 'heartRateAvg',
  'hr_min': 'heartRateMin',
  'min_hr': 'heartRateMin',
  'hr_max': 'heartRateMax',
  'max_hr': 'heartRateMax',

  // Calories
  'calories': 'caloriesBurned',
  'calories_burned': 'caloriesBurned',
  'energy_burned': 'caloriesBurned',
  '消費カロリー': 'caloriesBurned',

  // Weight
  'weight': 'weight',
  '体重': 'weight',

  // SpO2
  'spo2': 'spo2',
  'oxygen': 'spo2',
  '酸素飽和度': 'spo2',

  // Stress
  'stress': 'stressAvg',
  'stress_avg': 'stressAvg',
  'ストレス': 'stressAvg',
};

export interface ParseResult {
  records: HealthRecord[];
  warnings: string[];
  skipped: number;
  columnMapping: Record<string, keyof HealthRecord>;
}

function normalizeDate(s: string): string | null {
  if (!s) return null;
  // ISO format already
  const isoMatch = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;

  // Slash format: 2024/01/15 or 1/15/2024
  const slashMatch = s.match(/^(\d{1,4})\/(\d{1,2})\/(\d{1,4})/);
  if (slashMatch) {
    const [, a, b, c] = slashMatch;
    let y, m, d;
    if (a.length === 4) {
      y = a; m = b.padStart(2, '0'); d = c.padStart(2, '0');
    } else {
      y = c.length === 4 ? c : `20${c}`;
      m = a.padStart(2, '0');
      d = b.padStart(2, '0');
    }
    return `${y}-${m}-${d}`;
  }

  // Try Date parse
  const d = new Date(s);
  if (isNaN(d.getTime())) return null;
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const da = String(d.getDate()).padStart(2, '0');
  return `${y}-${mo}-${da}`;
}

function parseNumber(s: string): number | undefined {
  if (!s) return undefined;
  const cleaned = s.replace(/[^\d.-]/g, '');
  if (!cleaned) return undefined;
  const n = parseFloat(cleaned);
  return isNaN(n) ? undefined : n;
}

// Convert minutes/seconds to hours when field is sleep and value is large
function normalizeSleepHours(raw: number): number {
  if (raw > 1000) return Math.round(raw / 3600 * 10) / 10; // seconds
  if (raw > 24) return Math.round(raw / 60 * 10) / 10; // minutes
  return Math.round(raw * 10) / 10;
}

export function parseHealthCSV(text: string, source = 'csv'): ParseResult {
  const warnings: string[] = [];
  const lines = text.split(/\r?\n/).filter(l => l.trim());
  if (lines.length < 2) {
    return { records: [], warnings: ['データ行がありません'], skipped: 0, columnMapping: {} };
  }

  // Detect delimiter
  const first = lines[0];
  const delimiter = first.includes('\t') ? '\t' : first.includes(';') ? ';' : ',';

  const headers = lines[0].split(delimiter).map(h => h.trim().replace(/^["']|["']$/g, '').toLowerCase());
  const columnMapping: Record<string, keyof HealthRecord> = {};

  headers.forEach((h, idx) => {
    const normalized = h.replace(/\s+/g, '_');
    const direct = COLUMN_MAP[h] || COLUMN_MAP[normalized];
    if (direct) {
      columnMapping[String(idx)] = direct;
    }
  });

  if (!Object.values(columnMapping).includes('date')) {
    warnings.push('日付カラムが見つかりません。先頭列を日付として扱います。');
    columnMapping['0'] = 'date';
  }

  const records: HealthRecord[] = [];
  let skipped = 0;
  const dateMap = new Map<string, HealthRecord>();

  for (let i = 1; i < lines.length; i++) {
    const cells = lines[i].split(delimiter).map(c => c.trim().replace(/^["']|["']$/g, ''));
    if (cells.length < 2) {
      skipped++;
      continue;
    }

    const record: Partial<HealthRecord> = { source };
    for (let idx = 0; idx < cells.length; idx++) {
      const field = columnMapping[String(idx)];
      if (!field) continue;
      const raw = cells[idx];
      if (!raw) continue;

      if (field === 'date') {
        const norm = normalizeDate(raw);
        if (norm) record.date = norm;
      } else {
        const num = parseNumber(raw);
        if (num !== undefined) {
          if (field === 'sleepHours') {
            record.sleepHours = normalizeSleepHours(num);
          } else {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            (record as any)[field] = num;
          }
        }
      }
    }

    if (!record.date) {
      skipped++;
      continue;
    }

    // Merge records for the same date
    const existing = dateMap.get(record.date);
    if (existing) {
      dateMap.set(record.date, { ...existing, ...record } as HealthRecord);
    } else {
      dateMap.set(record.date, record as HealthRecord);
    }
  }

  dateMap.forEach(r => records.push(r));
  records.sort((a, b) => a.date.localeCompare(b.date));

  return { records, warnings, skipped, columnMapping };
}
