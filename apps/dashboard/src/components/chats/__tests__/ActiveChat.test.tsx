import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { ActiveChat } from '../ActiveChat';
import { Conversation, Message, Order } from '../../../types';

describe('ActiveChat Component', () => {
  const mockChat: Conversation = {
    id: 'conv_1',
    username: 'olena_k',
    fullName: 'Олена Коваль',
    avatar: 'https://avatar.test/1.jpg',
    unread: 0,
    lastTime: '12:30',
    lastMessageText: 'Привіт!',
    isWithin24hWindow: true,
  };

  const defaultProps = {
    chat: mockChat,
    messages: [] as Message[],
    orders: [] as Order[],
    onBack: vi.fn(),
    onSendMessage: vi.fn(),
    onCreateInvoice: vi.fn(),
    onSimulatePaid: vi.fn(),
    onCopyLink: vi.fn(),
    onReactMessage: vi.fn(),
    isMonoConfigured: true,
    isNpConfigured: true,
    onOpenSettings: vi.fn(),
  };

  it('renders chat header with user name and username', () => {
    render(<ActiveChat {...defaultProps} />);
    expect(screen.getByText('Олена Коваль')).toBeInTheDocument();
    expect(screen.getByText('@olena_k')).toBeInTheDocument();
  });

  it('renders normal text message without action buttons', () => {
    const messages: Message[] = [
      {
        id: 'msg_1',
        sender: 'customer',
        text: 'Добрий день, підкажіть наявність сорочки?',
        time: '12:30',
        type: 'text',
      },
    ];

    render(<ActiveChat {...defaultProps} messages={messages} />);
    expect(screen.getByText('Добрий день, підкажіть наявність сорочки?')).toBeInTheDocument();
    expect(screen.queryByText('Копіювати посилання')).not.toBeInTheDocument();
    expect(screen.queryByText('Підтвердити оплату вручну')).not.toBeInTheDocument();
  });

  it('renders invoice action buttons for invoice message with link', () => {
    const messages: Message[] = [
      {
        id: 'msg_inv_1',
        sender: 'seller',
        text: '💳 Рахунок на оплату: Сорочка (1200 грн)\n👉 Оформити доставку та сплатити: https://pay.indirect.biz/k9test1',
        time: '12:32',
        type: 'invoice',
        orderId: 'k9test1',
      },
    ];

    render(<ActiveChat {...defaultProps} messages={messages} />);
    expect(screen.getByText('Копіювати посилання')).toBeInTheDocument();
    expect(screen.getByText('Підтвердити оплату вручну')).toBeInTheDocument();

    // Перевірка копіювання посилання
    fireEvent.click(screen.getByText('Копіювати посилання'));
    expect(defaultProps.onCopyLink).toHaveBeenCalledWith('https://pay.indirect.biz/k9test1');

    // Перевірка ручного підтвердження оплати
    fireEvent.click(screen.getByText('Підтвердити оплату вручну'));
    expect(defaultProps.onSimulatePaid).toHaveBeenCalledWith('k9test1');
  });

  it('renders "Оплачено" badge instead of confirm button when order is paid', () => {
    const messages: Message[] = [
      {
        id: 'msg_inv_1',
        sender: 'seller',
        text: '💳 Рахунок на оплату: Сорочка (1200 грн)\n👉 Оформити доставку та сплатити: https://pay.indirect.biz/k9test1',
        time: '12:32',
        type: 'invoice',
        orderId: 'k9test1',
        orderStatus: 'PAID',
      },
    ];

    render(<ActiveChat {...defaultProps} messages={messages} />);
    expect(screen.getByText('Копіювати посилання')).toBeInTheDocument();
    expect(screen.getByText('Оплачено')).toBeInTheDocument();
    expect(screen.queryByText('Підтвердити оплату вручну')).not.toBeInTheDocument();
  });

  it('does NOT render invoice action buttons on payment confirmation messages', () => {
    const messages: Message[] = [
      {
        id: 'msg_paid_sell_k9test1',
        sender: 'seller',
        text: '🎉 Оплату отримано! Ми створили для вас ТТН Нової Пошти: 2045 1234 5678 90.',
        time: '12:35',
        type: 'text',
        orderId: 'k9test1',
      },
    ];

    render(<ActiveChat {...defaultProps} messages={messages} />);
    expect(
      screen.getByText('🎉 Оплату отримано! Ми створили для вас ТТН Нової Пошти: 2045 1234 5678 90.')
    ).toBeInTheDocument();
    expect(screen.queryByText('Копіювати посилання')).not.toBeInTheDocument();
    expect(screen.queryByText('Підтвердити оплату вручну')).not.toBeInTheDocument();
  });

  it('submits quick invoice for this chat', () => {
    render(<ActiveChat {...defaultProps} />);

    // Відкриваємо шторку швидкого рахунку
    fireEvent.click(screen.getByText('Створити рахунок'));

    expect(screen.getByText('Швидкий рахунок для цього клієнта')).toBeInTheDocument();

    // Заповнюємо поля
    const amountInput = screen.getByPlaceholderText('Сума (грн)');
    const descInput = screen.getByPlaceholderText('Назва речі (напр. Лляна сорочка M)');

    fireEvent.change(amountInput, { target: { value: '1450' } });
    fireEvent.change(descInput, { target: { value: 'Лляна сорочка' } });

    // Натискаємо кнопку відправки
    const submitBtn = screen.getByText('Надіслати лінк');
    fireEvent.click(submitBtn);

    expect(defaultProps.onCreateInvoice).toHaveBeenCalledWith(1450, 'Лляна сорочка', true);
  });

  describe('AC-15: AI label on bot-written messages (SCR-03)', () => {
    const thread: Message[] = [
      { id: 'm_c', sender: 'customer', text: 'Скільки коштує доставка?', time: '10:00', type: 'text' },
      { id: 'm_ai', sender: 'ai', text: 'Доставка Новою Поштою — за тарифами перевізника.', time: '10:01', type: 'text' },
      { id: 'm_s', sender: 'seller', text: 'Додам: відправляємо щодня.', time: '10:02', type: 'text' },
    ];

    function bubbleRow(text: string) {
      return screen.getByText(text).closest('[data-message-id]') as HTMLElement;
    }

    it('shows the AI label on an ai message, on the Shop side', () => {
      render(<ActiveChat {...defaultProps} messages={thread} />);

      const aiRow = bubbleRow('Доставка Новою Поштою — за тарифами перевізника.');
      expect(within(aiRow).getByText('ШІ')).toBeInTheDocument();
      expect(aiRow.className).toContain('justify-end');
    });

    it('shows no AI label on Seller or Customer messages', () => {
      render(<ActiveChat {...defaultProps} messages={thread} />);

      expect(within(bubbleRow('Додам: відправляємо щодня.')).queryByText('ШІ')).not.toBeInTheDocument();
      expect(within(bubbleRow('Скільки коштує доставка?')).queryByText('ШІ')).not.toBeInTheDocument();
      expect(screen.getAllByText('ШІ')).toHaveLength(1);
    });

    it('labels an ai message that arrives while the thread is open', () => {
      const { rerender } = render(<ActiveChat {...defaultProps} messages={thread.slice(0, 1)} />);
      expect(screen.queryByText('ШІ')).not.toBeInTheDocument();

      rerender(<ActiveChat {...defaultProps} messages={thread.slice(0, 2)} />);

      expect(within(bubbleRow('Доставка Новою Поштою — за тарифами перевізника.')).getByText('ШІ')).toBeInTheDocument();
    });
  });

  describe('AC-16 / AC-17: pause icon in the thread header (SCR-03)', () => {
    it('shows the reason a conversation is paused', () => {
      const { rerender } = render(<ActiveChat {...defaultProps} chat={{ ...mockChat, pauseReason: 'seller' }} />);
      expect(screen.getByRole('img', { name: 'Пауза: відповідає продавець' })).toBeInTheDocument();
      expect(screen.getByText('Пауза: продавець')).toBeVisible();

      rerender(<ActiveChat {...defaultProps} chat={{ ...mockChat, pauseReason: 'needs_person' }} />);
      expect(screen.getByRole('img', { name: 'Пауза: потрібна людина' })).toBeInTheDocument();
      expect(screen.getByText('Потрібна людина')).toBeVisible();
    });

    it('no icon when not paused or when the reason is absent', () => {
      const { rerender } = render(<ActiveChat {...defaultProps} chat={{ ...mockChat, pauseReason: null }} />);
      expect(screen.queryByLabelText(/^Пауза/)).not.toBeInTheDocument();

      rerender(<ActiveChat {...defaultProps} />);
      expect(screen.queryByLabelText(/^Пауза/)).not.toBeInTheDocument();
    });
  });
});

