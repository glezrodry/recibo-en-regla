<script lang="ts">
  import BottomTabBar from './lib/components/BottomTabBar.svelte';
  import CustomCctModal from './lib/components/CustomCctModal.svelte';
  import HistoryView from './lib/components/HistoryView.svelte';
  import IpcTrackerView from './lib/components/IpcTrackerView.svelte';
  import OfflineBanner from './lib/components/OfflineBanner.svelte';
  import PayslipVerifierView from './lib/components/PayslipVerifierView.svelte';
  import SeveranceView from './lib/components/SeveranceView.svelte';
  import TopBar from './lib/components/TopBar.svelte';
  import { appState } from './lib/state/app-state.svelte';

  let showCustomCctModal = $state(false);
</script>

<div class="min-h-screen flex flex-col bg-slate-50 text-slate-900">
  <TopBar onOpenCustomCct={() => (showCustomCctModal = true)} />
  <OfflineBanner />

  <main class="mx-auto w-full max-w-6xl flex-1 px-4 pt-5 pb-24 sm:px-6 sm:pt-8 md:pb-12">
    {#if appState.activeTab === 'recibo'}
      <PayslipVerifierView />
    {:else if appState.activeTab === 'liquidacion'}
      <SeveranceView />
    {:else if appState.activeTab === 'ipc'}
      <IpcTrackerView />
    {:else}
      <HistoryView />
    {/if}
  </main>

  <footer class="hidden border-t border-slate-200 bg-white py-6 md:block">
    <div class="mx-auto flex max-w-6xl flex-col items-start justify-between gap-2 px-6 text-xs text-slate-500 sm:flex-row sm:items-center">
      <p>
        ReciboEnRegla · Herramienta ciudadana abierta · Privacidad total en tu navegador (Ley 25.326).
      </p>
      <p>
        Los cálculos son orientativos y no reemplazan asesoramiento legal o contable profesional.
      </p>
    </div>
  </footer>

  <BottomTabBar />
  <CustomCctModal open={showCustomCctModal} onClose={() => (showCustomCctModal = false)} />
</div>
