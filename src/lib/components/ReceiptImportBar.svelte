<script lang="ts">
  import { Camera, FileText, Loader2, Sparkles } from '@lucide/svelte';
  import { readPayslipImageOcr } from '../parsers/ocr-reader';
  import { readPayslipPdf } from '../parsers/pdf-reader';
  import type { ParsedReceiptFields } from '../parsers/receipt-text-parser';

  let {
    onApplyParsed,
    onLoadSample,
  }: {
    onApplyParsed: (fields: ParsedReceiptFields, sourceLabel: string) => void;
    onLoadSample: () => void;
  } = $props();

  let busyMessage = $state<string | null>(null);
  let errorMessage = $state<string | null>(null);
  let pdfInput: HTMLInputElement | undefined = $state();
  let imgInput: HTMLInputElement | undefined = $state();

  async function handlePdfChange(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    errorMessage = null;
    busyMessage = 'Leyendo recibo PDF en tu dispositivo...';
    try {
      const output = await readPayslipPdf(file);
      if (output.fields.detectedKeywords.length === 0) {
        errorMessage =
          'El PDF parece ser una imagen escaneada sin texto seleccionable. Probá con "Foto / OCR" o cargá los montos manualmente.';
      } else {
        onApplyParsed(output.fields, `PDF local (${file.name})`);
      }
    } catch {
      errorMessage = 'No pudimos leer ese PDF. Verificá que no tenga contraseña o probá con una captura.';
    } finally {
      busyMessage = null;
      input.value = '';
    }
  }

  async function handleImageChange(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    errorMessage = null;
    busyMessage = 'Iniciando lectura OCR local (0%)...';
    try {
      const output = await readPayslipImageOcr(file, (pct) => {
        busyMessage = `Leyendo foto del recibo (${pct}%)...`;
      });
      if (output.fields.detectedKeywords.length === 0) {
        errorMessage =
          'No logramos detectar rubros claros en la foto. Intentá con buena luz o ingresá el básico y neto abajo.';
      } else {
        onApplyParsed(output.fields, `Foto OCR local (${file.name})`);
      }
    } catch {
      errorMessage = 'Error al procesar la imagen localmente. Podés cargar tus montos en forma manual.';
    } finally {
      busyMessage = null;
      input.value = '';
    }
  }
</script>

<div class="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 card-contain">
  <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
    <div>
      <h2 class="font-display text-sm font-bold text-slate-900">
        Lectura rápida de tu recibo (100% privada)
      </h2>
      <p class="mt-0.5 text-xs text-slate-600">
        Procesamiento local en tu navegador · Ningún archivo ni CUIL sale de tu teléfono.
      </p>
    </div>

    <div class="flex flex-wrap gap-2">
      <input
        bind:this={pdfInput}
        type="file"
        accept="application/pdf"
        class="hidden"
        onchange={handlePdfChange}
      />
      <input
        bind:this={imgInput}
        type="file"
        accept="image/*"
        capture="environment"
        class="hidden"
        onchange={handleImageChange}
      />

      <button
        type="button"
        disabled={busyMessage !== null}
        onclick={() => pdfInput?.click()}
        class="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-60 cursor-pointer whitespace-nowrap"
      >
        <FileText class="h-4 w-4 text-blue-700" aria-hidden="true" />
        <span>Subir PDF</span>
      </button>

      <button
        type="button"
        disabled={busyMessage !== null}
        onclick={() => imgInput?.click()}
        class="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-60 cursor-pointer whitespace-nowrap"
      >
        <Camera class="h-4 w-4 text-blue-700" aria-hidden="true" />
        <span>Foto / OCR</span>
      </button>

      <button
        type="button"
        disabled={busyMessage !== null}
        onclick={onLoadSample}
        class="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-200 disabled:opacity-60 cursor-pointer whitespace-nowrap"
      >
        <Sparkles class="h-4 w-4 text-slate-700" aria-hidden="true" />
        <span>Cargar recibo testigo</span>
      </button>
    </div>
  </div>

  {#if busyMessage}
    <div class="mt-3 flex items-center gap-2 rounded-xl bg-blue-50 px-3.5 py-2.5 text-xs font-medium text-blue-900">
      <Loader2 class="h-4 w-4 animate-spin text-blue-700" aria-hidden="true" />
      <span>{busyMessage}</span>
    </div>
  {/if}

  {#if errorMessage}
    <div class="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
      {errorMessage}
    </div>
  {/if}
</div>
