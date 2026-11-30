<script lang="ts">
  import { AlertTriangle, BookmarkCheck, FileDown, Info, Scale } from '@lucide/svelte';
  import { formatArs } from '../calc/decimal-helpers';
  import { estimateGrossFromNet } from '../calc/payslip-verifier';
  import {
    calculateSeverance,
    type CompanySize,
    type DismissalType,
    type SeveranceRegime,
  } from '../calc/severance-calculator';
  import { exportSeveranceReportPdf } from '../services/pdf-report';
  import { saveHistoryRecord } from '../services/storage';
  import { appState } from '../state/app-state.svelte';

  let startDate = $state<string>('2023-03-01');
  let endDate = $state<string>('2026-11-28');
  let dismissalType = $state<DismissalType>('sin_causa');
  let companySize = $state<CompanySize>('general_mas_100');
  let cctAdoptsExtendedProbation = $state<boolean>(false);
  let severanceRegime = $state<SeveranceRegime>(appState.transferredRegime);

  let bestRemunerativeGross = $state<number>(appState.transferredBaseGross);
  let variableAvg6Months = $state<number>(0);
  let variableAvg12Months = $state<number>(0);
  let nonRemunerativeSums = $state<number>(appState.transferredNonRemunerative);
  let informalMonthlyCash = $state<number>(appState.transferredInformalCash);
  let cctArt245Cap = $state<number>(appState.transferredCctCap);
  let applyVizzotiFloor = $state<boolean>(true);
  let includePreReformSacProrate = $state<boolean>(false);
  let preavisoGiven = $state<boolean>(false);
  let vacationDaysAlreadyTaken = $state<number>(0);

  let netHelperInput = $state<number>(0);
  let showNetHelper = $state<boolean>(false);
  let savedFeedback = $state<string | null>(null);
  let exportingPdf = $state<boolean>(false);

  // Sync if user transfers values from Payslip Verifier
  $effect(() => {
    bestRemunerativeGross = appState.transferredBaseGross;
    nonRemunerativeSums = appState.transferredNonRemunerative;
    informalMonthlyCash = appState.transferredInformalCash;
    cctArt245Cap = appState.transferredCctCap;
    severanceRegime = appState.transferredRegime;
  });

  let result = $derived(
    calculateSeverance({
      startDate,
      endDate,
      dismissalType,
      companySize,
      cctAdoptsExtendedProbation,
      severanceRegime,
      bestRemunerativeGross,
      variableAvg6Months,
      variableAvg12Months,
      nonRemunerativeSums,
      informalMonthlyCash,
      includePreReformSacProrate,
      cctArt245Cap,
      applyVizzotiFloor,
      preavisoGiven,
      vacationDaysAlreadyTaken,
    }),
  );

  const dismissalLabels: Record<DismissalType, string> = {
    sin_causa: 'Despido sin causa',
    con_causa: 'Despido con causa',
    renuncia: 'Renuncia voluntaria',
  };

  function applyEstimatedGross() {
    if (netHelperInput > 0) {
      bestRemunerativeGross = estimateGrossFromNet(netHelperInput, 2.5);
      showNetHelper = false;
    }
  }

  async function handleSaveHistory() {
    await saveHistoryRecord({
      createdAt: new Date().toISOString(),
      kind: 'liquidacion',
      title: `${dismissalLabels[dismissalType]} · ${result.years}a ${result.months}m`,
      subtitle: `${startDate} al ${endDate} · Base ${formatArs(result.computedBaseSalary)}`,
      primaryAmount: result.totalLiquidacionFormal,
      secondaryAmount: result.indemnizacionArt245 || result.fondoCeseEstimado,
      statusLabel: result.inProbationPeriod ? 'En período de prueba' : 'Liquidación calculada',
      detailsSummary: `Total formal estimado ${formatArs(result.totalLiquidacionFormal)}`,
    });
    appState.bumpHistory();
    savedFeedback = 'Simulación guardada en tu historial local';
    setTimeout(() => {
      savedFeedback = null;
    }, 3000);
  }

  async function handleExportPdf() {
    exportingPdf = true;
    try {
      await exportSeveranceReportPdf({
        startDate,
        endDate,
        dismissalLabel: dismissalLabels[dismissalType],
        baseGross: result.computedBaseSalary,
        result,
      });
    } finally {
      exportingPdf = false;
    }
  }
</script>

