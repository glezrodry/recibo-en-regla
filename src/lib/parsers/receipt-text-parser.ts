export interface ParsedReceiptFields {
  basic?: number;
  seniority?: number;
  attendance?: number;
  nonRemunerative?: number;
  overtime?: number;
  deductions?: number;
  net?: number;
  detectedKeywords: string[];
}

function parseArgentineNumber(raw: string): number | undefined {
  // Handles formats like 1.251.069,50 or 1,251,069.50 or 1251069
  const cleaned = raw.replace(/[^\d.,]/g, '').trim();
  if (!cleaned) return undefined;

  const lastComma = cleaned.lastIndexOf(',');
  const lastDot = cleaned.lastIndexOf('.');

  let normalized = cleaned;
  if (lastComma > lastDot) {
    // Argentine standard: dots are thousands, comma is decimal
    normalized = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (lastDot > lastComma && lastComma !== -1) {
    // US style: commas are thousands, dot is decimal
    normalized = cleaned.replace(/,/g, '');
  } else if (lastDot !== -1) {
    // Check if single dot is thousands separator (e.g. 1.250.000 or 250.000)
    const parts = cleaned.split('.');
    if (parts.length > 2 || (parts[1] && parts[1].length === 3)) {
      normalized = cleaned.replace(/\./g, '');
    }
  } else if (lastComma !== -1) {
    const parts = cleaned.split(',');
    if (parts.length > 2 || (parts[1] && parts[1].length === 3)) {
      normalized = cleaned.replace(/,/g, '');
    } else {
      normalized = cleaned.replace(',', '.');
    }
  }

  const num = Number(normalized);
  return Number.isFinite(num) && num > 0 ? Math.round(num * 100) / 100 : undefined;
}

function findAmountNearLine(lines: string[], patterns: RegExp[]): number | undefined {
  for (const line of lines) {
    if (patterns.some((p) => p.test(line))) {
      // Extract numbers >= 1000 (or >= 100) on that line, picking the last monetary value
      const matches = line.match(/\d{1,3}(?:[.,]\d{3})*(?:[.,]\d{2})?|\d+(?:[.,]\d{2})?/g);
      if (matches && matches.length > 0) {
        for (let i = matches.length - 1; i >= 0; i--) {
          const parsed = parseArgentineNumber(matches[i]);
          if (parsed !== undefined && parsed >= 100) {
            return parsed;
          }
        }
      }
    }
  }
  return undefined;
}

export function extractPayslipFieldsFromText(rawText: string): ParsedReceiptFields {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const detectedKeywords: string[] = [];

  const basic = findAmountNearLine(lines, [/sueldo\s*b[aá]sico/i, /\bb[aá]sico\b/i, /jornal/i]);
  if (basic) detectedKeywords.push('Sueldo Básico');

  const seniority = findAmountNearLine(lines, [/antig[uü]edad/i]);
  if (seniority) detectedKeywords.push('Antigüedad');

  const attendance = findAmountNearLine(lines, [/presentismo/i, /asistencia\s*perfecta/i, /puntualidad/i]);
  if (attendance) detectedKeywords.push('Presentismo');

  const nonRemunerative = findAmountNearLine(lines, [/no\s*remunerativ/i, /acuerdo\s*paritario/i, /suma\s*fija/i, /bono/i]);
  if (nonRemunerative) detectedKeywords.push('No Remunerativo');

  const overtime = findAmountNearLine(lines, [/hora[s]?\s*extra/i, /\bhs\.?\s*ext/i]);
  if (overtime) detectedKeywords.push('Horas Extras');

  const deductions = findAmountNearLine(lines, [/total\s*descuentos/i, /total\s*retenciones/i, /deducciones/i]);
  if (deductions) detectedKeywords.push('Descuentos');

  const net = findAmountNearLine(lines, [/neto\s*a\s*cobrar/i, /total\s*neto/i, /importe\s*neto/i, /a\s*percibir/i]);
  if (net) detectedKeywords.push('Neto a Cobrar');

  return {
    basic,
    seniority,
    attendance,
    nonRemunerative,
    overtime,
    deductions,
    net,
    detectedKeywords,
  };
}
