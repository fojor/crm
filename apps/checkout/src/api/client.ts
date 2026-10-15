import { OrderDetails, CityOption, WarehouseOption } from '../types';
import { CheckoutFormInput } from '@crm/validation';

const API_BASE = '/api';

export async function fetchOrder(orderId: string): Promise<OrderDetails> {
  const res = await fetch(`${API_BASE}/checkout/${orderId}`);
  if (!res.ok) {
    throw new Error('Не вдалося завантажити дані замовлення');
  }
  return res.json();
}

export async function searchCities(query: string): Promise<CityOption[]> {
  const cleanQuery = query.trim();
  if (cleanQuery.length < 2) return [];

  const res = await fetch(`${API_BASE}/delivery/novaposhta/cities?query=${encodeURIComponent(cleanQuery)}`);
  if (!res.ok) {
    return [];
  }
  const json = await res.json();
  return json.data || [];
}

export async function fetchWarehouses(
  cityRef: string,
  type?: 'branch' | 'postomat' | 'all',
  search?: string
): Promise<WarehouseOption[]> {
  if (!cityRef) return [];

  const params = new URLSearchParams({ cityRef });
  if (type && type !== 'all') {
    params.set('type', type);
  }
  if (search && search.trim()) {
    params.set('search', search.trim());
  }

  const res = await fetch(`${API_BASE}/delivery/novaposhta/warehouses?${params.toString()}`);
  if (!res.ok) {
    return [];
  }
  const json = await res.json();
  return json.data || [];
}

export async function submitPayment(
  orderId: string,
  formData: CheckoutFormInput
): Promise<{ paymentUrl?: string; invoiceId?: string; status?: string; ttnNumber?: string }> {
  const res = await fetch(`${API_BASE}/checkout/${orderId}/pay`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(formData),
  });

  const json = await res.json();
  if (!res.ok) {
    throw new Error(json.message || 'Помилка ініціалізації платежу');
  }

  return json;
}
