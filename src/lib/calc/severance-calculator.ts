import { d, roundArs } from './decimal-helpers';

export type DismissalType = 'sin_causa' | 'con_causa' | 'renuncia';
export type CompanySize = 'micro_hasta_5' | 'pyme_6_100' | 'general_mas_100';
export type SeveranceRegime = 'art245' | 'fondo_cese';

export interface SeveranceInput {
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  dismissalType: DismissalType;
  companySize: CompanySize;
  cctAdoptsExtendedProbation: boolean;
  severanceRegime: SeveranceRegime;
  /** Mejor Remuneración Mensual, Normal y Habitual (BRUTA remunerativa) */
  bestRemunerativeGross: number;
  /** Variable monthly concepts average over last 6 months (Ley 27.802) */
  variableAvg6Months: number;
  /** Variable monthly concepts average over last 12 months (Ley 27.802) */
  variableAvg12Months: number;
  /** Non-remunerative CCT sums active in the last month */
  nonRemunerativeSums: number;
  /** Informal cash paid outside the payslip ("en negro") */
  informalMonthlyCash: number;
  /** Toggle: compare against pre-reform CABA historical SAC prorate (+8.33%) */
  includePreReformSacProrate: boolean;
  /** CCT Art. 245 cap (3x promedio convenio). 0 means no cap */
  cctArt245Cap: number;
  /** Apply Supreme Court "Vizzoti" 67% floor when cap reduces base by >33% */
  applyVizzotiFloor: boolean;
  /** Was written preaviso given? */
  preavisoGiven: boolean;
  /** Vacation days already taken in the dismissal calendar year */
  vacationDaysAlreadyTaken: number;
}

export interface SeveranceResult {
  totalDays: number;
  years: number;
  months: number;
  days: number;
  probationLimitMonths: number;
  inProbationPeriod: boolean;
  art245PeriodsCounted: number;
  selectedVariableAvg: number;
  computedBaseSalary: number;
  cappedBaseSalary: number;
  capAppliedReason: string;
  indemnizacionArt245: number;
  preaviso: number;
  sacSobrePreaviso: number;
  integracionMes: number;
  sacSobreIntegracion: number;
  sacProporcional: number;
  vacacionesNoGozadas: number;
  sacSobreVacaciones: number;
  fondoCeseEstimado: number;
  totalLiquidacionFormal: number;
  informalPotentialDiff: number;
  preReformSacDelta: number;
  legalNotes: string[];
}

