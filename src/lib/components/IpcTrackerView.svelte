<script lang="ts">
  import { RefreshCw, TrendingDown, TrendingUp } from '@lucide/svelte';
  import { formatArs, formatPct, formatSignedArs } from '../calc/decimal-helpers';
  import { compareSalaryAgainstIpc } from '../calc/ipc-purchasing-power';
  import { appState } from '../state/app-state.svelte';

  let points = $derived(appState.ipcDataset.points);

  let basePeriod = $state<string>('2026-01');
  let currentPeriod = $state<string>('2026-10');
  let baseSalary = $state<number>(1050000);
  let currentSalary = $state<number>(1260000);

  $effect(() => {
    if (points.length >= 2) {
      const hasBase = points.some((p) => p.period === basePeriod);
      const hasCurrent = points.some((p) => p.period === currentPeriod);
      if (!hasBase) basePeriod = points[0].period;
      if (!hasCurrent) currentPeriod = points[points.length - 1].period;
    }
  });

  let comparison = $derived(
    compareSalaryAgainstIpc(points, basePeriod, currentPeriod, baseSalary, currentSalary),
  );

  let isGain = $derived(comparison.realVariationPct >= 0);

  let maxBarSalary = $derived.by(() => {
    if (comparison.timeline.length === 0) return Math.max(baseSalary, currentSalary, 1);
    const maxIndexed = Math.max(...comparison.timeline.map((t) => t.indexedTargetSalary));
    return Math.max(maxIndexed, currentSalary, 1);
  });
</script>

