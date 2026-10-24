export type OrderStatus = 'DRAFT' | 'PROCESSING' | 'PAID' | 'FAILED';

export type FiscalReceiptStatus = 'NONE' | 'REGISTERED' | 'RETURNED' | 'FAILED';

export type MessageSenderType = 'CUSTOMER' | 'SELLER' | 'SYSTEM' | 'AI_AGENT';

export interface OrderItemMetadata {
  sku?: string;
  size?: string;
  color?: string;
  weightKg?: number;
  [key: string]: unknown;
}

export interface NovaPoshtaCity {
  Ref: string;
  Description: string;
  AreaDescription?: string;
}

export interface NovaPoshtaWarehouse {
  Ref: string;
  Description: string;
  Number: string;
  TypeOfWarehouse: string;
}

export interface CreateQuickLinkInput {
  amount: number; // in UAH
  description: string;
  conversationId?: string;
  igRecipientId: string;
}

export interface PublicCheckoutData {
  id: string;
  amount: number; // in UAH
  description: string | null;
  shopName: string;
  status: OrderStatus;
}