<section class="space-y-5">
  <div class="space-y-1.5">
    <p class="text-xs font-medium text-slate-500">
      LCT N° 20.744 <span aria-hidden="true">·</span> Ley Bases 27.742 <span aria-hidden="true">·</span> Ley 27.802 (Noviembre 2026)
    </p>
    <h1 class="font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
      Calculadora de Liquidación Final e Indemnización
    </h1>
    <p class="max-w-2xl text-sm leading-relaxed text-slate-600">
      Aplica automáticamente las reglas vigentes de período de prueba ampliado, exclusión de aguinaldo en la base Art. 245, promedio variable 6/12 meses y tope Vizzoti.
    </p>
  </div>

  <div class="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
    <!-- Left Column: Inputs -->
    <div class="space-y-5 lg:col-span-7">
      <!-- Block 1: Dates & Legal Regime -->
      <div class="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 card-contain">
        <h2 class="font-display text-base font-bold text-slate-900">
          01. Fechas, Causal y Período de Prueba
        </h2>

        <div class="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label for="sev-start" class="block text-xs font-semibold text-slate-700">
              Fecha de ingreso
            </label>
            <input
              id="sev-start"
              type="date"
              bind:value={startDate}
              class="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular text-slate-900 focus:border-blue-700 focus:outline-none"
            />
          </div>

          <div>
            <label for="sev-end" class="block text-xs font-semibold text-slate-700">
              Fecha de egreso / notificación
            </label>
            <input
              id="sev-end"
              type="date"
              bind:value={endDate}
              class="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular text-slate-900 focus:border-blue-700 focus:outline-none"
            />
          </div>

          <div>
            <label for="sev-type" class="block text-xs font-semibold text-slate-700">
              Motivo de desvinculación
            </label>
            <select
              id="sev-type"
              bind:value={dismissalType}
              class="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
            >
              <option value="sin_causa">Despido sin causa</option>
              <option value="con_causa">Despido con justa causa</option>
              <option value="renuncia">Renuncia voluntaria</option>
            </select>
          </div>

          <div>
            <label for="sev-regime" class="block text-xs font-semibold text-slate-700">
              Régimen indemnizatorio
            </label>
            <select
              id="sev-regime"
              bind:value={severanceRegime}
              class="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
            >
              <option value="art245">Tradicional LCT (Art. 245)</option>
              <option value="fondo_cese">Fondo de Cese Laboral (UOCRA / CCT)</option>
            </select>
          </div>

          <div>
            <label for="sev-size" class="block text-xs font-semibold text-slate-700">
              Dotación de la empresa (Art. 92 bis)
            </label>
            <select
              id="sev-size"
              bind:value={companySize}
              class="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
            >
              <option value="general_mas_100">Más de 100 empleados (6 meses prueba)</option>
              <option value="pyme_6_100">PyME 6 a 100 empleados (hasta 8 meses si CCT adhiere)</option>
              <option value="micro_hasta_5">Hasta 5 empleados (hasta 12 meses si CCT adhiere)</option>
            </select>
          </div>

          <div>
            <label for="sev-vac-taken" class="block text-xs font-semibold text-slate-700">
              Días de vacaciones ya gozados este año
            </label>
            <input
              id="sev-vac-taken"
              type="number"
              min="0"
              max="35"
              bind:value={vacationDaysAlreadyTaken}
              class="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular text-slate-900 focus:border-blue-700 focus:outline-none"
            />
          </div>
        </div>

        <div class="mt-4 flex flex-col gap-2.5 border-t border-slate-100 pt-4 sm:flex-row sm:flex-wrap sm:gap-6">
          <label class="inline-flex min-h-[40px] items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              bind:checked={cctAdoptsExtendedProbation}
              class="h-4 w-4 rounded border-slate-300 accent-blue-700"
            />
            <span>CCT amplió el período de prueba (8/12 meses)</span>
          </label>

          <label class="inline-flex min-h-[40px] items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              bind:checked={preavisoGiven}
              class="h-4 w-4 rounded border-slate-300 accent-blue-700"
            />
            <span>El empleador otorgó preaviso por escrito</span>
          </label>
        </div>
      </div>

      <!-- Block 2: MRMNVH & Ley 27.802 Variable Rules -->
      <div class="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 card-contain">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 class="font-display text-base font-bold text-slate-900">
              02. Remuneración Base (MRMNVH Bruta)
            </h2>
            <p class="mt-0.5 text-xs text-slate-500">
              Se usa siempre el mejor sueldo BRUTO remunerativo del último año (no el neto de bolsillo).
            </p>
          </div>
          <button
            type="button"
            onclick={() => (showNetHelper = !showNetHelper)}
            class="min-h-[36px] text-xs font-semibold text-blue-700 underline underline-offset-2 cursor-pointer"
          >
            {showNetHelper ? 'Cerrar conversor' : 'Solo sé mi neto en mano'}
          </button>
        </div>

        {#if showNetHelper}
          <div class="mt-3 flex flex-col gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3 sm:flex-row sm:items-end">
            <div class="flex-1">
              <label for="net-helper" class="block text-xs font-semibold text-blue-950">
                Ingresá tu mejor sueldo NETO de bolsillo (ARS)
              </label>
              <input
                id="net-helper"
                type="number"
                min="0"
                bind:value={netHelperInput}
                class="mt-1 w-full min-h-[42px] rounded-xl border border-blue-300 bg-white px-3 py-1.5 text-sm font-mono-tabular text-slate-900"
              />
            </div>
            <button
              type="button"
              onclick={applyEstimatedGross}
              class="min-h-[42px] rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer"
            >
              Estimar bruto
            </button>
          </div>
        {/if}

        <div class="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label for="sev-gross" class="block text-xs font-semibold text-slate-700">
              Mejor remuneración fija BRUTA (sin SAC, ARS)
            </label>
            <input
              id="sev-gross"
              type="number"
              min="0"
              bind:value={bestRemunerativeGross}
              class="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular font-semibold text-slate-900 focus:border-blue-700 focus:outline-none"
            />
          </div>

          <div>
            <label for="sev-cap" class="block text-xs font-semibold text-slate-700">
              Tope indemnizatorio CCT (0 = sin tope)
            </label>
            <input
              id="sev-cap"
              type="number"
              min="0"
              bind:value={cctArt245Cap}
              class="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular text-slate-900 focus:border-blue-700 focus:outline-none"
            />
          </div>

          <div>
            <label for="sev-var6" class="block text-xs font-semibold text-slate-700">
              Promedio variables últimos 6 meses (comisiones/HE)
            </label>
            <input
              id="sev-var6"
              type="number"
              min="0"
              bind:value={variableAvg6Months}
              class="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular text-slate-900 focus:border-blue-700 focus:outline-none"
            />
          </div>

          <div>
            <label for="sev-var12" class="block text-xs font-semibold text-slate-700">
              Promedio variables últimos 12 meses (Ley 27.802)
            </label>
            <input
              id="sev-var12"
              type="number"
              min="0"
              bind:value={variableAvg12Months}
              class="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular text-slate-900 focus:border-blue-700 focus:outline-none"
            />
          </div>

          <div>
            <label for="sev-nonrem" class="block text-xs font-semibold text-slate-700">
              Sumas no remunerativas de paritaria (ARS)
            </label>
            <input
              id="sev-nonrem"
              type="number"
              min="0"
              bind:value={nonRemunerativeSums}
              class="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular text-slate-900 focus:border-blue-700 focus:outline-none"
            />
          </div>

          <div>
            <label for="sev-informal" class="block text-xs font-semibold text-slate-700">
              Pagos mensuales "en negro" (fuera de recibo)
            </label>
            <input
              id="sev-informal"
              type="number"
              min="0"
              bind:value={informalMonthlyCash}
              class="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular text-slate-900 focus:border-blue-700 focus:outline-none"
            />
          </div>
        </div>

        <div class="mt-4 flex flex-col gap-2.5 border-t border-slate-100 pt-4 sm:flex-row sm:flex-wrap sm:gap-6">
          <label class="inline-flex min-h-[40px] items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              bind:checked={applyVizzotiFloor}
              class="h-4 w-4 rounded border-slate-300 accent-blue-700"
            />
            <span>Aplicar piso CSJN "Vizzoti" (67% si aplica tope)</span>
          </label>

          <label class="inline-flex min-h-[40px] items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              bind:checked={includePreReformSacProrate}
              class="h-4 w-4 rounded border-slate-300 accent-blue-700"
            />
            <span>Mostrar diferencia criterio histórico SAC (+8,33%)</span>
          </label>
        </div>
      </div>
    </div>

    <!-- Right Column: Settlement Breakdown -->
    <div class="space-y-5 lg:sticky lg:top-20 lg:col-span-5">
      <div class="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-semibold text-slate-500">
            Antigüedad: {result.years}a {result.months}m {result.days}d
          </span>
          <span class="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700">
            <Scale class="h-4 w-4" aria-hidden="true" />
            <span>{result.inProbationPeriod ? 'Período de prueba' : `${result.art245PeriodsCounted} períodos Art. 245`}</span>
          </span>
        </div>

        <div class="mt-4 border-b border-slate-100 pb-4">
          <p class="text-xs text-slate-500">Total liquidación final formal estimada</p>
          <p class="mt-1 font-mono-tabular text-3xl font-bold text-slate-900">
            {formatArs(result.totalLiquidacionFormal)}
          </p>
          <p class="mt-1 text-xs text-slate-500">
            Base computable: <strong class="font-mono-tabular text-slate-800">{formatArs(result.cappedBaseSalary)}</strong> · {result.capAppliedReason}
          </p>
        </div>

        <div class="mt-4 divide-y divide-slate-100 text-xs">
          {#if severanceRegime === 'art245'}
            <div class="flex items-center justify-between py-2.5">
              <span class="text-slate-700">Indemnización Antigüedad (Art. 245 · {result.art245PeriodsCounted}x)</span>
              <span class="font-mono-tabular font-semibold text-slate-900">{formatArs(result.indemnizacionArt245)}</span>
            </div>
            <div class="flex items-center justify-between py-2.5">
              <span class="text-slate-700">Preaviso omitido + SAC s/Preaviso</span>
              <span class="font-mono-tabular font-semibold text-slate-900">
                {formatArs(result.preaviso + result.sacSobrePreaviso)}
              </span>
            </div>
            <div class="flex items-center justify-between py-2.5">
              <span class="text-slate-700">Integración mes despido + SAC</span>
              <span class="font-mono-tabular font-semibold text-slate-900">
                {formatArs(result.integracionMes + result.sacSobreIntegracion)}
              </span>
            </div>
          {:else}
            <div class="flex items-center justify-between py-2.5">
              <span class="text-slate-700">Fondo de Cese Laboral acumulado estimado</span>
              <span class="font-mono-tabular font-semibold text-slate-900">{formatArs(result.fondoCeseEstimado)}</span>
            </div>
          {/if}

          <div class="flex items-center justify-between py-2.5">
            <span class="text-slate-700">SAC Proporcional (aguinaldo)</span>
            <span class="font-mono-tabular font-semibold text-slate-900">{formatArs(result.sacProporcional)}</span>
          </div>
          <div class="flex items-center justify-between py-2.5">
            <span class="text-slate-700">Vacaciones no gozadas + SAC</span>
            <span class="font-mono-tabular font-semibold text-slate-900">
              {formatArs(result.vacacionesNoGozadas + result.sacSobreVacaciones)}
            </span>
          </div>
        </div>

        {#if result.informalPotentialDiff > 0}
          <div class="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
            <p class="font-semibold">Diferencia por pagos "en negro" declarados:</p>
            <p class="mt-0.5 leading-relaxed">
              Podrían existir <strong class="font-mono-tabular">+{formatArs(result.informalPotentialDiff)}</strong> adicionales reclamables mediante intimación fehaciente y pericia legal.
            </p>
          </div>
        {/if}

        {#if result.preReformSacDelta > 0}
          <div class="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
            Comparativa criterio pre-reforma (prorrateo SAC en Art. 245): <strong class="font-mono-tabular text-slate-900">+{formatArs(result.preReformSacDelta)}</strong>.
          </div>
        {/if}

        {#if result.legalNotes.length > 0}
          <div class="mt-4 space-y-2 border-t border-slate-100 pt-4">
            {#each result.legalNotes as note (note)}
              <div class="flex items-start gap-2 text-xs leading-relaxed text-slate-600">
                {#if result.inProbationPeriod}
                  <AlertTriangle class="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
                {:else}
                  <Info class="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-700" aria-hidden="true" />
                {/if}
                <span>{note}</span>
              </div>
            {/each}
          </div>
        {/if}

        <div class="mt-5 grid grid-cols-2 gap-2.5">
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
            class="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
          >
            <FileDown class="h-4 w-4" aria-hidden="true" />
            <span>{exportingPdf ? 'Generando...' : 'Exportar PDF'}</span>
          </button>
        </div>

        {#if savedFeedback}
          <p class="mt-2 text-center text-xs font-medium text-emerald-700" role="status">
            {savedFeedback}
          </p>
        {/if}
      </div>
    </div>
  </div>
</section>
