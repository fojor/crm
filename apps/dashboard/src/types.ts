export type TabId = 'chats' | 'orders' | 'settings';

export type OrderStatusFilter = 'ALL' | 'PAID' | 'DRAFT';

export type OrderStatus = 'PAID' | 'DRAFT' | 'PROCESSING' | 'FAILED';

export interface Message {
  id: string;
  sender: 'seller' | 'customer' | 'ai';
  text: string;
  reaction?: string;
  time: string;
  type: 'text' | 'invoice';
  orderId?: string;
  amount?: number;
  item?: string;
  orderStatus?: 'DRAFT' | 'PAID' | 'PROCESSING' | 'FAILED';
}

export interface Conversation {
  id: string;
  username: string;
  fullName: string;
  avatar: string;
  unread: number;
  lastTime: string;
  lastMessageText: string;
  isWithin24hWindow: boolean;
  pauseReason?: 'seller' | 'needs_person' | null;
}

export interface Order {
  id: string;
  customerName: string;
  customerPhone: string;
  item: string;
  amount: number;
  status: 'PAID' | 'DRAFT' | 'PROCESSING' | 'FAILED';
  city: string;
  warehouse: string;
  ttn: string | null;
  fiscalReceiptUrl?: string | null;
  fiscalReceiptStatus?: 'NONE' | 'REGISTERED' | 'RETURNED' | 'FAILED';
  autoCreateTtn?: boolean;
  paymentType?: 'FULL' | 'COD';
  advanceAmount?: number;
  codAmount?: number;
  date: string;
}

export interface CityOption {
  ref: string;
  name: string;
  area: string;
  region?: string;
  present: string;
}

export interface WarehouseOption {
  ref: string;
  name: string;
  number: string;
  type: 'branch' | 'postomat';
}

export interface SellerSettings {
  igUsername: string;
  igConnected: boolean;
  monoConnected: boolean;
  monoTokenMasked: string;
  monoToken?: string;
  npConnected: boolean;
  npApiKeyMasked: string;
  npApiKey?: string;
  senderCity: string;
  senderCityRef?: string;
  senderWarehouse: string;
  senderWarehouseRef?: string;
  allowFullPrepayment: boolean;
  allowCod: boolean;
  codAdvanceAmount: number;
  checkboxEnabled?: boolean;
  checkboxConnected?: boolean;
  checkboxLicenseKeyMasked?: string;
  checkboxLicenseKey?: string;
  checkboxCashierLogin?: string;
  checkboxCashierPin?: string;
  checkboxCashierName?: string;
  hasCheckboxPin?: boolean;
}

export interface LinkedFile {
  status: 'readable' | 'not_linked';
  url: string | null;
  checkedAt: string | null;
}

export type LinkedFileField = 'termsDoc' | 'stockSheet';

export interface AutopilotCard {
  available: true;
  enabled: boolean;
  instagramConnected: boolean;
  termsDoc: LinkedFile;
  stockSheet: LinkedFile;
}

export type AutopilotCardState = AutopilotCard | { available: false };

export type AutopilotErrorCode =
  | 'auth.unauthorized'
  | 'request.invalid_body'
  | 'seller.not_found'
  | 'autopilot.not_available'
  | 'autopilot.instagram_disconnected'
  | 'autopilot.wrong_kind'
  | 'autopilot.not_shared'
  | 'autopilot.cannot_check';

export interface AutopilotErrorDetails {
  field?: LinkedFileField;
  expected?: 'google_doc' | 'google_sheet';
  reason?: 'rate_limited' | 'upstream_unavailable';
}