<section class="space-y-5">
  <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
    <div class="space-y-1.5">
      <p class="text-xs font-medium text-slate-500">
        Serie INDEC 148.3_INIVELNAL_DICI_M_26 <span aria-hidden="true">·</span>
        {appState.ipcDataset.sourceMode === 'live' ? 'Sincronizado en vivo' : 'Snapshot local offline'}
        <span aria-hidden="true">·</span> Último dato: {appState.ipcDataset.lastPublishedMonth}
      </p>
      <h1 class="font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
        ¿Tu sueldo le ganó o perdió a la inflación?
      </h1>
      <p class="max-w-2xl text-sm leading-relaxed text-slate-600">
        {appState.ipcDataset.note}
      </p>
    </div>

    <button
      type="button"
      disabled={appState.ipcSyncing}
      onclick={() => void appState.syncIpc()}
      class="inline-flex min-h-[44px] items-center gap-2 self-start rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-60 cursor-pointer whitespace-nowrap"
    >
      <RefreshCw class="h-4 w-4 text-blue-700 {appState.ipcSyncing ? 'animate-spin' : ''}" aria-hidden="true" />
      <span>{appState.ipcSyncing ? 'Actualizando...' : 'Actualizar IPC INDEC'}</span>
    </button>
  </div>

  <div class="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
    <!-- Left Inputs -->
    <div class="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 lg:col-span-5 card-contain">
      <h2 class="font-display text-base font-bold text-slate-900">
        Compará dos meses de tu salario
      </h2>

      <div class="mt-4 space-y-4">
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label for="ipc-base-period" class="block text-xs font-semibold text-slate-700">
              Mes inicial
            </label>
            <select
              id="ipc-base-period"
              bind:value={basePeriod}
              class="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular text-slate-900 focus:border-blue-700 focus:outline-none"
            >
              {#each points as pt (pt.period)}
                <option value={pt.period}>{pt.period}</option>
              {/each}
            </select>
          </div>

          <div>
            <label for="ipc-end-period" class="block text-xs font-semibold text-slate-700">
              Mes actual a comparar
            </label>
            <select
              id="ipc-end-period"
              bind:value={currentPeriod}
              class="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular text-slate-900 focus:border-blue-700 focus:outline-none"
            >
              {#each points as pt (pt.period)}
                <option value={pt.period}>{pt.period}</option>
              {/each}
            </select>
          </div>
        </div>

        <div>
          <label for="ipc-base-salary" class="block text-xs font-semibold text-slate-700">
            Sueldo neto o básico en {basePeriod} (ARS)
          </label>
          <input
            id="ipc-base-salary"
            type="number"
            min="1"
            step="5000"
            bind:value={baseSalary}
            class="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular text-slate-900 focus:border-blue-700 focus:outline-none"
          />
        </div>

        <div>
          <label for="ipc-current-salary" class="block text-xs font-semibold text-slate-700">
            Sueldo actual en {currentPeriod} (ARS)
          </label>
          <input
            id="ipc-current-salary"
            type="number"
            min="1"
            step="5000"
            bind:value={currentSalary}
            class="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular font-semibold text-slate-900 focus:border-blue-700 focus:outline-none"
          />
        </div>
      </div>
    </div>

    <!-- Right Result + Chart -->
    <div class="space-y-5 lg:col-span-7">
      <div class="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-semibold text-slate-500">
            Período {comparison.basePeriod} → {comparison.currentPeriod}
          </span>
          <span
            class="inline-flex items-center gap-1.5 text-xs font-semibold {isGain
              ? 'text-emerald-700'
              : 'text-red-700'}"
          >
            {#if isGain}
              <TrendingUp class="h-4 w-4" aria-hidden="true" />
              <span>Ganancia real de poder adquisitivo</span>
            {:else}
              <TrendingDown class="h-4 w-4" aria-hidden="true" />
              <span>Pérdida frente a inflación</span>
            {/if}
          </span>
        </div>

        <div class="mt-4 grid grid-cols-1 gap-4 border-b border-slate-100 pb-4 sm:grid-cols-3">
          <div>
            <p class="text-xs text-slate-500">Variación real</p>
            <p
              class="mt-1 font-mono-tabular text-2xl font-bold {isGain
                ? 'text-emerald-700'
                : 'text-red-700'}"
            >
              {formatPct(comparison.realVariationPct, 1)}
            </p>
          </div>
          <div>
            <p class="text-xs text-slate-500">Inflación acumulada IPC</p>
            <p class="mt-1 font-mono-tabular text-2xl font-bold text-slate-900">
              {formatPct(comparison.cumulativeInflationPct, 1)}
            </p>
          </div>
          <div>
            <p class="text-xs text-slate-500">Tu aumento nominal</p>
            <p class="mt-1 font-mono-tabular text-2xl font-bold text-slate-900">
              {formatPct(comparison.nominalRaisePct, 1)}
            </p>
          </div>
        </div>

        <div class="mt-4 flex flex-col gap-1.5 text-xs sm:flex-row sm:items-center sm:justify-between">
          <span class="text-slate-600">
            Para empatar la inflación desde {comparison.basePeriod} deberías cobrar:
          </span>
          <strong class="font-mono-tabular text-sm text-slate-900">
            {formatArs(comparison.salaryNeededToMatchIpc)}
            <span class="ml-1 {isGain ? 'text-emerald-700' : 'text-red-700'}">
              ({formatSignedArs(comparison.monthlyPurchasingGap)}/mes)
            </span>
          </strong>
        </div>

        {#if comparison.timeline.length > 0}
          <div class="mt-5 border-t border-slate-100 pt-4">
            <h3 class="text-xs font-semibold text-slate-700">
              Sueldo equivalente indexado por IPC mes a mes
            </h3>

            <div class="mt-3 space-y-2 max-h-64 overflow-y-auto pr-1">
              {#each comparison.timeline as row (row.period)}
                {@const widthPct = Math.min(100, Math.round((row.indexedTargetSalary / maxBarSalary) * 100))}
                <div class="grid grid-cols-12 items-center gap-2 text-xs">
                  <span class="col-span-3 font-mono-tabular text-slate-600">{row.period}</span>
                  <div class="col-span-5 h-2.5 overflow-hidden rounded-full bg-slate-100">
                    <div
                      class="h-full rounded-full bg-blue-700"
                      style="width: {widthPct}%"
                    ></div>
                  </div>
                  <span class="col-span-4 text-right font-mono-tabular font-medium text-slate-800">
                    {formatArs(row.indexedTargetSalary)}
                  </span>
                </div>
              {/each}
            </div>
          </div>
        {/if}
      </div>
    </div>
  </div>
</section>
