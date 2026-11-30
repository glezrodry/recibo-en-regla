import Dexie, { type Table } from 'dexie';

export interface SavedRecord {
  id?: number;
  createdAt: string;
  kind: 'recibo' | 'liquidacion';
  title: string;
  subtitle: string;
  primaryAmount: number;
  secondaryAmount: number;
  statusLabel: string;
  detailsSummary: string;
}

class ReciboEnReglaDB extends Dexie {
  records!: Table<SavedRecord, number>;

  constructor() {
    super('recibo-en-regla-db');
    this.version(1).stores({
      records: '++id, createdAt, kind',
    });
  }
}

const db = new ReciboEnReglaDB();

export async function saveHistoryRecord(record: Omit<SavedRecord, 'id'>): Promise<number> {
  return db.records.add(record);
}

export async function listHistoryRecords(): Promise<SavedRecord[]> {
  return db.records.orderBy('createdAt').reverse().toArray();
}

export async function deleteHistoryRecord(id: number): Promise<void> {
  await db.records.delete(id);
}

export async function clearAllHistoryRecords(): Promise<void> {
  await db.records.clear();
}
