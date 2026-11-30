<script lang="ts">
  import { FileCheck2, History, Scale, TrendingDown } from '@lucide/svelte';
  import { appState, type AppTab } from '../state/app-state.svelte';

  const tabs: Array<{ id: AppTab; label: string; icon: typeof FileCheck2 }> = [
    { id: 'recibo', label: 'Recibo', icon: FileCheck2 },
    { id: 'liquidacion', label: 'Despido', icon: Scale },
    { id: 'ipc', label: 'IPC Real', icon: TrendingDown },
    { id: 'historial', label: 'Historial', icon: History },
  ];
</script>

<nav
  class="fixed right-0 bottom-0 left-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md pb-safe md:hidden"
  aria-label="Navegación móvil"
>
  <div class="grid h-16 grid-cols-4 items-center">
    {#each tabs as tab (tab.id)}
      {@const active = appState.activeTab === tab.id}
      {@const Icon = tab.icon}
      <button
        type="button"
        onclick={() => appState.setTab(tab.id)}
        class="flex min-h-[48px] flex-col items-center justify-center gap-1 px-1 transition-colors cursor-pointer {active
          ? 'text-blue-700 font-semibold'
          : 'text-slate-500 hover:text-slate-800'}"
        aria-current={active ? 'page' : undefined}
      >
        <Icon class="h-5 w-5" strokeWidth={active ? 2.4 : 1.8} aria-hidden="true" />
        <span class="text-[11px] leading-none tracking-tight whitespace-nowrap">{tab.label}</span>
      </button>
    {/each}
  </div>
</nav>
