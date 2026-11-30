<script lang="ts">
  import { WifiOff } from '@lucide/svelte';
  import { appState } from '../state/app-state.svelte';
</script>

{#if !appState.isOnline}
  <div
    class="border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-900"
    role="status"
    aria-live="polite"
  >
    <div class="mx-auto flex max-w-6xl items-center gap-2">
      <WifiOff class="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
      <span>Modo sin conexión: usando escalas CCT e índices INDEC cacheados en tu dispositivo.</span>
    </div>
  </div>
{/if}
