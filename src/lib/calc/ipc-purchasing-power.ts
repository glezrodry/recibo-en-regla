import { d, roundArs } from './decimal-helpers';

export interface IpcPoint {
  period: string; // YYYY-MM
  monthlyPct: number;
  indexValue: number;
}

export interface PurchasingPowerResult {
  basePeriod: string;
  currentPeriod: string;
  baseSalary: number;
  currentSalary: number;
  cumulativeInflationPct: number;
  nominalRaisePct: number;
  realVariationPct: number;
  salaryNeededToMatchIpc: number;
  monthlyPurchasingGap: number;
  timeline: Array<{
    period: string;
    monthlyPct: number;
    cumulativeFromBasePct: number;
    indexedTargetSalary: number;
  }>;
}

export function compareSalaryAgainstIpc(
  points: IpcPoint[],
  basePeriod: string,
  currentPeriod: string,
  baseSalary: number,
  currentSalary: number,
): PurchasingPowerResult {
  const sorted = [...points].sort((a, b) => a.period.localeCompare(b.period));
  const startIdx = sorted.findIndex((p) => p.period === basePeriod);
  const endIdx = sorted.findIndex((p) => p.period === currentPeriod);

  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx || baseSalary <= 0) {
    return {
      basePeriod,
      currentPeriod,
      baseSalary,
      currentSalary,
      cumulativeInflationPct: 0,
      nominalRaisePct: 0,
      realVariationPct: 0,
      salaryNeededToMatchIpc: baseSalary,
      monthlyPurchasingGap: currentSalary - baseSalary,
      timeline: [],
    };
  }

  const baseIndex = d(sorted[startIdx].indexValue);
  const endIndex = d(sorted[endIdx].indexValue);

  const inflationRatio = endIndex.div(baseIndex);
  const cumulativeInflationPct = inflationRatio.minus(1).mul(100).toDecimalPlaces(2).toNumber();

  const nominalRatio = d(currentSalary).div(d(baseSalary));
  const nominalRaisePct = nominalRatio.minus(1).mul(100).toDecimalPlaces(2).toNumber();

  // Real variation = ((1 + nominal) / (1 + inflation) - 1) * 100
  const realVariationPct = nominalRatio.div(inflationRatio).minus(1).mul(100).toDecimalPlaces(2).toNumber();

  const salaryNeededToMatchIpc = roundArs(d(baseSalary).mul(inflationRatio));
  const monthlyPurchasingGap = roundArs(d(currentSalary).minus(salaryNeededToMatchIpc));

  const timeline = sorted.slice(startIdx, endIdx + 1).map((pt) => {
    const ratio = d(pt.indexValue).div(baseIndex);
    return {
      period: pt.period,
      monthlyPct: pt.monthlyPct,
      cumulativeFromBasePct: ratio.minus(1).mul(100).toDecimalPlaces(1).toNumber(),
      indexedTargetSalary: roundArs(d(baseSalary).mul(ratio)),
    };
  });

  return {
    basePeriod,
    currentPeriod,
    baseSalary,
    currentSalary,
    cumulativeInflationPct,
    nominalRaisePct,
    realVariationPct,
    salaryNeededToMatchIpc,
    monthlyPurchasingGap,
    timeline,
  };
}
