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
});
