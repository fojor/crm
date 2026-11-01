import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AutopilotCard as AutopilotCardData, LinkedFile } from '../../../types';

const { getAutopilotCard, setAutopilotEnabled, AutopilotApiError } = vi.hoisted(() => {
  class AutopilotApiError extends Error {
    constructor(message: string, public status: number, public code?: string, public details?: any) {
      super(message);
    }
  }
  return { getAutopilotCard: vi.fn(), setAutopilotEnabled: vi.fn(), AutopilotApiError };
});

vi.mock('../../../api/client', () => ({
  getAutopilotCard,
  setAutopilotEnabled,
  saveLinkedFile: vi.fn(),
  removeLinkedFile: vi.fn(),
  AutopilotApiError,
  searchCities: vi.fn().mockResolvedValue([]),
  fetchWarehouses: vi.fn().mockResolvedValue([]),
  resolveNpSenderProfile: vi.fn().mockResolvedValue({ success: false }),
  validateMonoToken: vi.fn().mockResolvedValue({ valid: true, maskedPan: [] }),
  validateCheckboxCredentials: vi.fn().mockResolvedValue({ success: true }),
  deleteSellerAccount: vi.fn().mockResolvedValue({ success: true }),
}));

import { AutopilotCard } from '../AutopilotCard';
import { SettingsView } from '../SettingsView';

const READABLE: LinkedFile = { status: 'readable', url: 'https://docs.google.com/document/d/d1/edit', checkedAt: '2026-10-31T10:15:00.000Z' };
const NOT_LINKED: LinkedFile = { status: 'not_linked', url: null, checkedAt: null };

function card(overrides: Partial<AutopilotCardData> = {}): AutopilotCardData {
  return { available: true, enabled: false, instagramConnected: true, termsDoc: READABLE, stockSheet: READABLE, ...overrides };
}

const TERMS_WARNING = /без документа умов питання про доставку та повернення/i;
const STOCK_WARNING = /без таблиці залишків питання про наявність і ціни/i;
const IG_WARNING = /instagram-акаунт відключено/i;

