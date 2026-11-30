import type { CctCategory, CctScale, CctZone } from '../schemas/cct-schema';
import { d, pctOf, roundArs } from './decimal-helpers';

export interface ObservedPayslipInput {
  basic: number;
  seniority: number;
  attendance: number;
  nonRemunerative: number;
  overtime: number;
  deductions: number;
  net: number;
  /** Unregistered cash paid outside the payslip ("en negro") */
  informalCash: number;
}

export interface PayslipCheckParams {
  cct: CctScale;
  category: CctCategory;
  zone: CctZone;
  seniorityYears: number;
  hoursWorked: number;
  hasAttendanceBonus: boolean;
  overtime50Hours: number;
  overtime100Hours: number;
  isUnionAffiliated: boolean;
  observed: ObservedPayslipInput;
}

export interface LineComparison {
  key: string;
  label: string;
  expected: number;
  observed: number;
  difference: number;
  status: 'ok' | 'underpaid' | 'overpaid' | 'info';
}

export interface PayslipVerificationResult {
  expectedBasic: number;
  expectedSeniority: number;
  expectedAttendance: number;
  expectedExtraService: number;
  expectedOvertime: number;
  expectedNonRemunerative: number;
  expectedGrossRemunerative: number;
  expectedGrossTotal: number;
  expectedStatutoryDeductions: number;
  expectedUnionDeductions: number;
  expectedTotalDeductions: number;
  expectedNet: number;
  observedGrossEstimated: number;
  observedNet: number;
  netDifference: number;
  grossDifference: number;
  mrmnvhForArt245: number;
  informalCash: number;
  lines: LineComparison[];
  alerts: string[];
}

export function estimateGrossFromNet(netAmount: number, unionPct = 2.5): number {
  const statutoryPct = 17; // 11% Jubilación + 3% Ley 19.032 + 3% Obra Social
  const totalPct = statutoryPct + unionPct;
  const factor = d(100).minus(totalPct).div(100);
  if (factor.lte(0)) return netAmount;
  return roundArs(d(netAmount).div(factor));
}

