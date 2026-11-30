<script lang="ts">
  import {
    AlertTriangle,
    ArrowRight,
    BookmarkCheck,
    CheckCircle2,
    FileDown,
    Info,
  } from '@lucide/svelte';
  import { formatArs, formatSignedArs } from '../calc/decimal-helpers';
  import { estimateGrossFromNet, verifyPayslip } from '../calc/payslip-verifier';
  import type { ParsedReceiptFields } from '../parsers/receipt-text-parser';
  import { exportPayslipReportPdf } from '../services/pdf-report';
  import { saveHistoryRecord } from '../services/storage';
  import { appState } from '../state/app-state.svelte';
  import ReceiptImportBar from './ReceiptImportBar.svelte';

  let selectedCctId = $state<string>(appState.conventions[0]?.id ?? 'comercio-130-75');
  let selectedCct = $derived(
    appState.conventions.find((c) => c.id === selectedCctId) ?? appState.conventions[0],
  );

  let selectedCategoryId = $state<string>('vendedor-a');
  let selectedZoneId = $state<string>('general');

  let lastCctId = $state<string>(selectedCctId);

  // Keep category, zone, and default hours valid when switching CCT
  $effect(() => {
    if (!selectedCct.categories.some((cat) => cat.id === selectedCategoryId)) {
      selectedCategoryId = selectedCct.categories[0].id;
    }
    if (!selectedCct.zones.some((z) => z.id === selectedZoneId)) {
      selectedZoneId = selectedCct.zones[0].id;
    }
    if (selectedCct.id !== lastCctId) {
      lastCctId = selectedCct.id;
      hoursWorked = selectedCct.defaultHoursPerMonth;
    }
  });

  let selectedCategory = $derived(
    selectedCct.categories.find((c) => c.id === selectedCategoryId) ?? selectedCct.categories[0],
  );
  let selectedZone = $derived(
    selectedCct.zones.find((z) => z.id === selectedZoneId) ?? selectedCct.zones[0],
  );

  let seniorityYears = $state<number>(2);
  let hoursWorked = $state<number>(176);
  let hasAttendanceBonus = $state<boolean>(true);
  let overtime50Hours = $state<number>(0);
  let overtime100Hours = $state<number>(0);
  let isUnionAffiliated = $state<boolean>(true);

  let entryMode = $state<'detailed' | 'net_only'>('detailed');
  let obsBasic = $state<number>(1251069);
  let obsSeniority = $state<number>(27421);
  let obsAttendance = $state<number>(106540);
  let obsNonRemunerative = $state<number>(145000);
  let obsOvertime = $state<number>(0);
  let obsDeductions = $state<number>(270350);
  let obsNet = $state<number>(1259680);
  let obsInformalCash = $state<number>(0);

  let quickNetOnly = $state<number>(1250000);

  let importNotice = $state<string | null>(null);
  let savedFeedback = $state<string | null>(null);
  let exportingPdf = $state<boolean>(false);

  let observedInput = $derived.by(() => {
    if (entryMode === 'net_only') {
      const grossEst = estimateGrossFromNet(quickNetOnly, selectedCct.unionDeductionPercent);
      const dedEst = Math.max(0, grossEst - quickNetOnly);
      return {
        basic: grossEst,
        seniority: 0,
        attendance: 0,
        nonRemunerative: 0,
        overtime: 0,
        deductions: dedEst,
        net: quickNetOnly,
        informalCash: obsInformalCash,
      };
    }
    return {
      basic: obsBasic,
      seniority: obsSeniority,
      attendance: obsAttendance,
      nonRemunerative: obsNonRemunerative,
      overtime: obsOvertime,
      deductions: obsDeductions,
      net: obsNet,
      informalCash: obsInformalCash,
    };
  });

  let verification = $derived(
    verifyPayslip({
      cct: selectedCct,
      category: selectedCategory,
      zone: selectedZone,
      seniorityYears,
      hoursWorked,
      hasAttendanceBonus,
      overtime50Hours,
      overtime100Hours,
      isUnionAffiliated,
      observed: observedInput,
    }),
  );

  let netStatusKind = $derived.by<'ok' | 'underpaid' | 'overpaid'>(() => {
    if (Math.abs(verification.netDifference) <= 1500) return 'ok';
    return verification.netDifference < 0 ? 'underpaid' : 'overpaid';
  });

  function applyParsedFields(fields: ParsedReceiptFields, sourceLabel: string) {
    entryMode = 'detailed';
    if (fields.basic !== undefined) obsBasic = fields.basic;
    if (fields.seniority !== undefined) obsSeniority = fields.seniority;
    if (fields.attendance !== undefined) obsAttendance = fields.attendance;
    if (fields.nonRemunerative !== undefined) obsNonRemunerative = fields.nonRemunerative;
    if (fields.overtime !== undefined) obsOvertime = fields.overtime;
    if (fields.deductions !== undefined) obsDeductions = fields.deductions;
    if (fields.net !== undefined) obsNet = fields.net;
    importNotice = `Datos extraídos desde ${sourceLabel}: ${fields.detectedKeywords.join(', ')}. Revisá los valores antes de exportar.`;
  }

  function loadWitnessSample() {
    // Realistic underpaid Comercio Vendedor A sample (missing non-remunerative tranche + lower basic)
    selectedCctId = 'comercio-130-75';
    selectedCategoryId = 'vendedor-a';
    selectedZoneId = 'general';
    seniorityYears = 3;
    hasAttendanceBonus = true;
    overtime50Hours = 0;
    overtime100Hours = 0;
    entryMode = 'detailed';
    obsBasic = 1140000;
    obsSeniority = 34200;
    obsAttendance = 97850;
    obsNonRemunerative = 95000;
    obsOvertime = 0;
    obsDeductions = 248050;
    obsNet = 1119000;
    obsInformalCash = 0;
    importNotice =
      'Recibo testigo cargado (Comercio Vendedor A con escala desactualizada). Mirá las diferencias detectadas.';
  }

  function handleSendToSeverance() {
    appState.sendToSeverance({
      baseGross: verification.mrmnvhForArt245,
      nonRemunerative: verification.expectedNonRemunerative,
      informalCash: obsInformalCash,
      art245Cap: selectedCct.art245CapAmount,
      regime: selectedCct.severanceRegime,
    });
  }

  async function handleSaveHistory() {
    await saveHistoryRecord({
      createdAt: new Date().toISOString(),
      kind: 'recibo',
      title: `${selectedCct.code} · ${selectedCategory.label}`,
      subtitle: `${selectedCct.periodLabel} · ${seniorityYears} años antigüedad`,
      primaryAmount: verification.expectedNet,
      secondaryAmount: verification.observedNet,
      statusLabel:
        netStatusKind === 'ok'
          ? 'En regla'
          : netStatusKind === 'underpaid'
            ? `Faltante ${formatArs(Math.abs(verification.netDifference))}`
            : `Diferencia +${formatArs(verification.netDifference)}`,
      detailsSummary: `Esperado ${formatArs(verification.expectedNet)} vs Recibo ${formatArs(verification.observedNet)}`,
    });
    appState.bumpHistory();
    savedFeedback = 'Guardado en tu historial local';
    setTimeout(() => {
      savedFeedback = null;
    }, 3000);
  }

  async function handleExportPdf() {
    exportingPdf = true;
    try {
      await exportPayslipReportPdf({
        cctLabel: `${selectedCct.code} (${selectedCct.name})`,
        categoryLabel: selectedCategory.label,
        zoneLabel: selectedZone.label,
        periodLabel: selectedCct.periodLabel,
        seniorityYears,
        result: verification,
      });
    } finally {
      exportingPdf = false;
    }
  }
