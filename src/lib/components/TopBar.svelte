<script lang="ts">
  import { Download, FileUp, ShieldCheck, X } from '@lucide/svelte';
  import { appState, type AppTab } from '../state/app-state.svelte';
  import { pwaInstall } from '../state/pwa-install.svelte';

  let { onOpenCustomCct }: { onOpenCustomCct: () => void } = $props();

  const navItems: Array<{ id: AppTab; label: string }> = [
    { id: 'recibo', label: 'Recibo' },
    { id: 'liquidacion', label: 'Liquidación' },
    { id: 'ipc', label: 'Inflación IPC' },
    { id: 'historial', label: 'Historial' },
  ];
</script>

<header
  class="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md"
>
  <div class="mx-auto flex h-13 max-w-6xl items-center justify-between gap-4 px-4 sm:h-14 sm:gap-8 sm:px-6">
    <!-- Zone 1: Brand Wordmark (single element, no badges) -->
    <button
      type="button"
      onclick={() => appState.setTab('recibo')}
      class="flex items-center gap-2 text-left font-display text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
    >
      <ShieldCheck class="h-5 w-5 text-blue-700" aria-hidden="true" />
      <span>ReciboEnRegla</span>
    </button>

    <!-- Zone 2: 4 single-line desktop nav links -->
    <nav class="hidden md:flex items-center gap-6" aria-label="Navegación principal">
      {#each navItems as item (item.id)}
        {@const active = appState.activeTab === item.id}
        <button
          type="button"
          onclick={() => appState.setTab(item.id)}
          class="relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 {active
            ? 'text-blue-700 font-semibold'
            : 'text-slate-600 hover:text-slate-900'}"
          aria-current={active ? 'page' : undefined}
        >
          {item.label}
          {#if active}
            <span class="absolute right-0 bottom-0 left-0 h-0.5 bg-blue-700"></span>
          {/if}
        </button>
      {/each}
    </nav>

    <!-- Zone 3: 1 primary action -->
    <div class="flex items-center shrink-0">
      {#if !pwaInstall.isInstalled && pwaInstall.isInstallable}
        <button
          type="button"
          onclick={() => void pwaInstall.install()}
          class="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download class="h-4 w-4" aria-hidden="true" />
          <span>Instalar App</span>
        </button>
      {:else if !pwaInstall.isInstalled && pwaInstall.isIOS}
        <button
          type="button"
          onclick={() => pwaInstall.openIOSGuide()}
          class="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download class="h-4 w-4 text-blue-700" aria-hidden="true" />
          <span>Instalar en iOS</span>
        </button>
      {:else}
        <button
          type="button"
          onclick={onOpenCustomCct}
          class="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <FileUp class="h-4 w-4 text-blue-700" aria-hidden="true" />
          <span>Cargar CCT</span>
        </button>
      {/if}
    </div>
  </div>
</header>

{#if pwaInstall.showIOSGuide}
  <div
    class="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-4 backdrop-blur-xs sm:items-center"
    role="dialog"
    aria-modal="true"
    aria-labelledby="ios-install-title"
  >
    <div class="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
      <div class="flex items-start justify-between gap-4">
        <h2 id="ios-install-title" class="font-display text-lg font-bold text-slate-900">
          Instalar ReciboEnRegla en iPhone / iPad
        </h2>
        <button
          type="button"
          onclick={() => pwaInstall.closeIOSGuide()}
          class="flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
          aria-label="Cerrar instrucciones"
        >
          <X class="h-5 w-5" />
        </button>
      </div>
      <ol class="mt-4 space-y-2.5 text-sm leading-relaxed text-slate-700">
        <li>1. Tocá el botón <strong>Compartir</strong> en la barra inferior de Safari.</li>
        <li>2. Deslizá hacia abajo y elegí <strong>Agregar a inicio</strong>.</li>
        <li>3. Confirmá con <strong>Agregar</strong> para usarla sin conexión.</li>
      </ol>
      <button
        type="button"
        onclick={() => pwaInstall.closeIOSGuide()}
        class="mt-5 w-full min-h-[44px] rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
      >
        Entendido
      </button>
    </div>
  </div>
{/if}