export function calculateSeverance(input: SeveranceInput): SeveranceResult {
  const start = new Date(`${input.startDate}T00:00:00`);
  const end = new Date(`${input.endDate}T00:00:00`);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
    return emptyResult('Revisá que la fecha de egreso sea igual o posterior a la de ingreso.');
  }

  const diffMs = end.getTime() - start.getTime();
  const totalDays = Math.floor(diffMs / (1000 * 60 * 60 * 24)) + 1;

  // Calendar years, months, days calculation
  let years = end.getFullYear() - start.getFullYear();
  let months = end.getMonth() - start.getMonth();
  let days = end.getDate() - start.getDate();

  if (days < 0) {
    months -= 1;
    const prevMonthEnd = new Date(end.getFullYear(), end.getMonth(), 0);
    days += prevMonthEnd.getDate();
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  // Probation Period under Ley 27.742 / Ley 27.802 (Art. 92 bis LCT)
  let probationLimitMonths = 6;
  if (input.cctAdoptsExtendedProbation) {
    if (input.companySize === 'micro_hasta_5') probationLimitMonths = 12;
    else if (input.companySize === 'pyme_6_100') probationLimitMonths = 8;
  }

  const totalFullMonths = years * 12 + months;
  const inProbationPeriod =
    totalFullMonths < probationLimitMonths ||
    (totalFullMonths === probationLimitMonths && days === 0);

  // Variable pay rule under Ley 27.802: higher of 6-month avg vs 12-month avg
  const selectedVariableAvg = Math.max(
    0,
    input.variableAvg6Months,
    input.variableAvg12Months,
  );

  // Base MRMNVH (excluding SAC/vacaciones per Ley 27.802)
  const baseDec = d(input.bestRemunerativeGross).plus(selectedVariableAvg);
  const computedBaseSalary = roundArs(baseDec);

  // Tope Art. 245 & Fallo Vizzoti (67% floor)
  let cappedBaseDec = baseDec;
  let capAppliedReason = 'Sin tope aplicado (tu remuneración está por debajo del tope CCT).';

  if (input.cctArt245Cap > 0 && baseDec.gt(input.cctArt245Cap)) {
    const capDec = d(input.cctArt245Cap);
    const vizzotiFloorDec = baseDec.mul(0.67);
    if (input.applyVizzotiFloor && capDec.lt(vizzotiFloorDec)) {
      cappedBaseDec = vizzotiFloorDec;
      capAppliedReason =
        'Se aplicó piso CSJN "Vizzoti" (67% de tu MRMNVH) porque el tope de convenio reducía más del 33%.';
    } else {
      cappedBaseDec = capDec;
      capAppliedReason = 'Se aplicó el tope indemnizatorio de 3x promedio del convenio (Art. 245 LCT).';
    }
  }

  const cappedBaseSalary = roundArs(cappedBaseDec);

  // Art. 245 periods: 1 per year or fraction > 3 months
  const hasFractionOver3Months = months > 3 || (months === 3 && days > 0);
  const art245PeriodsCounted =
    inProbationPeriod || input.dismissalType !== 'sin_causa'
      ? 0
      : years + (hasFractionOver3Months ? 1 : 0);

  // Fondo de Cese (UOCRA Ley 22.250: 12% first year, 8% subsequent years)
  let fondoCeseEstimado = 0;
  if (input.severanceRegime === 'fondo_cese') {
    const firstYearMonths = Math.min(12, totalFullMonths + (days > 0 ? 1 : 0));
    const afterFirstYearMonths = Math.max(0, totalFullMonths + (days > 0 ? 1 : 0) - 12);
    const fondoDec = baseDec
      .mul(0.12)
      .mul(firstYearMonths)
      .plus(baseDec.mul(0.08).mul(afterFirstYearMonths));
    fondoCeseEstimado = roundArs(fondoDec);
  }

  const indemnizacionArt245 =
    input.severanceRegime === 'art245' && input.dismissalType === 'sin_causa' && !inProbationPeriod
      ? roundArs(cappedBaseDec.mul(art245PeriodsCounted))
      : 0;

  // Preaviso (Art. 231/232 LCT) - NOT owed in probation under Ley 27.742/27.802, nor in renuncia/con causa
  let preavisoMonths = 0;
  if (input.dismissalType === 'sin_causa' && !inProbationPeriod && !input.preavisoGiven && input.severanceRegime === 'art245') {
    preavisoMonths = years >= 5 ? 2 : 1;
  }
  const preavisoDec = baseDec.mul(preavisoMonths);
  const sacSobrePreavisoDec = preavisoDec.div(12);

  // Integración mes de despido (Art. 233 LCT)
  const daysInEndMonth = new Date(end.getFullYear(), end.getMonth() + 1, 0).getDate();
  const remainingDaysInMonth = Math.max(0, daysInEndMonth - end.getDate());
  const appliesIntegracion =
    input.dismissalType === 'sin_causa' &&
    !inProbationPeriod &&
    input.severanceRegime === 'art245' &&
    remainingDaysInMonth > 0;

  const integracionMesDec = appliesIntegracion
    ? baseDec.div(daysInEndMonth).mul(remainingDaysInMonth)
    : d(0);
  const sacSobreIntegracionDec = integracionMesDec.div(12);

  // SAC Proporcional (owed in ALL terminations: sin causa, con causa, renuncia, prueba)
  const semesterStart =
    end.getMonth() < 6
      ? new Date(end.getFullYear(), 0, 1)
      : new Date(end.getFullYear(), 6, 1);
  const semesterEnd =
    end.getMonth() < 6
      ? new Date(end.getFullYear(), 5, 30)
      : new Date(end.getFullYear(), 11, 31);
  const effectiveSemesterStart = start > semesterStart ? start : semesterStart;
  const workedDaysInSemester = Math.max(
    1,
    Math.floor((end.getTime() - effectiveSemesterStart.getTime()) / (1000 * 60 * 60 * 24)) + 1,
  );
  const totalDaysInSemester =
    Math.floor((semesterEnd.getTime() - semesterStart.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  const sacProporcionalDec = baseDec
    .div(2)
    .mul(workedDaysInSemester)
    .div(totalDaysInSemester);

  // Vacaciones no gozadas (Art. 156 LCT) - owed in ALL terminations
  const yearStart = new Date(end.getFullYear(), 0, 1);
  const effectiveYearStart = start > yearStart ? start : yearStart;
  const workedDaysInYear = Math.max(
    1,
    Math.floor((end.getTime() - effectiveYearStart.getTime()) / (1000 * 60 * 60 * 24)) + 1,
  );

  let annualVacDays = 14;
  if (years >= 20) annualVacDays = 35;
  else if (years >= 10) annualVacDays = 28;
  else if (years >= 5) annualVacDays = 21;
  else if (totalDays < 180 && workedDaysInYear < 180) {
    // Less than half year worked -> 1 day per 20 worked days
    annualVacDays = Math.floor(workedDaysInYear / 20);
  }

  const accruedVacDays =
    totalDays < 180 && workedDaysInYear < 180
      ? Math.max(0, annualVacDays - input.vacationDaysAlreadyTaken)
      : Math.max(0, (annualVacDays * workedDaysInYear) / 365 - input.vacationDaysAlreadyTaken);

  const vacacionesNoGozadasDec = baseDec.div(25).mul(accruedVacDays);
  const sacSobreVacacionesDec = vacacionesNoGozadasDec.div(12);

  // Total formal
  const totalFormalDec = d(indemnizacionArt245)
    .plus(preavisoDec)
    .plus(sacSobrePreavisoDec)
    .plus(integracionMesDec)
    .plus(sacSobreIntegracionDec)
    .plus(sacProporcionalDec)
    .plus(vacacionesNoGozadasDec)
    .plus(sacSobreVacacionesDec)
    .plus(fondoCeseEstimado);

  // Informal cash impact comparison (if worker receives off-the-books cash)
  const informalDec = d(input.informalMonthlyCash);
  const informalPotentialDiff =
    input.dismissalType === 'sin_causa' && !inProbationPeriod && informalDec.gt(0)
      ? roundArs(
          informalDec
            .mul(art245PeriodsCounted + preavisoMonths)
            .plus(informalDec.div(2).mul(workedDaysInSemester).div(totalDaysInSemester)),
        )
      : 0;

  // Comparison with pre-reform SAC prorate (CABA historical +8.33% on Art. 245 base)
  const preReformSacDelta =
    input.includePreReformSacProrate && indemnizacionArt245 > 0
      ? roundArs(d(indemnizacionArt245).div(12))
      : 0;

  const legalNotes: string[] = [];
  if (inProbationPeriod) {
    legalNotes.push(
      `Estás dentro del período de prueba vigente (${probationLimitMonths} meses según Ley 27.742/27.802 y dotación). No corresponde Art. 245 ni preaviso, pero SÍ SAC proporcional y vacaciones no gozadas.`,
    );
  } else if (input.dismissalType === 'sin_causa' && input.severanceRegime === 'art245') {
    legalNotes.push(
      `Bajo la Ley 27.802, la base del Art. 245 excluye aguinaldo, vacaciones y premios no mensuales, y computa el mejor promedio variable (6 vs 12 meses: ${formatArsNote(selectedVariableAvg)}).`,
    );
  }

  if (input.severanceRegime === 'fondo_cese') {
    legalNotes.push(
      'Este convenio opera bajo Fondo de Cese Laboral (Ley 22.250 UOCRA): no aplica Art. 245 ni preaviso sino el retiro del fondo acumulado (12% primer año + 8% subsiguientes).',
    );
  }

  if (input.dismissalType === 'renuncia') {
    legalNotes.push(
      'En renuncia voluntaria corresponden únicamente los haberes trabajados del mes, el SAC proporcional y las vacaciones no gozadas (+ SAC s/vacaciones).',
    );
  } else if (input.dismissalType === 'con_causa') {
    legalNotes.push(
      'En despido con justa causa probada no corresponde Art. 245 ni preaviso (sí SAC y vacaciones proporcionales). Si la causa es discutible, consultá para impugnarla.',
    );
  }

  if (input.nonRemunerativeSums > 0) {
    legalNotes.push(
      `Tenés ${formatArsNote(input.nonRemunerativeSums)} en sumas no remunerativas de paritaria; existen fallos que ordenan incluirlas en la base si son habituales y permanentes.`,
    );
  }

  return {
    totalDays,
    years,
    months,
    days,
    probationLimitMonths,
    inProbationPeriod,
    art245PeriodsCounted,
    selectedVariableAvg,
    computedBaseSalary,
    cappedBaseSalary,
    capAppliedReason,
    indemnizacionArt245,
    preaviso: roundArs(preavisoDec),
    sacSobrePreaviso: roundArs(sacSobrePreavisoDec),
    integracionMes: roundArs(integracionMesDec),
    sacSobreIntegracion: roundArs(sacSobreIntegracionDec),
    sacProporcional: roundArs(sacProporcionalDec),
    vacacionesNoGozadas: roundArs(vacacionesNoGozadasDec),
    sacSobreVacaciones: roundArs(sacSobreVacacionesDec),
    fondoCeseEstimado,
    totalLiquidacionFormal: roundArs(totalFormalDec),
    informalPotentialDiff,
    preReformSacDelta,
    legalNotes,
  };
}

function emptyResult(note: string): SeveranceResult {
  return {
    totalDays: 0,
    years: 0,
    months: 0,
    days: 0,
    probationLimitMonths: 6,
    inProbationPeriod: false,
    art245PeriodsCounted: 0,
    selectedVariableAvg: 0,
    computedBaseSalary: 0,
    cappedBaseSalary: 0,
    capAppliedReason: '',
    indemnizacionArt245: 0,
    preaviso: 0,
    sacSobrePreaviso: 0,
    integracionMes: 0,
    sacSobreIntegracion: 0,
    sacProporcional: 0,
    vacacionesNoGozadas: 0,
    sacSobreVacaciones: 0,
    fondoCeseEstimado: 0,
    totalLiquidacionFormal: 0,
    informalPotentialDiff: 0,
    preReformSacDelta: 0,
    legalNotes: [note],
  };
}

function formatArsNote(val: number): string {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 0,
  }).format(val);
}