describe('AutopilotCard (SCR-01)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('AC-07: renders nothing — not even a heading — when Autopilot is not available', async () => {
    getAutopilotCard.mockResolvedValue({ available: false });
    const { container } = render(<AutopilotCard />);

    await waitFor(() => expect(getAutopilotCard).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByText(/автопілот/i)).not.toBeInTheDocument();
  });

  it('renders nothing when the card cannot be loaded', async () => {
    getAutopilotCard.mockRejectedValue(new Error('network'));
    const { container } = render(<AutopilotCard />);

    await waitFor(() => expect(getAutopilotCard).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });

  it('shows the switch off when Autopilot is off', async () => {
    getAutopilotCard.mockResolvedValue(card({ enabled: false }));
    render(<AutopilotCard />);

    const toggle = await screen.findByRole('checkbox', { name: /автопілот/i });
    expect(toggle).not.toBeChecked();
  });

  it('AC-01: turning it on saves through its own call and shows it on', async () => {
    getAutopilotCard.mockResolvedValue(card({ enabled: false }));
    setAutopilotEnabled.mockResolvedValue(card({ enabled: true }));
    render(<AutopilotCard />);

    fireEvent.click(await screen.findByRole('checkbox', { name: /автопілот/i }));

    await waitFor(() => expect(setAutopilotEnabled).toHaveBeenCalledWith(true));
    await waitFor(() => expect(screen.getByRole('checkbox', { name: /автопілот/i })).toBeChecked());
  });

  it('AC-02: turning it off saves and shows it off', async () => {
    getAutopilotCard.mockResolvedValue(card({ enabled: true }));
    setAutopilotEnabled.mockResolvedValue(card({ enabled: false }));
    render(<AutopilotCard />);

    const toggle = await screen.findByRole('checkbox', { name: /автопілот/i });
    expect(toggle).toBeChecked();
    fireEvent.click(toggle);

    await waitFor(() => expect(setAutopilotEnabled).toHaveBeenCalledWith(false));
    await waitFor(() => expect(screen.getByRole('checkbox', { name: /автопілот/i })).not.toBeChecked());
  });

  it('AC-05: a refused turn-on keeps the switch off and shows the server message', async () => {
    getAutopilotCard.mockResolvedValue(card({ enabled: false, instagramConnected: false }));
    setAutopilotEnabled.mockRejectedValue(
      new AutopilotApiError('Спочатку підключіть Instagram-акаунт', 409, 'autopilot.instagram_disconnected'),
    );
    render(<AutopilotCard />);

    fireEvent.click(await screen.findByRole('checkbox', { name: /автопілот/i }));

    expect(await screen.findByText('Спочатку підключіть Instagram-акаунт')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /автопілот/i })).not.toBeChecked();
  });

  it('AC-07: a 403 not_available on save shows the server message', async () => {
    getAutopilotCard.mockResolvedValue(card({ enabled: false }));
    setAutopilotEnabled.mockRejectedValue(
      new AutopilotApiError('Автопілот недоступний для цього магазину', 403, 'autopilot.not_available'),
    );
    render(<AutopilotCard />);

    fireEvent.click(await screen.findByRole('checkbox', { name: /автопілот/i }));

    expect(await screen.findByText('Автопілот недоступний для цього магазину')).toBeInTheDocument();
  });

  it('AC-08: while on, shows a warning for each missing file', async () => {
    getAutopilotCard.mockResolvedValue(card({ enabled: true, termsDoc: NOT_LINKED, stockSheet: NOT_LINKED }));
    render(<AutopilotCard />);

    expect(await screen.findByText(TERMS_WARNING)).toBeInTheDocument();
    expect(screen.getByText(STOCK_WARNING)).toBeInTheDocument();
  });

  it('AC-08: only the missing file is warned about', async () => {
    getAutopilotCard.mockResolvedValue(card({ enabled: true, termsDoc: READABLE, stockSheet: NOT_LINKED }));
    render(<AutopilotCard />);

    expect(await screen.findByText(STOCK_WARNING)).toBeInTheDocument();
    expect(screen.queryByText(TERMS_WARNING)).not.toBeInTheDocument();
  });

  it('AC-08: no file warnings while Autopilot is off', async () => {
    getAutopilotCard.mockResolvedValue(card({ enabled: false, termsDoc: NOT_LINKED, stockSheet: NOT_LINKED }));
    render(<AutopilotCard />);

    await screen.findByRole('checkbox', { name: /автопілот/i });
    expect(screen.queryByText(TERMS_WARNING)).not.toBeInTheDocument();
    expect(screen.queryByText(STOCK_WARNING)).not.toBeInTheDocument();
  });

  it('AC-05b: on with Instagram disconnected warns that the bot is silent, switch stays on', async () => {
    getAutopilotCard.mockResolvedValue(card({ enabled: true, instagramConnected: false }));
    render(<AutopilotCard />);

    expect(await screen.findByText(IG_WARNING)).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /автопілот/i })).toBeChecked();
  });

  it('AC-05b: no Instagram warning while off or while connected', async () => {
    getAutopilotCard.mockResolvedValue(card({ enabled: false, instagramConnected: false }));
    const { unmount } = render(<AutopilotCard />);
    await screen.findByRole('checkbox', { name: /автопілот/i });
    expect(screen.queryByText(IG_WARNING)).not.toBeInTheDocument();
    unmount();

    getAutopilotCard.mockResolvedValue(card({ enabled: true, instagramConnected: true }));
    render(<AutopilotCard />);
    await screen.findByRole('checkbox', { name: /автопілот/i });
    expect(screen.queryByText(IG_WARNING)).not.toBeInTheDocument();
  });
});

describe('AC-18: the Autopilot card saves independently of the settings form', () => {
  const settings = {
    monoTokenMasked: '',
    npApiKeyMasked: '',
    senderCity: '',
    senderWarehouse: '',
    monoConnected: false,
    npConnected: false,
    igConnected: true,
    igUsername: 'shop_brand',
    allowFullPrepayment: true,
    allowCod: false,
    codAdvanceAmount: 0,
  };

  beforeEach(() => vi.clearAllMocks());

  it('is rendered on the settings page outside the settings <form>', async () => {
    getAutopilotCard.mockResolvedValue(card());
    render(<SettingsView settings={settings} onSave={vi.fn()} />);

    const toggle = await screen.findByRole('checkbox', { name: /автопілот/i });
    expect(toggle.closest('form')).toBeNull();
  });

  it('toggling Autopilot does not submit the settings form, and the form submit does not touch Autopilot', async () => {
    const onSave = vi.fn();
    getAutopilotCard.mockResolvedValue(card({ enabled: false }));
    setAutopilotEnabled.mockResolvedValue(card({ enabled: true }));
    const { container } = render(<SettingsView settings={settings} onSave={onSave} />);

    fireEvent.click(await screen.findByRole('checkbox', { name: /автопілот/i }));
    await waitFor(() => expect(setAutopilotEnabled).toHaveBeenCalledTimes(1));
    expect(onSave).not.toHaveBeenCalled();

    fireEvent.submit(container.querySelector('form')!);
    expect(setAutopilotEnabled).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('checkbox', { name: /автопілот/i })).toBeChecked();
  });
});
