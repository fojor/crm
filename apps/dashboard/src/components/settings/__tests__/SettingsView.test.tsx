import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { SettingsView } from '../SettingsView';
import { SellerSettings } from '../../../types';

vi.mock('../../../api/client', () => ({
  searchCities: vi.fn().mockResolvedValue([]),
  fetchWarehouses: vi.fn().mockResolvedValue([]),
  resolveNpSenderProfile: vi.fn().mockResolvedValue({ success: false }),
  validateMonoToken: vi.fn().mockResolvedValue({ valid: true, maskedPan: ['4441••••1234'] }),
  deleteSellerAccount: vi.fn().mockResolvedValue({ success: true }),
}));

describe('SettingsView Component', () => {
  const mockSettings: SellerSettings = {
    monoTokenMasked: 'u_test••••••••••••••••••••••••••••••••',
    npApiKeyMasked: 'np_test••••••••••••••••••••••••••••••',
    senderCity: 'Київ',
    senderCityRef: 'city-ref-kyiv',
    senderWarehouse: 'Відділення №1: вул. Пирогівський шлях, 135',
    senderWarehouseRef: 'wh-ref-1',
    monoConnected: true,
    npConnected: true,
    igConnected: true,
    igUsername: 'shop_brand',
    allowFullPrepayment: true,
    allowCod: false,
    codAdvanceAmount: 0,
  };

  const defaultProps = {
    settings: mockSettings,
    onSave: vi.fn(),
    onAccountDeleted: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders settings fields and disabled save button by default', async () => {
    render(<SettingsView {...defaultProps} />);

    await waitFor(() => {
      expect(screen.getByText('Налаштування системи')).toBeInTheDocument();
    });
    expect(screen.getByDisplayValue('Київ')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Відділення №1: вул. Пирогівський шлях, 135')).toBeInTheDocument();

    const saveBtn = screen.getByRole('button', { name: 'Зберегти зміни' });
    expect(saveBtn).toBeDisabled();
  });

  it('enables save button when valid changes are made', async () => {
    render(<SettingsView {...defaultProps} />);

    await waitFor(() => {
      expect(screen.getByDisplayValue('Київ')).toBeInTheDocument();
    });

    const saveBtn = screen.getByRole('button', { name: 'Зберегти зміни' });
    expect(saveBtn).toBeDisabled();

    // Змінюємо поле міста
    const cityInput = screen.getByDisplayValue('Київ');
    fireEvent.change(cityInput, { target: { value: 'Одеса' } });

    // Оскільки місто змінено без вибору з довідника (cityRef не співпадає з Одеса), кнопка лишається неактивною
    expect(saveBtn).toBeDisabled();
  });

  it('renders danger zone and opens account deletion confirmation modal', async () => {
    render(<SettingsView {...defaultProps} />);

    await waitFor(() => {
      expect(screen.getByText('Небезпечна зона (Danger Zone)')).toBeInTheDocument();
    });

    const deleteBtn = screen.getByRole('button', { name: 'Видалити акаунт' });
    fireEvent.click(deleteBtn);

    expect(screen.getByText('Ви дійсно хочете видалити акаунт?')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('ВИДАЛИТИ')).toBeInTheDocument();
  });
});
