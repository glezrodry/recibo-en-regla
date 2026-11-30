import { describe, expect, it } from 'vitest';
import rawCatalog from '../src/lib/data/cct-scales.json';
import rawIpcFallback from '../src/lib/data/ipc-fallback.json';
import { compareSalaryAgainstIpc } from '../src/lib/calc/ipc-purchasing-power';
import { verifyPayslip } from '../src/lib/calc/payslip-verifier';
import { calculateSeverance } from '../src/lib/calc/severance-calculator';
import { extractPayslipFieldsFromText } from '../src/lib/parsers/receipt-text-parser';
import { parseCctCatalog } from '../src/lib/schemas/cct-schema';

describe('ReciboEnRegla — Catálogo CCT y Motor Laboral (Nov 2026)', () => {
  const catalog = parseCctCatalog(rawCatalog);

  it('valida los 13 convenios y regímenes vigentes a noviembre 2026 con Valibot', () => {
    expect(catalog.conventions).toHaveLength(13);
    expect(catalog.conventions.map((c) => c.id)).toEqual([
      'comercio-130-75',
      'uocra-76-75',
      'uthgra-389-04',
      'sanidad-122-75',
      'uom-260-75',
      'camioneros-40-89',
      'suterh-589-10',
      'utedyc-804-23',
      'smata-27-88',
      'alimentacion-244-94',
      'seguridad-507-07',
      'bancarios-18-75',
      'casas-particulares-26844',
    ]);
  });

  it('verifica recibo testigo de Comercio CCT 130/75 detectando diferencia neta en contra', () => {
    const comercio = catalog.conventions[0];
    const vendedorA = comercio.categories.find((c) => c.id === 'vendedor-a')!;
    const zoneGeneral = comercio.zones[0];

    const res = verifyPayslip({
      cct: comercio,
      category: vendedorA,
      zone: zoneGeneral,
      seniorityYears: 3,
      hoursWorked: 200,
      hasAttendanceBonus: true,
      overtime50Hours: 0,
      overtime100Hours: 0,
      isUnionAffiliated: true,
      observed: {
        basic: 1140000,
        seniority: 34200,
        attendance: 97850,
        nonRemunerative: 95000,
        overtime: 0,
        deductions: 248050,
        net: 1119000,
        informalCash: 0,
      },
    });

    expect(res.expectedBasic).toBe(1251069);
    expect(res.expectedNonRemunerative).toBe(145000);
    expect(res.netDifference).toBeLessThan(-100000);
    expect(res.alerts.length).toBeGreaterThan(0);
  });

  it('calcula correctamente UOCRA CCT 76/75 por hora en Zona B con Asistencia Perfecta 20%', () => {
    const uocra = catalog.conventions[1];
    const oficial = uocra.categories.find((c) => c.id === 'oficial')!;
    const zonaB = uocra.zones.find((z) => z.id === 'zona-b')!;

    const res = verifyPayslip({
      cct: uocra,
      category: oficial,
      zone: zonaB,
      seniorityYears: 1,
      hoursWorked: 176,
      hasAttendanceBonus: true,
      overtime50Hours: 0,
      overtime100Hours: 0,
      isUnionAffiliated: true,
      observed: {
        basic: 1308326,
        seniority: 0,
        attendance: 261665,
        nonRemunerative: 0,
        overtime: 0,
        deductions: 306148,
        net: 1263843,
        informalCash: 0,
      },
    });

    // 6697 * 1.11 * 176 = 1308325.92
    expect(res.expectedBasic).toBe(1308325.92);
    expect(res.expectedAttendance).toBe(261665.18);
    expect(Math.abs(res.netDifference)).toBeLessThan(100);
  });

  it('aplica período de prueba ampliado (8 meses PyME) bajo Ley 27.742 / 27.802', () => {
    const res = calculateSeverance({
      startDate: '2026-05-01',
      endDate: '2026-11-28',
      dismissalType: 'sin_causa',
      companySize: 'pyme_6_100',
      cctAdoptsExtendedProbation: true,
      severanceRegime: 'art245',
      bestRemunerativeGross: 1400000,
      variableAvg6Months: 0,
      variableAvg12Months: 0,
      nonRemunerativeSums: 0,
      informalMonthlyCash: 0,
      includePreReformSacProrate: false,
      cctArt245Cap: 4200000,
      applyVizzotiFloor: true,
      preavisoGiven: false,
      vacationDaysAlreadyTaken: 0,
    });

    expect(res.probationLimitMonths).toBe(8);
    expect(res.inProbationPeriod).toBe(true);
    expect(res.indemnizacionArt245).toBe(0);
    expect(res.preaviso).toBe(0);
    expect(res.sacProporcional).toBeGreaterThan(0);
    expect(res.vacacionesNoGozadas).toBeGreaterThan(0);
  });

  it('aplica piso CSJN Vizzoti 67% y mejor promedio variable (6 vs 12 meses) en Art. 245', () => {
    const res = calculateSeverance({
      startDate: '2023-01-10',
      endDate: '2026-11-28',
      dismissalType: 'sin_causa',
      companySize: 'general_mas_100',
      cctAdoptsExtendedProbation: false,
      severanceRegime: 'art245',
      bestRemunerativeGross: 5000000,
      variableAvg6Months: 400000,
      variableAvg12Months: 600000,
      nonRemunerativeSums: 0,
      informalMonthlyCash: 0,
      includePreReformSacProrate: false,
      cctArt245Cap: 3000000,
      applyVizzotiFloor: true,
      preavisoGiven: false,
      vacationDaysAlreadyTaken: 0,
    });

    expect(res.selectedVariableAvg).toBe(600000);
    expect(res.computedBaseSalary).toBe(5600000);
    // 67% of 5,600,000 = 3,752,000 > cap 3,000,000
    expect(res.cappedBaseSalary).toBe(3752000);
    // 3 years + 10 months (>3 months fraction) = 4 periods
    expect(res.art245PeriodsCounted).toBe(4);
    expect(res.indemnizacionArt245).toBe(3752000 * 4);
  });

  it('mide pérdida real contra serie IPC INDEC y parsea texto argentino de recibos', () => {
    const ipc = compareSalaryAgainstIpc(
      rawIpcFallback.points,
      '2026-01',
      '2026-10',
      1000000,
      1150000,
    );
    expect(ipc.cumulativeInflationPct).toBeGreaterThan(20);
    expect(ipc.realVariationPct).toBeLessThan(0);
    expect(ipc.salaryNeededToMatchIpc).toBeGreaterThan(1200000);

    const parsed = extractPayslipFieldsFromText(`
      SUELDO BASICO 1.251.069,00
      ANTIGUEDAD 37.532,07
      PRESENTISMO 107.383,42
      NO REMUNERATIVO ACUERDO 145.000,00
      TOTAL DESCUENTOS 272.277,00
      NETO A COBRAR 1.268.707,49
    `);

    expect(parsed.basic).toBe(1251069);
    expect(parsed.attendance).toBe(107383.42);
    expect(parsed.nonRemunerative).toBe(145000);
    expect(parsed.net).toBe(1268707.49);
  });

  it('verifica Sanidad FATSA CCT 122/75 y UOM CCT 260/75 por hora con antigüedad y bono', () => {
    const sanidad = catalog.conventions.find((c) => c.id === 'sanidad-122-75')!;
    const enfermero = sanidad.categories.find((c) => c.id === 'enfermero-piso')!;
    const resSanidad = verifyPayslip({
      cct: sanidad,
      category: enfermero,
      zone: sanidad.zones[0],
      seniorityYears: 5,
      hoursWorked: 200,
      hasAttendanceBonus: false,
      overtime50Hours: 0,
      overtime100Hours: 0,
      isUnionAffiliated: true,
      observed: {
        basic: 1349492.4,
        seniority: 134949.24,
        attendance: 0,
        nonRemunerative: 70000,
        overtime: 0,
        deductions: 289466.12,
        net: 1264975.52,
        informalCash: 0,
      },
    });
    expect(resSanidad.expectedBasic).toBe(1349492.4);
    expect(resSanidad.expectedSeniority).toBe(134949.24);
    expect(resSanidad.expectedNonRemunerative).toBe(70000);
    expect(Math.abs(resSanidad.netDifference)).toBeLessThan(100);

    const uom = catalog.conventions.find((c) => c.id === 'uom-260-75')!;
    const oficialUom = uom.categories.find((c) => c.id === 'oficial')!;
    const resUom = verifyPayslip({
      cct: uom,
      category: oficialUom,
      zone: uom.zones[0],
      seniorityYears: 4,
      hoursWorked: 176,
      hasAttendanceBonus: true,
      overtime50Hours: 0,
      overtime100Hours: 0,
      isUnionAffiliated: true,
      observed: {
        basic: 1134334.08,
        seniority: 45373.36,
        attendance: 98305.05,
        nonRemunerative: 50000,
        overtime: 0,
        deductions: 249212.44,
        net: 1078800.05,
        informalCash: 0,
      },
    });
    // 6445.08 * 176 = 1134334.08
    expect(resUom.expectedBasic).toBe(1134334.08);
    expect(resUom.expectedSeniority).toBe(45373.36);
    expect(resUom.expectedNonRemunerative).toBe(50000);
    expect(Math.abs(resUom.netDifference)).toBeLessThan(100);
  });
});
