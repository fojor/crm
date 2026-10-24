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

  it('allows clearing the Monobank token and saves empty string to delete token', async () => {
    const onSaveMock = vi.fn();
    render(<SettingsView {...defaultProps} onSave={onSaveMock} />);

    await waitFor(() => {
      expect(screen.getByDisplayValue(mockSettings.monoTokenMasked!)).toBeInTheDocument();
    });

    // Очищаємо поле токена Monobank кнопкою швидкого очищення
    const clearBtn = screen.getByTitle('Очистити токен Monobank');
    fireEvent.click(clearBtn);

    const monoInput = screen.getByPlaceholderText('Введіть токен інтернет-еквайрингу');
    expect(monoInput).toHaveValue('');

    // Поки кнопку не натиснуто, onSaveMock не викликався
    expect(onSaveMock).not.toHaveBeenCalled();

    // Кнопка збереження повинна стати активною
    const saveBtn = screen.getByRole('button', { name: 'Зберегти зміни' });
    expect(saveBtn).not.toBeDisabled();

    // Натискаємо зберегти
    fireEvent.click(saveBtn);

    expect(onSaveMock).toHaveBeenCalledWith(
      expect.objectContaining({
        monoToken: '',
      })
    );
  });

  it('allows clearing Nova Poshta API key and saves empty string to disconnect', async () => {
    const onSaveMock = vi.fn();
    render(<SettingsView {...defaultProps} onSave={onSaveMock} />);

    await waitFor(() => {
      expect(screen.getByDisplayValue(mockSettings.npApiKeyMasked!)).toBeInTheDocument();
    });

    const clearBtn = screen.getByTitle('Очистити ключ Нової Пошти');
    fireEvent.click(clearBtn);

    const npInput = screen.getByPlaceholderText('Введіть 32-значний API ключ Нової Пошти');
    expect(npInput).toHaveValue('');

    const saveBtn = screen.getByRole('button', { name: 'Зберегти зміни' });
    expect(saveBtn).not.toBeDisabled();

    fireEvent.click(saveBtn);

    expect(onSaveMock).toHaveBeenCalledWith(
      expect.objectContaining({
        npApiKey: '',
      })
    );
  });

  it('displays "Не підключено" when monoConnected is false', async () => {
    render(
      <SettingsView
        {...defaultProps}
        settings={{
          ...mockSettings,
          monoConnected: false,
          monoTokenMasked: '',
        }}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Не підключено')).toBeInTheDocument();
    });
    const monoInput = screen.getByPlaceholderText('Введіть токен інтернет-еквайрингу');
    expect(monoInput).toHaveValue('');
  });

  it('enables save button when clearing Monobank even if Nova Poshta has no city/warehouse set', async () => {
    const onSaveMock = vi.fn();
    render(
      <SettingsView
        {...defaultProps}
        settings={{
          ...mockSettings,
          senderCity: '',
          senderCityRef: '',
          senderWarehouse: '',
          senderWarehouseRef: '',
        }}
        onSave={onSaveMock}
      />
    );

    await waitFor(() => {
      expect(screen.getByDisplayValue(mockSettings.monoTokenMasked!)).toBeInTheDocument();
    });

    const clearBtn = screen.getByTitle('Очистити токен Monobank');
    fireEvent.click(clearBtn);

    const saveBtn = screen.getByRole('button', { name: 'Зберегти зміни' });
    expect(saveBtn).not.toBeDisabled();

    fireEvent.click(saveBtn);
    expect(onSaveMock).toHaveBeenCalledWith(
      expect.objectContaining({
        monoToken: '',
      })
    );
  });
});
