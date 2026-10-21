export interface ShopDetails {
  id: string;
  username: string;
  name: string;
  avatarUrl: string;
}

export interface OrderDetails {
  id: string;
  amount: number; // in kopiykas
  description: string;
  status: 'DRAFT' | 'PROCESSING' | 'PAID' | 'FAILED';
  customerName?: string | null;
  customerPhone?: string | null;
  deliveryCityRef?: string | null;
  deliveryCityName?: string | null;
  deliveryWarehouseRef?: string | null;
  deliveryWarehouseNum?: string | null;
  ttnNumber?: string | null;
  paymentType?: 'FULL' | 'COD';
  advanceAmount?: number; // in kopiykas
  codAmount?: number; // in kopiykas
  allowFullPrepayment?: boolean;
  allowCod?: boolean;
  codAdvanceAmount?: number; // in UAH
  shop: ShopDetails;
}

export interface CityOption {
  ref: string;
  name: string;
  area: string;
  present: string;
}

export interface WarehouseOption {
  ref: string;
  name: string;
  number: string;
  type: 'branch' | 'postomat';
}