</script>

<section class="space-y-5">
  <!-- Clean editorial header without pill clutter -->
  <div class="space-y-1.5">
    <p class="text-xs font-medium text-slate-500">
      {selectedCct.periodLabel} <span aria-hidden="true">·</span> {appState.conventions.length} convenios activos <span aria-hidden="true">·</span> Datos 100% locales
    </p>
    <h1 class="font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
      Verificá tu recibo de sueldo contra paritarias
    </h1>
    <p class="max-w-2xl text-sm leading-relaxed text-slate-600">
      Detectá al instante si te liquidaron por debajo del convenio vigente, con sumas no remunerativas incompletas o descuentos mal calculados.
    </p>
  </div>

  <ReceiptImportBar onApplyParsed={applyParsedFields} onLoadSample={loadWitnessSample} />

  {#if importNotice}
    <div class="flex items-start gap-2.5 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-950">
      <Info class="mt-0.5 h-4 w-4 shrink-0 text-blue-700" aria-hidden="true" />
      <span>{importNotice}</span>
    </div>
  {/if}

  <div class="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
    <!-- Left Column: Inputs -->
    <div class="space-y-5 lg:col-span-7">
      <!-- Block 1: Convention & Role -->
      <div class="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 card-contain">
        <h2 class="font-display text-base font-bold text-slate-900">
          01. Convenio Colectivo y Categoría
        </h2>
        <p class="mt-1 text-xs text-slate-500">
          Referencia oficial: {selectedCct.resolutionRef}
        </p>

        <div class="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label for="cct-select" class="block text-xs font-semibold text-slate-700">
              Convenio Colectivo (CCT)
            </label>
            <select
              id="cct-select"
              bind:value={selectedCctId}
              class="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
            >
              {#each appState.conventions as cct (cct.id)}
                <option value={cct.id}>{cct.code} — {cct.name}</option>
              {/each}
            </select>
          </div>

          <div>
            <label for="cat-select" class="block text-xs font-semibold text-slate-700">
              Categoría / Nivel
            </label>
            <select
              id="cat-select"
              bind:value={selectedCategoryId}
              class="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
            >
              {#each selectedCct.categories as cat (cat.id)}
                <option value={cat.id}>{cat.label}</option>
              {/each}
            </select>
          </div>

          <div>
            <label for="zone-select" class="block text-xs font-semibold text-slate-700">
              Zona Geográfica
            </label>
            <select
              id="zone-select"
              bind:value={selectedZoneId}
              class="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
            >
              {#each selectedCct.zones as zone (zone.id)}
                <option value={zone.id}>{zone.label}</option>
              {/each}
            </select>
          </div>

          {#if selectedCct.payMode === 'hourly'}
            <div>
              <label for="hours-input" class="block text-xs font-semibold text-slate-700">
                Horas trabajadas en el mes
              </label>
              <input
                id="hours-input"
                type="number"
                min="1"
                max="320"
                bind:value={hoursWorked}
                class="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular text-slate-900 focus:border-blue-700 focus:outline-none"
              />
            </div>
          {/if}

          {#if selectedCct.seniorityPercentPerYear > 0 || selectedCct.payMode === 'monthly'}
            <div>
              <label for="seniority-input" class="block text-xs font-semibold text-slate-700">
                Antigüedad (años cumplidos)
              </label>
              <input
                id="seniority-input"
                type="number"
                min="0"
                max="50"
                bind:value={seniorityYears}
                class="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular text-slate-900 focus:border-blue-700 focus:outline-none"
              />
            </div>
          {/if}

          <div>
            <label for="ot50-input" class="block text-xs font-semibold text-slate-700">
              Horas Extras al 50%
            </label>
            <input
              id="ot50-input"
              type="number"
              min="0"
              max="120"
              bind:value={overtime50Hours}
              class="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular text-slate-900 focus:border-blue-700 focus:outline-none"
            />
          </div>

          <div>
            <label for="ot100-input" class="block text-xs font-semibold text-slate-700">
              Horas Extras al 100% (feriados/finde)
            </label>
            <input
              id="ot100-input"
              type="number"
              min="0"
              max="120"
              bind:value={overtime100Hours}
              class="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular text-slate-900 focus:border-blue-700 focus:outline-none"
            />
          </div>
        </div>

        {#if selectedCct.attendancePercent > 0 || selectedCct.unionDeductionPercent > 0}
          <div class="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:gap-6">
            {#if selectedCct.attendancePercent > 0}
              <label class="inline-flex min-h-[44px] items-center gap-2.5 text-sm text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  bind:checked={hasAttendanceBonus}
                  class="h-4 w-4 rounded border-slate-300 text-blue-700 accent-blue-700"
                />
                <span>Corresponde {selectedCct.attendanceLabel}</span>
              </label>
            {/if}

            {#if selectedCct.unionDeductionPercent > 0}
              <label class="inline-flex min-h-[44px] items-center gap-2.5 text-sm text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  bind:checked={isUnionAffiliated}
                  class="h-4 w-4 rounded border-slate-300 text-blue-700 accent-blue-700"
                />
                <span>{selectedCct.unionDeductionLabel}</span>
              </label>
            {/if}
          </div>
        {/if}
      </div>

      <!-- Block 2: Observed Receipt Values -->
      <div class="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 card-contain">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 class="font-display text-base font-bold text-slate-900">
              02. Lo que figura en tu recibo
            </h2>
            <p class="mt-0.5 text-xs text-slate-500">
              Elegí carga detallada o ingresá solo lo que te depositaron en mano.
            </p>
          </div>

          <!-- Interactive segmented control -->
          <div class="inline-flex rounded-xl bg-slate-100 p-1" role="group" aria-label="Modo de carga">
            <button
              type="button"
              onclick={() => (entryMode = 'detailed')}
              class="min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer {entryMode === 'detailed'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'}"
            >
              Recibo detallado
            </button>
            <button
              type="button"
              onclick={() => (entryMode = 'net_only')}
              class="min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer {entryMode === 'net_only'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'}"
            >
              Solo sé mi neto
            </button>
          </div>
        </div>

        {#if entryMode === 'net_only'}
          <div class="mt-4 space-y-4">
            <div>
              <label for="net-only-input" class="block text-xs font-semibold text-slate-700">
                Sueldo neto cobrado en mano / banco (ARS)
              </label>
              <input
                id="net-only-input"
                type="number"
                min="0"
                step="1000"
                bind:value={quickNetOnly}
                class="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-base font-mono-tabular text-slate-900 focus:border-blue-700 focus:outline-none"
              />
              <p class="mt-1.5 text-xs text-slate-500">
                Estimamos tu sueldo bruto automáticamente ({formatArs(observedInput.basic)}) para evitar el error común de comparar neto contra bruto.
              </p>
            </div>

            <div>
              <label for="informal-net-only" class="block text-xs font-semibold text-slate-700">
                Pagos fuera de recibo / "en negro" mensuales (opcional, ARS)
              </label>
              <input
                id="informal-net-only"
                type="number"
                min="0"
                step="1000"
                bind:value={obsInformalCash}
                class="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular text-slate-900 focus:border-blue-700 focus:outline-none"
              />
            </div>
          </div>
        {:else}
          <div class="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label for="obs-basic" class="block text-xs font-semibold text-slate-700">
                Sueldo Básico en recibo (ARS)
              </label>
              <input
                id="obs-basic"
                type="number"
                min="0"
                bind:value={obsBasic}
                class="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular text-slate-900 focus:border-blue-700 focus:outline-none"
              />
            </div>

            <div>
              <label for="obs-seniority" class="block text-xs font-semibold text-slate-700">
                Antigüedad en recibo (ARS)
              </label>
              <input
                id="obs-seniority"
                type="number"
                min="0"
                bind:value={obsSeniority}
                class="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular text-slate-900 focus:border-blue-700 focus:outline-none"
              />
            </div>

            <div>
              <label for="obs-attendance" class="block text-xs font-semibold text-slate-700">
                Presentismo / Asistencia (ARS)
              </label>
              <input
                id="obs-attendance"
                type="number"
                min="0"
                bind:value={obsAttendance}
                class="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular text-slate-900 focus:border-blue-700 focus:outline-none"
              />
            </div>

            <div>
              <label for="obs-nonrem" class="block text-xs font-semibold text-slate-700">
                Sumas No Remunerativas / Bono (ARS)
              </label>
              <input
                id="obs-nonrem"
                type="number"
                min="0"
                bind:value={obsNonRemunerative}
                class="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular text-slate-900 focus:border-blue-700 focus:outline-none"
              />
            </div>

            <div>
              <label for="obs-ot" class="block text-xs font-semibold text-slate-700">
                Horas Extras en recibo (ARS)
              </label>
              <input
                id="obs-ot"
                type="number"
                min="0"
                bind:value={obsOvertime}
                class="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular text-slate-900 focus:border-blue-700 focus:outline-none"
              />
            </div>

            <div>
              <label for="obs-deductions" class="block text-xs font-semibold text-slate-700">
                Total Descuentos / Retenciones (ARS)
              </label>
              <input
                id="obs-deductions"
                type="number"
                min="0"
                bind:value={obsDeductions}
                class="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular text-slate-900 focus:border-blue-700 focus:outline-none"
              />
            </div>

            <div>
              <label for="obs-net" class="block text-xs font-semibold text-slate-700">
                Neto a Cobrar en recibo (ARS)
              </label>
              <input
                id="obs-net"
                type="number"
                min="0"
                bind:value={obsNet}
                class="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular font-semibold text-slate-900 focus:border-blue-700 focus:outline-none"
              />
            </div>

            <div>
              <label for="obs-informal" class="block text-xs font-semibold text-slate-700">
                Pago fuera de recibo ("en negro", ARS)
              </label>
              <input
                id="obs-informal"
                type="number"
                min="0"
                bind:value={obsInformalCash}
                class="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular text-slate-900 focus:border-blue-700 focus:outline-none"
              />
            </div>
          </div>
        {/if}
      </div>
    </div>

    <!-- Right Column: Sticky Comparison Result -->
    <div class="space-y-5 lg:sticky lg:top-20 lg:col-span-5">
      <div class="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div class="flex items-center justify-between gap-3">
          <span class="text-xs font-semibold text-slate-500">
            Resultado {selectedCct.code}
          </span>

          {#if netStatusKind === 'ok'}
            <span class="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <CheckCircle2 class="h-4 w-4" aria-hidden="true" />
              <span>Liquidación en regla</span>
            </span>
          {:else if netStatusKind === 'underpaid'}
            <span class="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700">
              <AlertTriangle class="h-4 w-4" aria-hidden="true" />
              <span>Diferencia en contra</span>
            </span>
          {:else}
            <span class="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700">
              <CheckCircle2 class="h-4 w-4" aria-hidden="true" />
              <span>Por encima de escala</span>
            </span>
          {/if}
        </div>

        <div class="mt-4 grid grid-cols-2 gap-4 border-b border-slate-100 pb-4">
          <div>
            <p class="text-xs text-slate-500">Neto por convenio</p>
            <p class="mt-1 font-mono-tabular text-2xl font-bold text-slate-900">
              {formatArs(verification.expectedNet)}
            </p>
          </div>
          <div>
            <p class="text-xs text-slate-500">Tu diferencia neta</p>
            <p
              class="mt-1 font-mono-tabular text-2xl font-bold {netStatusKind === 'underpaid'
                ? 'text-red-700'
                : netStatusKind === 'overpaid'
                  ? 'text-emerald-700'
                  : 'text-slate-900'}"
            >
              {formatSignedArs(verification.netDifference)}
            </p>
          </div>
        </div>

        <div class="mt-4 flex items-center justify-between text-xs text-slate-600">
          <span>Bruto remunerativo (base Art. 245):</span>
          <strong class="font-mono-tabular text-slate-900">
            {formatArs(verification.mrmnvhForArt245)}
          </strong>
        </div>

        <!-- Item-by-item table -->
        <div class="mt-4 divide-y divide-slate-100 border-t border-slate-100">
          {#each verification.lines as line (line.key)}
            <div class="flex items-center justify-between gap-3 py-2.5 text-xs">
              <div class="min-w-0">
                <p class="font-medium text-slate-800">{line.label}</p>
                <p class="mt-0.5 text-slate-500 font-mono-tabular">
                  Escala {formatArs(line.expected)} · Recibo {formatArs(line.observed)}
                </p>
              </div>
              <span
                class="shrink-0 font-mono-tabular font-semibold {line.status === 'underpaid'
                  ? 'text-red-700'
                  : line.status === 'overpaid'
                    ? 'text-emerald-700'
                    : 'text-slate-700'}"
              >
                {formatSignedArs(line.difference)}
              </span>
            </div>
          {/each}
        </div>

        {#if verification.alerts.length > 0}
          <div class="mt-4 space-y-2 border-t border-slate-100 pt-4">
            {#each verification.alerts as alert (alert)}
              <div class="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-950">
                <AlertTriangle class="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
                <span>{alert}</span>
              </div>
            {/each}
          </div>
        {/if}

        <!-- Primary & secondary actions -->
        <div class="mt-5 space-y-2.5">
          <button
            type="button"
            onclick={handleSendToSeverance}
            class="flex w-full min-h-[46px] items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 cursor-pointer"
          >
            <span>Simular liquidación con este sueldo</span>
            <ArrowRight class="h-4 w-4" aria-hidden="true" />
          </button>

          <div class="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onclick={() => void handleSaveHistory()}
              class="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 cursor-pointer"
            >
              <BookmarkCheck class="h-4 w-4 text-blue-700" aria-hidden="true" />
              <span>Guardar</span>
            </button>

            <button
              type="button"
              disabled={exportingPdf}
              onclick={() => void handleExportPdf()}
              class="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
            >
              <FileDown class="h-4 w-4 text-blue-700" aria-hidden="true" />
              <span>{exportingPdf ? 'Generando...' : 'Informe PDF'}</span>
            </button>
          </div>

          {#if savedFeedback}
            <p class="text-center text-xs font-medium text-emerald-700" role="status">
              {savedFeedback}
            </p>
          {/if}
        </div>
      </div>
    </div>
  </div>
</section>