export function verifyPayslip(params: PayslipCheckParams): PayslipVerificationResult {
  const {
    cct,
    category,
    zone,
    seniorityYears,
    hoursWorked,
    hasAttendanceBonus,
    overtime50Hours,
    overtime100Hours,
    isUnionAffiliated,
    observed,
  } = params;

  const zoneMult = d(zone.multiplier);
  const safeHours = hoursWorked > 0 ? d(hoursWorked) : d(cct.defaultHoursPerMonth);

  // 1. Expected basic
  const expectedBasicDec =
    cct.payMode === 'hourly'
      ? d(category.baseAmount).mul(zoneMult).mul(safeHours)
      : d(category.baseAmount).mul(zoneMult);

  // 2. Non-remunerative fixed sums + extraordinary bonus (also multiplied by zone if applicable)
  const expectedNonRemFixedDec = d(category.nonRemunerativeFixed).mul(zoneMult);
  const expectedExtraBonusDec = d(category.extraBonus);
  const expectedNonRemTotalDec = expectedNonRemFixedDec.plus(expectedExtraBonusDec);

  // 3. Seniority (Antigüedad)
  const seniorityBaseDec = cct.seniorityIncludesNonRemunerative
    ? expectedBasicDec.plus(expectedNonRemFixedDec)
    : expectedBasicDec;
  const expectedSeniorityDec = pctOf(
    seniorityBaseDec,
    d(cct.seniorityPercentPerYear).mul(Math.max(0, seniorityYears)),
  );

  // 4. Extra Service (e.g. UTHGRA 12% Complemento de Servicio)
  const expectedExtraServiceDec =
    cct.extraServicePercent > 0 ? pctOf(expectedBasicDec, cct.extraServicePercent) : d(0);

  // 5. Attendance (Presentismo)
  const attendanceBaseDec = expectedBasicDec.plus(expectedSeniorityDec);
  const expectedAttendanceDec = hasAttendanceBonus
    ? pctOf(attendanceBaseDec, cct.attendancePercent)
    : d(0);

  // 6. Overtime (Horas extras: valor hora = mensual / 200 o valor hora convenio)
  const hourlyRateDec =
    cct.payMode === 'hourly'
      ? d(category.baseAmount).mul(zoneMult)
      : expectedBasicDec.plus(expectedSeniorityDec).div(200);
  const ot50Dec = hourlyRateDec.mul(1.5).mul(Math.max(0, overtime50Hours));
  const ot100Dec = hourlyRateDec.mul(2).mul(Math.max(0, overtime100Hours));
  const expectedOvertimeDec = ot50Dec.plus(ot100Dec);

  // 7. Remunerative Gross vs Total Gross
  const expectedGrossRemDec = expectedBasicDec
    .plus(expectedSeniorityDec)
    .plus(expectedExtraServiceDec)
    .plus(expectedAttendanceDec)
    .plus(expectedOvertimeDec);
  const expectedGrossTotalDec = expectedGrossRemDec.plus(expectedNonRemTotalDec);

  // 8. Statutory deductions (11% Jubilación + 3% Ley 19.032 + 3% Obra Social = 17% on remunerative)
  const statutoryDec = pctOf(expectedGrossRemDec, 17);
  // Union deductions (on remunerative, or if Comercio FAECyS 0.5% + SEC 2% applies to all / affiliates)
  const unionPct = isUnionAffiliated ? cct.unionDeductionPercent : Math.min(0.5, cct.unionDeductionPercent);
  const unionDec = pctOf(expectedGrossRemDec, unionPct).plus(d(cct.fixedHealthExtraDeduction));
  const totalDeductionsDec = statutoryDec.plus(unionDec);

  const expectedNetDec = expectedGrossTotalDec.minus(totalDeductionsDec);

  const expectedBasic = roundArs(expectedBasicDec);
  const expectedSeniority = roundArs(expectedSeniorityDec);
  const expectedAttendance = roundArs(expectedAttendanceDec);
  const expectedExtraService = roundArs(expectedExtraServiceDec);
  const expectedOvertime = roundArs(expectedOvertimeDec);
  const expectedNonRemunerative = roundArs(expectedNonRemTotalDec);
  const expectedGrossRemunerative = roundArs(expectedGrossRemDec);
  const expectedGrossTotal = roundArs(expectedGrossTotalDec);
  const expectedStatutoryDeductions = roundArs(statutoryDec);
  const expectedUnionDeductions = roundArs(unionDec);
  const expectedTotalDeductions = roundArs(totalDeductionsDec);
  const expectedNet = roundArs(expectedNetDec);

  const observedGrossEstimated = roundArs(
    d(observed.basic)
      .plus(observed.seniority)
      .plus(observed.attendance)
      .plus(observed.nonRemunerative)
      .plus(observed.overtime),
  );

  const netDiff = roundArs(d(observed.net).minus(expectedNet));
  const grossDiff = roundArs(d(observedGrossEstimated).minus(expectedGrossTotal));

  const classify = (exp: number, obs: number): 'ok' | 'underpaid' | 'overpaid' => {
    const diff = obs - exp;
    if (Math.abs(diff) <= 500) return 'ok';
    return diff < 0 ? 'underpaid' : 'overpaid';
  };

  const lines: LineComparison[] = [
    {
      key: 'basic',
      label: 'Sueldo Básico de Convenio',
      expected: expectedBasic,
      observed: observed.basic,
      difference: roundArs(d(observed.basic).minus(expectedBasic)),
      status: classify(expectedBasic, observed.basic),
    },
    {
      key: 'seniority',
      label: `Antigüedad (${seniorityYears} ${seniorityYears === 1 ? 'año' : 'años'})`,
      expected: expectedSeniority,
      observed: observed.seniority,
      difference: roundArs(d(observed.seniority).minus(expectedSeniority)),
      status: classify(expectedSeniority, observed.seniority),
    },
    {
      key: 'attendance',
      label: cct.attendanceLabel,
      expected: expectedAttendance,
      observed: observed.attendance,
      difference: roundArs(d(observed.attendance).minus(expectedAttendance)),
      status: classify(expectedAttendance, observed.attendance),
    },
  ];

  if (expectedExtraService > 0) {
    lines.push({
      key: 'extraService',
      label: cct.extraServiceLabel || 'Adicional Convenio',
      expected: expectedExtraService,
      observed: 0,
      difference: -expectedExtraService,
      status: 'info',
    });
  }

  if (expectedNonRemunerative > 0 || observed.nonRemunerative > 0) {
    lines.push({
      key: 'nonRemunerative',
      label: 'Sumas No Remunerativas / Bono',
      expected: expectedNonRemunerative,
      observed: observed.nonRemunerative,
      difference: roundArs(d(observed.nonRemunerative).minus(expectedNonRemunerative)),
      status: classify(expectedNonRemunerative, observed.nonRemunerative),
    });
  }

  if (expectedOvertime > 0 || observed.overtime > 0) {
    lines.push({
      key: 'overtime',
      label: 'Horas Extras (50% / 100%)',
      expected: expectedOvertime,
      observed: observed.overtime,
      difference: roundArs(d(observed.overtime).minus(expectedOvertime)),
      status: classify(expectedOvertime, observed.overtime),
    });
  }

  lines.push({
    key: 'deductions',
    label: 'Retenciones y Aportes (17% Ley + Sindicato)',
    expected: expectedTotalDeductions,
    observed: observed.deductions,
    difference: roundArs(d(observed.deductions).minus(expectedTotalDeductions)),
    status: Math.abs(observed.deductions - expectedTotalDeductions) <= 1000 ? 'ok' : 'info',
  });

  const alerts: string[] = [];
  if (netDiff < -2000) {
    alerts.push(
      `Tu neto declarado está ${formatDiff(Math.abs(netDiff))} por debajo de la escala vigente (${cct.code} · ${cct.periodLabel}).`,
    );
  }
  if (observed.basic > 0 && observed.basic < expectedBasic - 1000) {
    alerts.push(
      `El básico de tu recibo es inferior al mínimo de la categoría "${category.label}".`,
    );
  }
  if (observed.informalCash > 0) {
    alerts.push(
      `Declaraste pagos fuera de recibo ("en negro"). Esa suma no genera aportes jubilatorios ni figura automáticamente en liquidaciones formales sin reclamo.`,
    );
  }
  if (expectedNonRemunerative > 0) {
    alerts.push(
      `Este tramo incluye sumas no remunerativas por ${formatDiff(expectedNonRemunerative)} que no computan para jubilación salvo que el acuerdo prevea aportes de obra social.`,
    );
  }

  return {
    expectedBasic,
    expectedSeniority,
    expectedAttendance,
    expectedExtraService,
    expectedOvertime,
    expectedNonRemunerative,
    expectedGrossRemunerative,
    expectedGrossTotal,
    expectedStatutoryDeductions,
    expectedUnionDeductions,
    expectedTotalDeductions,
    expectedNet,
    observedGrossEstimated,
    observedNet: observed.net,
    netDifference: netDiff,
    grossDifference: grossDiff,
    mrmnvhForArt245: expectedGrossRemunerative,
    informalCash: observed.informalCash,
    lines,
    alerts,
  };
}

function formatDiff(val: number): string {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 0,
  }).format(val);
}
