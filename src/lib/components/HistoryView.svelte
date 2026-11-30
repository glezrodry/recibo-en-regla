<script lang="ts">
  import { History, Trash2 } from '@lucide/svelte';
  import { formatArs } from '../calc/decimal-helpers';
  import {
    clearAllHistoryRecords,
    deleteHistoryRecord,
    listHistoryRecords,
    type SavedRecord,
  } from '../services/storage';
  import { appState } from '../state/app-state.svelte';

  let records = $state<SavedRecord[]>([]);
  let loading = $state<boolean>(true);
  let filter = $state<'all' | 'recibo' | 'liquidacion'>('all');

  async function refreshRecords() {
    loading = true;
    try {
      records = await listHistoryRecords();
    } finally {
      loading = false;
    }
  }

  $effect(() => {
    // Re-run whenever historyVersion changes
    void appState.historyVersion;
    void refreshRecords();
  });

  let filteredRecords = $derived(
    filter === 'all' ? records : records.filter((r) => r.kind === filter),
  );

  async function handleDelete(id: number | undefined) {
    if (id === undefined) return;
    await deleteHistoryRecord(id);
    await refreshRecords();
  }

  async function handleClearAll() {
    await clearAllHistoryRecords();
    await refreshRecords();
  }
</script>

<section class="space-y-5">
  <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
    <div class="space-y-1.5">
      <p class="text-xs font-medium text-slate-500">
        IndexedDB Local <span aria-hidden="true">·</span> Sin servidor <span aria-hidden="true">·</span> {records.length} registros guardados
      </p>
      <h1 class="font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
        Historial guardado en tu teléfono
      </h1>
      <p class="max-w-2xl text-sm leading-relaxed text-slate-600">
        Seguí mes a mes tus recibos verificados y simulaciones de liquidación sin conexión y con privacidad total.
      </p>
    </div>

    {#if records.length > 0}
      <button
        type="button"
        onclick={() => void handleClearAll()}
        class="inline-flex min-h-[44px] items-center gap-2 self-start rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50 cursor-pointer whitespace-nowrap"
      >
        <Trash2 class="h-4 w-4" aria-hidden="true" />
        <span>Borrar todo</span>
      </button>
    {/if}
  </div>

  <!-- Interactive filter tabs -->
  <div class="inline-flex rounded-xl bg-slate-200/70 p-1" role="group" aria-label="Filtrar historial">
    <button
      type="button"
      onclick={() => (filter = 'all')}
      class="min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer {filter === 'all'
        ? 'bg-white text-slate-900 shadow-xs'
        : 'text-slate-600 hover:text-slate-900'}"
    >
      Todos ({records.length})
    </button>
    <button
      type="button"
      onclick={() => (filter = 'recibo')}
      class="min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer {filter === 'recibo'
        ? 'bg-white text-slate-900 shadow-xs'
        : 'text-slate-600 hover:text-slate-900'}"
    >
      Recibos
    </button>
    <button
      type="button"
      onclick={() => (filter = 'liquidacion')}
      class="min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer {filter === 'liquidacion'
        ? 'bg-white text-slate-900 shadow-xs'
        : 'text-slate-600 hover:text-slate-900'}"
    >
      Liquidaciones
    </button>
  </div>

  {#if loading}
    <div class="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
      Cargando historial local...
    </div>
  {:else if filteredRecords.length === 0}
    <div class="rounded-2xl border border-slate-200 bg-white p-8 text-center">
      <History class="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
      <h2 class="mt-3 font-display text-base font-bold text-slate-900">
        Todavía no guardaste verificaciones
      </h2>
      <p class="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-600">
        Cuando verifiques un recibo o simules una liquidación, tocá "Guardar" para conservar el registro mes a mes en tu teléfono.
      </p>
      <button
        type="button"
        onclick={() => appState.setTab('recibo')}
        class="mt-4 min-h-[44px] rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer"
      >
        Ir al verificador de recibos
      </button>
    </div>
  {:else}
    <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
      {#each filteredRecords as rec (rec.id)}
        <article class="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 card-contain">
          <div>
            <div class="flex items-start justify-between gap-3">
              <div>
                <p class="text-xs font-medium text-slate-500">
                  {rec.kind === 'recibo' ? 'Verificación de Recibo' : 'Simulación de Liquidación'}
                  <span aria-hidden="true">·</span>
                  {new Date(rec.createdAt).toLocaleDateString('es-AR')}
                </p>
                <h3 class="mt-1 font-display text-base font-bold text-slate-900">
                  {rec.title}
                </h3>
                <p class="text-xs text-slate-600">{rec.subtitle}</p>
              </div>
              <button
                type="button"
                onclick={() => void handleDelete(rec.id)}
                class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-red-700 cursor-pointer"
                aria-label="Eliminar registro"
              >
                <Trash2 class="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div class="mt-4 flex items-end justify-between border-t border-slate-100 pt-3">
            <div>
              <p class="text-xs text-slate-500">{rec.statusLabel}</p>
              <p class="mt-0.5 text-xs text-slate-600">{rec.detailsSummary}</p>
            </div>
            <p class="font-mono-tabular text-lg font-bold text-slate-900">
              {formatArs(rec.primaryAmount)}
            </p>
          </div>
        </article>
      {/each}
    </div>
  {/if}
</section>
