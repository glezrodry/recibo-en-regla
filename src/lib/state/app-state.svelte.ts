import rawCctCatalog from '../data/cct-scales.json';
import { parseCctCatalog, parseSingleCct, type CctScale } from '../schemas/cct-schema';
import {
  fetchIndecIpcDataset,
  getFallbackIpcDataset,
  type IpcDatasetResult,
} from '../services/ipc-api';

export type AppTab = 'recibo' | 'liquidacion' | 'ipc' | 'historial';

const validatedCatalog = parseCctCatalog(rawCctCatalog);

export class AppState {
  activeTab = $state<AppTab>('recibo');
  isOnline = $state<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
  conventions = $state<CctScale[]>(validatedCatalog.conventions);
  catalogUpdatedAt = $state<string>(validatedCatalog.updatedAt);

  ipcDataset = $state<IpcDatasetResult>(getFallbackIpcDataset());
  ipcSyncing = $state<boolean>(false);

  /** Shared handoff from Payslip Verifier to Severance Simulator to prevent Net vs Gross confusion */
  transferredBaseGross = $state<number>(1376176);
  transferredNonRemunerative = $state<number>(145000);
  transferredInformalCash = $state<number>(0);
  transferredCctCap = $state<number>(4206720);
  transferredRegime = $state<'art245' | 'fondo_cese'>('art245');

  historyVersion = $state<number>(0);

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        this.isOnline = true;
        void this.syncIpc();
      });
      window.addEventListener('offline', () => {
        this.isOnline = false;
      });
      void this.syncIpc();
    }
  }

  async syncIpc(): Promise<void> {
    this.ipcSyncing = true;
    try {
      this.ipcDataset = await fetchIndecIpcDataset();
    } finally {
      this.ipcSyncing = false;
    }
  }

  setTab(tab: AppTab): void {
    this.activeTab = tab;
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  sendToSeverance(params: {
    baseGross: number;
    nonRemunerative: number;
    informalCash: number;
    art245Cap: number;
    regime: 'art245' | 'fondo_cese';
  }): void {
    this.transferredBaseGross = params.baseGross;
    this.transferredNonRemunerative = params.nonRemunerative;
    this.transferredInformalCash = params.informalCash;
    this.transferredCctCap = params.art245Cap;
    this.transferredRegime = params.regime;
    this.setTab('liquidacion');
  }

  addCustomConvention(rawJson: unknown): CctScale {
    const parsed = parseSingleCct(rawJson);
    const existingIdx = this.conventions.findIndex((c) => c.id === parsed.id);
    if (existingIdx >= 0) {
      this.conventions[existingIdx] = parsed;
    } else {
      this.conventions = [...this.conventions, parsed];
    }
    return parsed;
  }

  bumpHistory(): void {
    this.historyVersion += 1;
  }
}

export const appState = new AppState();
