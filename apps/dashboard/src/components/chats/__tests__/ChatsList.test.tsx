import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { ChatsList } from '../ChatsList';
import { Conversation } from '../../../types';

function chat(id: string, pauseReason?: Conversation['pauseReason']): Conversation {
  return {
    id,
    username: id,
    fullName: id,
    avatar: 'https://avatar.test/1.jpg',
    unread: 0,
    lastTime: '12:30',
    lastMessageText: `text ${id}`,
    isWithin24hWindow: true,
    ...(pauseReason !== undefined ? { pauseReason } : {}),
  };
}

const row = (id: string) => screen.getByText(`@${id}`).closest('[data-chat-id]') as HTMLElement;

describe('ChatsList — pause icon (SCR-02)', () => {
  const props = { activeChatId: null, onSelectChat: vi.fn(), onRefresh: vi.fn() };

  it('AC-16: a conversation paused by the Seller shows the seller pause icon with its reason', () => {
    render(<ChatsList {...props} conversations={[chat('paused_seller', 'seller')]} />);
    const r = within(row('paused_seller'));
    expect(r.getByRole('img', { name: 'Пауза: відповідає продавець' })).toBeInTheDocument();
    expect(r.getByText('Продавець')).toBeVisible();
  });

  it('AC-17: a conversation that needs a person shows a distinct icon', () => {
    render(<ChatsList {...props} conversations={[chat('paused_person', 'needs_person'), chat('paused_seller', 'seller')]} />);

    const person = within(row('paused_person'));
    const seller = within(row('paused_seller'));
    expect(person.getByRole('img', { name: 'Пауза: потрібна людина' })).toBeInTheDocument();
    expect(person.getByText('Людина')).toBeVisible();
    expect(person.queryByText('Продавець')).not.toBeInTheDocument();
    expect(seller.queryByText('Людина')).not.toBeInTheDocument();
  });

  it('no icon for a conversation that is not paused, or when the reason is absent (not available)', () => {
    render(<ChatsList {...props} conversations={[chat('active', null), chat('unavailable')]} />);
    expect(within(row('active')).queryByLabelText(/^Пауза/)).not.toBeInTheDocument();
    expect(within(row('unavailable')).queryByLabelText(/^Пауза/)).not.toBeInTheDocument();
  });
});
