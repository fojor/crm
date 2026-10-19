import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { OrdersView } from '../OrdersView';
import { Order } from '../../../types';

describe('OrdersView Component', () => {
  const mockOrders: Order[] = [
    {
      id: 'ord_101',
      date: '19.10 12:00',
      item: 'Шовкова сукня',
      amount: 1500,
      customerName: 'Марія Іваненко',
      customerPhone: '+380501234567',
      city: 'Київ',
      warehouse: 'Відділення №12',
      status: 'PAID',
      ttn: '20450987654321',
    },
    {
      id: 'ord_102',
      date: '19.10 12:15',
      item: 'Базова футболка',
      amount: 600,
      customerName: 'Олег Сидоренко',
      customerPhone: '+380671112233',
      city: 'Львів',
      warehouse: 'Поштомат №55',
      status: 'DRAFT',
      ttn: null,
    },
  ];

  const defaultProps = {
    orders: mockOrders,
    currentFilter: 'ALL' as const,
    onFilterChange: vi.fn(),
    totalPaidAmount: 1500,
    paidCount: 1,
    draftCount: 1,
    totalCount: 2,
    onCopyText: vi.fn(),
    onPrintMarking: vi.fn(),
  };

  it('renders order list and summary statistics', () => {
    render(<OrdersView {...defaultProps} />);

    expect(screen.getByText('Журнал замовлень')).toBeInTheDocument();
    expect(screen.getByText('1 500 грн')).toBeInTheDocument();
    expect(screen.getByText('Всі (2)')).toBeInTheDocument();
    expect(screen.getByText('Оплачено / ТТН (1)')).toBeInTheDocument();
    expect(screen.getByText('Очікує оплати (1)')).toBeInTheDocument();

    // Перевірка рендерингу першого замовлення
    expect(screen.getByText('Шовкова сукня')).toBeInTheDocument();
    expect(screen.getByText('Марія Іваненко')).toBeInTheDocument();
    expect(screen.getByText('Оплачено • ТТН готова')).toBeInTheDocument();
    expect(screen.getByText('20450987654321')).toBeInTheDocument();

    // Перевірка другого замовлення
    expect(screen.getByText('Базова футболка')).toBeInTheDocument();
    expect(screen.getByText('Очікує оплати')).toBeInTheDocument();
  });

  it('triggers onFilterChange when filter buttons are clicked', () => {
    render(<OrdersView {...defaultProps} />);

    fireEvent.click(screen.getByText('Оплачено / ТТН (1)'));
    expect(defaultProps.onFilterChange).toHaveBeenCalledWith('PAID');

    fireEvent.click(screen.getByText('Очікує оплати (1)'));
    expect(defaultProps.onFilterChange).toHaveBeenCalledWith('DRAFT');
  });

  it('handles copying TTN and printing marking', () => {
    render(<OrdersView {...defaultProps} />);

    const copyBtn = screen.getByRole('button', { name: 'Копіювати' });
    fireEvent.click(copyBtn);
    expect(defaultProps.onCopyText).toHaveBeenCalledWith('20450987654321');

    const printBtn = screen.getByRole('button', { name: 'Друк маркування' });
    fireEvent.click(printBtn);
    expect(defaultProps.onPrintMarking).toHaveBeenCalledWith('20450987654321');
  });

  it('handles copying client checkout link for draft orders', () => {
    render(<OrdersView {...defaultProps} />);

    const copyLinkBtn = screen.getByRole('button', { name: 'Скопіювати лінк' });
    fireEvent.click(copyLinkBtn);
    expect(defaultProps.onCopyText).toHaveBeenCalledWith('pay.indirect.biz/ord_102');
  });

  it('renders empty message when no orders match', () => {
    render(<OrdersView {...defaultProps} orders={[]} />);

    expect(screen.getByText('Замовлень у цій категорії немає')).toBeInTheDocument();
  });
});
