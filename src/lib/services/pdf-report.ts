import type { PayslipVerificationResult } from '../calc/payslip-verifier';
import type { SeveranceResult } from '../calc/severance-calculator';
import { formatArs, formatSignedArs } from '../calc/decimal-helpers';

export async function exportPayslipReportPdf(params: {
  cctLabel: string;
  categoryLabel: string;
  zoneLabel: string;
  periodLabel: string;
  seniorityYears: number;
  result: PayslipVerificationResult;
}): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const { cctLabel, categoryLabel, zoneLabel, periodLabel, seniorityYears, result } = params;

  let y = 18;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('ReciboEnRegla — Informe de Verificación Salarial', 16, y);

  y += 8;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(`Generado localmente el ${new Date().toLocaleDateString('es-AR')} · Privacidad 100% en dispositivo`, 16, y);

  y += 9;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.text('Encuadre Convencional', 16, y);
  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.text(`Convenio: ${cctLabel} (${periodLabel})`, 16, y);
  y += 5;
  doc.text(`Categoría: ${categoryLabel} · Zona: ${zoneLabel} · Antigüedad: ${seniorityYears} años`, 16, y);

  y += 10;
  doc.setFont('helvetica', 'bold');
  doc.text('Resumen Comparativo', 16, y);
  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.text(`Neto esperado por escala CCT: ${formatArs(result.expectedNet)}`, 16, y);
  y += 5;
  doc.text(`Neto declarado en recibo: ${formatArs(result.observedNet)}`, 16, y);
  y += 5;
  doc.text(`Diferencia neta detectada: ${formatSignedArs(result.netDifference)}`, 16, y);
  y += 5;
  doc.text(`Base MRMNVH remunerativa estimada (Art. 245 LCT): ${formatArs(result.mrmnvhForArt245)}`, 16, y);

  y += 10;
  doc.setFont('helvetica', 'bold');
  doc.text('Detalle por Concepto', 16, y);
  y += 6;
  doc.setFont('helvetica', 'normal');

  for (const line of result.lines) {
    if (y > 265) {
      doc.addPage();
      y = 20;
    }
    doc.text(
      `• ${line.label}: Esperado ${formatArs(line.expected)} | Recibo ${formatArs(line.observed)} | Dif. ${formatSignedArs(line.difference)}`,
      16,
      y,
    );
    y += 5.5;
  }

  if (result.alerts.length > 0) {
    y += 6;
    doc.setFont('helvetica', 'bold');
    doc.text('Observaciones Detectadas', 16, y);
    y += 6;
    doc.setFont('helvetica', 'normal');
    for (const alert of result.alerts) {
      const wrapped = doc.splitTextToSize(`- ${alert}`, 176);
      doc.text(wrapped, 16, y);
      y += wrapped.length * 5 + 2;
    }
  }

  y += 8;
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  const disclaimer = doc.splitTextToSize(
    'Aviso: Este informe orientativo fue calculado en tu navegador con escalas paritarias abiertas. No constituye dictamen jurídico definitivo ni reemplaza la revisión por un abogado laboralista o contador.',
    176,
  );
  doc.text(disclaimer, 16, Math.min(y, 280));

  doc.save(`ReciboEnRegla-Verificacion-${cctLabel.replace(/\s+/g, '-')}.pdf`);
}

export async function exportSeveranceReportPdf(params: {
  startDate: string;
  endDate: string;
  dismissalLabel: string;
  baseGross: number;
  result: SeveranceResult;
}): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const { startDate, endDate, dismissalLabel, baseGross, result } = params;

  let y = 18;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('ReciboEnRegla — Simulación de Liquidación Final', 16, y);

  y += 8;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `LCT 20.744 + Ley 27.742 + Ley 27.802 · Generado el ${new Date().toLocaleDateString('es-AR')}`,
    16,
    y,
  );

  y += 10;
  doc.setTextColor(15, 23, 42);
  doc.text(`Ingreso: ${startDate} · Egreso: ${endDate} · Antigüedad: ${result.years} años, ${result.months} meses, ${result.days} días`, 16, y);
  y += 5.5;
  doc.text(`Causal: ${dismissalLabel} · MRMNVH declarada: ${formatArs(baseGross)}`, 16, y);

  y += 10;
  doc.setFont('helvetica', 'bold');
  doc.text('Rubros de Liquidación Formal', 16, y);
  y += 6;
  doc.setFont('helvetica', 'normal');

  const items: Array<[string, number]> = [
    [`Indemnización por Antigüedad (Art. 245 · ${result.art245PeriodsCounted} períodos)`, result.indemnizacionArt245],
    ['Indemnización Sustitutiva de Preaviso', result.preaviso],
    ['SAC sobre Preaviso', result.sacSobrePreaviso],
    ['Integración Mes de Despido', result.integracionMes],
    ['SAC sobre Integración', result.sacSobreIntegracion],
    ['SAC Proporcional', result.sacProporcional],
    ['Vacaciones No Gozadas', result.vacacionesNoGozadas],
    ['SAC sobre Vacaciones No Gozadas', result.sacSobreVacaciones],
  ];

  if (result.fondoCeseEstimado > 0) {
    items.push(['Fondo de Cese Laboral Estimado', result.fondoCeseEstimado]);
  }

  for (const [label, amount] of items) {
    doc.text(`• ${label}: ${formatArs(amount)}`, 16, y);
    y += 5.5;
  }

  y += 4;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(`TOTAL ESTIMADO FORMAL: ${formatArs(result.totalLiquidacionFormal)}`, 16, y);

  if (result.informalPotentialDiff > 0) {
    y += 7;
    doc.setFontSize(10);
    doc.text(`Impacto estimado de pagos no registrados ("en negro"): +${formatArs(result.informalPotentialDiff)}`, 16, y);
  }

  y += 10;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  for (const note of result.legalNotes) {
    const wrapped = doc.splitTextToSize(`- ${note}`, 176);
    doc.text(wrapped, 16, y);
    y += wrapped.length * 5 + 2;
  }

  doc.save(`ReciboEnRegla-Liquidacion-${endDate}.pdf`);
}
