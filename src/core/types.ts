export type Kind = 'credit' | 'payment';

export interface Customer {
  id: string;
  name: string;
  phone: string;
  /** small JPEG data URL, optional */
  photo?: string;
  createdAt: number;
}

export interface Entry {
  id: string;
  customerId: string;
  kind: Kind;
  /** integer paisa, always > 0 */
  paisa: number;
  note: string;
  /** when it happened (ms) */
  at: number;
  /** when it was written into the book (ms) */
  createdAt: number;
  /** set when struck out; the row is never removed */
  voidedAt?: number;
  voidReason?: 'undo' | 'edit';
  /** for an edited entry: the id of the row it replaced */
  editOf?: string;
}

export interface Settings {
  lang: 'ne' | 'en';
  bigText: boolean;
  shopName: string;
  /** her own eSewa/Khalti/Fonepay QR photo, stored as data URL, never parsed */
  qrImage?: string;
  qrLabel?: string;
  remindDays: number;
  lastBackupAt?: number;
  /** customerId -> when she last sent a reminder */
  remindedAt?: Record<string, number>;
}

export const DEFAULT_SETTINGS: Settings = {
  lang: 'ne',
  bigText: false,
  shopName: '',
  remindDays: 30,
};
