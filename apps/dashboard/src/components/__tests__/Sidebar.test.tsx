import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Sidebar } from '../Sidebar';

describe('Sidebar Component', () => {
  const defaultProps = {
    currentTab: 'chats' as const,
    onTabChange: vi.fn(),
    unreadCount: 2,
    totalOrdersCount: 5,
    shopHandle: 'linen_mood.ua',
  };

  it('renders "Підключено" when monoConnected and npConnected are true', () => {
    render(<Sidebar {...defaultProps} monoConnected={true} npConnected={true} />);

    const connectedBadges = screen.getAllByText('Підключено');
    expect(connectedBadges).toHaveLength(2);
    expect(screen.queryByText('Не підключено')).not.toBeInTheDocument();
  });

  it('renders "Не підключено" when monoConnected and npConnected are false', () => {
    render(<Sidebar {...defaultProps} monoConnected={false} npConnected={false} />);

    const disconnectedBadges = screen.getAllByText('Не підключено');
    expect(disconnectedBadges).toHaveLength(2);
    expect(screen.queryByText('Підключено')).not.toBeInTheDocument();
  });

  it('renders correct mixed statuses', () => {
    render(<Sidebar {...defaultProps} monoConnected={true} npConnected={false} />);

    expect(screen.getByText('Підключено')).toBeInTheDocument();
    expect(screen.getByText('Не підключено')).toBeInTheDocument();
  });
});
