<script lang="ts">
  import { CheckCircle2, FileUp, X } from '@lucide/svelte';
  import { appState } from '../state/app-state.svelte';

  let { open, onClose }: { open: boolean; onClose: () => void } = $props();

  let jsonInput = $state<string>('');
  let errorMsg = $state<string | null>(null);
  let successMsg = $state<string | null>(null);

  const sampleJson = JSON.stringify(
    {
      id: 'farmacia-659-13-ejemplo',
      code: 'CCT 659/13',
      name: 'Farmacia (FATFA · COFA)',
      union: 'FATFA · COFA',
      periodLabel: 'Noviembre 2026',
      resolutionRef: 'Ejemplo editable cargado por usuario (Escala Nov 2026 - Feb 2027)',
      sourceUrl: 'https://www.argentina.gob.ar/trabajo/buscadorcct',
      payMode: 'monthly',
      defaultHoursPerMonth: 200,
      seniorityPercentPerYear: 1,
      seniorityIncludesNonRemunerative: false,
      attendancePercent: 0,
      attendanceLabel: 'Sin adicional estándar',
      extraServicePercent: 0,
      extraServiceLabel: '',
      unionDeductionPercent: 2,
      unionDeductionLabel: 'Aporte Sindical FATFA (2%)',
      fixedHealthExtraDeduction: 0,
      severanceRegime: 'art245',
      art245CapAmount: 5500000,
      zones: [{ id: 'general', label: 'General', multiplier: 1 }],
      categories: [
        {
          id: 'cadete',
          label: 'Cadete / Aprendiz Ayudante',
          group: 'Inicial',
          baseAmount: 1475763,
          nonRemunerativeFixed: 0,
          extraBonus: 0,
        },
        {
          id: 'farmaceutico',
          label: 'Profesional Farmacéutico',
          group: 'Profesional',
          baseAmount: 2245381,
          nonRemunerativeFixed: 0,
          extraBonus: 0,
        },
      ],
    },
    null,
    2,
  );

  function handleLoadSampleTemplate() {
    jsonInput = sampleJson;
    errorMsg = null;
    successMsg = null;
  }

  async function handleFileSelect(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    jsonInput = await file.text();
    errorMsg = null;
    successMsg = null;
  }

  function handleImport() {
    errorMsg = null;
    successMsg = null;
    try {
      const parsed = JSON.parse(jsonInput);
      const added = appState.addCustomConvention(parsed);
      successMsg = `Convenio "${added.code} — ${added.name}" validado e incorporado al verificador.`;
      setTimeout(() => {
        onClose();
      }, 1100);
    } catch (err) {
      errorMsg =
        err instanceof Error
          ? `El JSON no cumple el esquema CCT requerido: ${err.message}`
          : 'No pudimos validar el archivo JSON.';
    }
  }
</script>

{#if open}
  <div
    class="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-4 backdrop-blur-xs sm:items-center"
    role="dialog"
    aria-modal="true"
    aria-labelledby="custom-cct-title"
  >
    <div class="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-xl sm:p-6">
      <div class="flex items-start justify-between gap-4">
        <div>
          <h2 id="custom-cct-title" class="font-display text-lg font-bold text-slate-900">
            Importar Convenio (CCT) en JSON abierto
          </h2>
          <p class="mt-0.5 text-xs text-slate-600">
            Validado localmente con Valibot · Ideal para sumar tu propio gremio o paritaria actualizada.
          </p>
        </div>
        <button
          type="button"
          onclick={onClose}
          class="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
          aria-label="Cerrar modal"
        >
          <X class="h-5 w-5" />
        </button>
      </div>

      <div class="mt-4 flex flex-wrap gap-2">
        <label class="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer">
          <FileUp class="h-4 w-4 text-blue-700" aria-hidden="true" />
          <span>Elegir archivo .json</span>
          <input type="file" accept="application/json,.json" class="hidden" onchange={handleFileSelect} />
        </label>

        <button
          type="button"
          onclick={handleLoadSampleTemplate}
          class="min-h-[40px] rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-200 cursor-pointer"
        >
          Cargar plantilla Farmacia 659/13
        </button>
      </div>

      <textarea
        bind:value={jsonInput}
        rows="9"
        placeholder="Pegá aquí el JSON de escala CCT..."
        class="mt-3 w-full rounded-xl border border-slate-300 bg-slate-50 p-3 font-mono-tabular text-xs text-slate-900 focus:border-blue-700 focus:outline-none"
      ></textarea>

      {#if errorMsg}
        <p class="mt-2 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-800">{errorMsg}</p>
      {/if}

      {#if successMsg}
        <p class="mt-2 flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
          <CheckCircle2 class="h-4 w-4" aria-hidden="true" />
          <span>{successMsg}</span>
        </p>
      {/if}

      <div class="mt-4 flex justify-end gap-2.5">
        <button
          type="button"
          onclick={onClose}
          class="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          Cancelar
        </button>
        <button
          type="button"
          disabled={!jsonInput.trim()}
          onclick={handleImport}
          class="min-h-[44px] rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 cursor-pointer"
        >
          Validar e incorporar
        </button>
      </div>
    </div>
  </div>
{/if}
