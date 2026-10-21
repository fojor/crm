import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import App from '../App';

vi.mock('../api/client', () => ({
  fetchOrder: vi.fn().mockResolvedValue({
    id: 'k9x2w1',
    amount: 145000,
    description: 'Лляна сорочка Oversize (Беж, L)',
    status: 'DRAFT',
    shop: {
      id: 'linen_mood',
      username: 'linen_mood.ua',
      name: '@linen_mood.ua',
      avatarUrl: 'https://avatar.test/1.jpg',
    },
    customerName: null,
    customerPhone: null,
  }),
  submitPayment: vi.fn(),
  searchCities: vi.fn().mockResolvedValue([]),
  fetchWarehouses: vi.fn().mockResolvedValue([]),
}));

describe('Checkout App Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders order product info and empty recipient form fields by default', async () => {
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Лляна сорочка Oversize (Беж, L)')).toBeInTheDocument();
    });

    // Сума замовлення 1450 грн
    expect(screen.getAllByText(/1\s?450/i).length).toBeGreaterThan(0);

    // Поля форми одержувача мають бути порожніми за замовчуванням
    const nameInput = screen.getByPlaceholderText("Прізвище та ім'я одержувача") as HTMLInputElement;
    const phoneInput = screen.getByPlaceholderText('XX XXX XX XX') as HTMLInputElement;

    expect(nameInput.value).toBe('');
    expect(phoneInput.value).toBe('');
  });

  it('validates form on submit and displays error message when fields are empty', async () => {
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Лляна сорочка Oversize (Беж, L)')).toBeInTheDocument();
    });

    const submitBtn = screen.getByRole('button', { name: /Перейти до оплати/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(
        screen.getByText('Будь ласка, оберіть місто доставки зі списку')
      ).toBeInTheDocument();
    });
  });

  it('switches between full payment and cash on delivery (COD) without advance', async () => {
    const { fetchOrder } = await import('../api/client');
    vi.mocked(fetchOrder).mockResolvedValueOnce({
      id: 'k9x2w1',
      amount: 145000,
      description: 'Лляна сорочка Oversize (Беж, L)',
      status: 'DRAFT',
      allowFullPrepayment: true,
      allowCod: true,
      codAdvanceAmount: 0,
      paymentType: 'FULL',
      shop: {
        id: 'linen_mood',
        username: 'linen_mood.ua',
        name: '@linen_mood.ua',
        avatarUrl: 'https://avatar.test/1.jpg',
      },
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Спосіб оплати')).toBeInTheDocument();
    });

    expect(screen.getByText('Повна онлайн-оплата')).toBeInTheDocument();
    expect(screen.getByText('Доставка з післяплатою')).toBeInTheDocument();

    // Default button is full payment
    expect(screen.getByRole('button', { name: /Перейти до оплати 1\s?450/i })).toBeInTheDocument();

    // Select COD option
    const codOption = screen.getByText('Доставка з післяплатою');
    fireEvent.click(codOption);

    // Button changes to COD confirmation and no "0 грн аванс" is shown
    expect(screen.getByRole('button', { name: /Оформити замовлення з післяплатою/i })).toBeInTheDocument();
    expect(screen.getByText('До сплати при отриманні:')).toBeInTheDocument();
    expect(screen.queryByText(/0 грн аванс/i)).not.toBeInTheDocument();
  });

  it('displays advance payment breakdown when seller configures codAdvanceAmount > 0', async () => {
    const { fetchOrder } = await import('../api/client');
    vi.mocked(fetchOrder).mockResolvedValueOnce({
      id: 'k9x2w1',
      amount: 145000,
      description: 'Лляна сорочка Oversize (Беж, L)',
      status: 'DRAFT',
      allowFullPrepayment: true,
      allowCod: true,
      codAdvanceAmount: 200,
      paymentType: 'FULL',
      shop: {
        id: 'linen_mood',
        username: 'linen_mood.ua',
        name: '@linen_mood.ua',
        avatarUrl: 'https://avatar.test/1.jpg',
      },
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Спосіб оплати')).toBeInTheDocument();
    });

    // Select COD option
    const codOption = screen.getByText('Доставка з післяплатою');
    fireEvent.click(codOption);

    // Shows breakdown: advance 200, remaining 1 250
    expect(screen.getByText(/Аванс зараз: 200 грн • Решта 1 250 грн при отриманні/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Сплатити аванс 200 грн/i })).toBeInTheDocument();
  });
});
