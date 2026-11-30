import * as v from 'valibot';

export const CctCategorySchema = v.object({
  id: v.string(),
  label: v.string(),
  group: v.string(),
  /** Base salary in ARS (monthly for monthly conventions, hourly for hourly conventions) */
  baseAmount: v.pipe(v.number(), v.minValue(0)),
  /** Fixed non-remunerative sum included in the current paritaria tranche (ARS) */
  nonRemunerativeFixed: v.optional(v.number(), 0),
  /** Extraordinary monthly bonus (ARS, non-remunerative) */
  extraBonus: v.optional(v.number(), 0),
});

export const CctZoneSchema = v.object({
  id: v.string(),
  label: v.string(),
  multiplier: v.pipe(v.number(), v.minValue(0.5), v.maxValue(3)),
});

export const CctScaleSchema = v.object({
  id: v.string(),
  code: v.string(),
  name: v.string(),
  union: v.string(),
  periodLabel: v.string(),
  resolutionRef: v.string(),
  sourceUrl: v.string(),
  payMode: v.picklist(['monthly', 'hourly']),
  defaultHoursPerMonth: v.optional(v.number(), 176),
  /** Annual seniority percentage (e.g. 1 = 1% per year) */
  seniorityPercentPerYear: v.pipe(v.number(), v.minValue(0), v.maxValue(10)),
  /** Seniority applies to basic only or basic + non-remunerative */
  seniorityIncludesNonRemunerative: v.optional(v.boolean(), false),
  /** Attendance bonus percentage (e.g. 8.3333 for 1/12 in Comercio, 20 for UOCRA, 10 for UTHGRA) */
  attendancePercent: v.pipe(v.number(), v.minValue(0), v.maxValue(35)),
  attendanceLabel: v.string(),
  /** Service / extra fixed percentage (e.g. 12% Complemento de Servicio in UTHGRA) */
  extraServicePercent: v.optional(v.number(), 0),
  extraServiceLabel: v.optional(v.string(), ''),
  /** Union deduction percentage on remunerative gross */
  unionDeductionPercent: v.pipe(v.number(), v.minValue(0), v.maxValue(10)),
  unionDeductionLabel: v.string(),
  /** Extra fixed deduction (e.g. $100 OSECAC solidarity contribution in Comercio) */
  fixedHealthExtraDeduction: v.optional(v.number(), 0),
  /** Severance system: standard Art. 245 LCT or Fondo de Cese (e.g. Ley 22.250 UOCRA) */
  severanceRegime: v.picklist(['art245', 'fondo_cese']),
  /** Reference Art. 245 cap (3x average CCT salary per Supreme Court Vizzoti floor) */
  art245CapAmount: v.pipe(v.number(), v.minValue(0)),
  zones: v.optional(v.array(CctZoneSchema), [{ id: 'general', label: 'País / General', multiplier: 1 }]),
  categories: v.pipe(v.array(CctCategorySchema), v.minLength(1)),
});

export const CctCatalogSchema = v.object({
  version: v.string(),
  updatedAt: v.string(),
  conventions: v.pipe(v.array(CctScaleSchema), v.minLength(1)),
});

export type CctCategory = v.InferOutput<typeof CctCategorySchema>;
export type CctZone = v.InferOutput<typeof CctZoneSchema>;
export type CctScale = v.InferOutput<typeof CctScaleSchema>;
export type CctCatalog = v.InferOutput<typeof CctCatalogSchema>;

export function parseCctCatalog(raw: unknown): CctCatalog {
  return v.parse(CctCatalogSchema, raw);
}

export function parseSingleCct(raw: unknown): CctScale {
  return v.parse(CctScaleSchema, raw);
}
