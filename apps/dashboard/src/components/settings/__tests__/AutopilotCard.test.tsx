import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { AutopilotCard as AutopilotCardData, LinkedFile } from '../../../types';

const { getAutopilotCard, setAutopilotEnabled, saveLinkedFile, removeLinkedFile, AutopilotApiError } = vi.hoisted(() => {
  class AutopilotApiError extends Error {
    constructor(message: string, public status: number, public code?: string, public details?: any) {
      super(message);
    }
  }
  return {
    getAutopilotCard: vi.fn(),
    setAutopilotEnabled: vi.fn(),
    saveLinkedFile: vi.fn(),
    removeLinkedFile: vi.fn(),
    AutopilotApiError,
  };
});

vi.mock('../../../api/client', () => ({
  getAutopilotCard,
  setAutopilotEnabled,
  saveLinkedFile,
  removeLinkedFile,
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

  it('Q4: a 403 not_available on load hides the card like available:false', async () => {
    getAutopilotCard.mockRejectedValue(
      new AutopilotApiError('Автопілот недоступний для цього магазину', 403, 'autopilot.not_available'),
    );
    const { container } = render(<AutopilotCard />);

    await waitFor(() => expect(getAutopilotCard).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });

  it.each([
    ['a network error', () => new AutopilotApiError('Немає зв’язку з сервером. Спробуйте ще раз', 0)],
    ['a 5xx', () => new AutopilotApiError('Внутрішня помилка', 503)],
  ])('Q4: %s on load shows an error inside the card with a retry that reloads it', async (_name, makeError) => {
    getAutopilotCard.mockRejectedValueOnce(makeError());
    render(<AutopilotCard />);

    const retry = await screen.findByRole('button', { name: /спробувати ще раз/i });
    expect(screen.getByTestId('autopilot-card')).toContainElement(retry);
    expect(screen.queryByRole('checkbox', { name: /автопілот/i })).not.toBeInTheDocument();

    getAutopilotCard.mockResolvedValueOnce(card({ enabled: false }));
    fireEvent.click(retry);

    await waitFor(() => expect(getAutopilotCard).toHaveBeenCalledTimes(2));
    expect(await screen.findByRole('checkbox', { name: /автопілот/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /спробувати ще раз/i })).not.toBeInTheDocument();
  });

  it.each([
    ['a 502 with the client save fallback', () => new AutopilotApiError('Не вдалося зберегти Автопілот', 502)],
    ['a 500 with raw server text', () => new AutopilotApiError('Internal Server Error', 500)],
  ])('R2-Q2: %s on load shows the load text, never the save or server text', async (_name, makeError) => {
    getAutopilotCard.mockRejectedValueOnce(makeError());
    render(<AutopilotCard />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Не вдалося завантажити Автопілот');
    expect(screen.queryByText(/зберегти|Internal Server Error/)).not.toBeInTheDocument();
  });

  it('R2-Q2: a network error on load keeps the connection text', async () => {
    getAutopilotCard.mockRejectedValueOnce(new AutopilotApiError('Немає зв’язку з сервером. Спробуйте ще раз', 0));
    render(<AutopilotCard />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Немає зв’язку з сервером. Спробуйте ще раз');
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
    expect(screen.getByRole('alert')).toHaveTextContent('Спочатку підключіть Instagram-акаунт');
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

  const fullSettings = {
    ...settings,
    monoTokenMasked: 'u_test••••••••••••••••••••••••••••••••',
    npApiKeyMasked: 'np_test••••••••••••••••••••••••••••••',
    senderCity: 'Київ',
    senderCityRef: 'city-ref-kyiv',
    senderWarehouse: 'Відділення №1',
    senderWarehouseRef: 'wh-ref-1',
    monoConnected: true,
    npConnected: true,
  };

  it('another card failing its check does not undo the Autopilot switch or its link status', async () => {
    const onSave = vi.fn();
    getAutopilotCard.mockResolvedValue(card({ enabled: false }));
    setAutopilotEnabled.mockResolvedValue(card({ enabled: true }));
    const { container } = render(<SettingsView settings={fullSettings} onSave={onSave} />);

    fireEvent.click(await screen.findByRole('checkbox', { name: /автопілот/i }));
    await waitFor(() => expect(screen.getByRole('checkbox', { name: /автопілот/i })).toBeChecked());

    // Nova Poshta city typed without picking it from the directory -> the settings card fails its check
    fireEvent.change(screen.getByDisplayValue('Київ'), { target: { value: 'Одеса' } });
    expect(screen.getByRole('button', { name: 'Зберегти зміни' })).toBeDisabled();
    fireEvent.submit(container.querySelector('form')!);

    expect(onSave).not.toHaveBeenCalled();
    expect(setAutopilotEnabled).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('checkbox', { name: /автопілот/i })).toBeChecked();
    expect(within(screen.getByTestId('terms-doc-field')).getByText(/читається/i)).toBeInTheDocument();
    expect(within(screen.getByTestId('stock-sheet-field')).getByText(/читається/i)).toBeInTheDocument();
  });

  it('another card save rejecting does not undo the Autopilot switch or its link status', async () => {
    const onSave = vi.fn(() => {
      const failed = Promise.reject(new Error('save failed'));
      failed.catch(() => {});
      return failed;
    });
    getAutopilotCard.mockResolvedValue(card({ enabled: false }));
    setAutopilotEnabled.mockResolvedValue(card({ enabled: true }));
    render(<SettingsView settings={fullSettings} onSave={onSave} />);

    fireEvent.click(await screen.findByRole('checkbox', { name: /автопілот/i }));
    await waitFor(() => expect(screen.getByRole('checkbox', { name: /автопілот/i })).toBeChecked());

    fireEvent.click(screen.getByTitle('Очистити токен Monobank'));
    fireEvent.click(screen.getByRole('button', { name: 'Зберегти зміни' }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    await Promise.resolve();

    expect(setAutopilotEnabled).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('checkbox', { name: /автопілот/i })).toBeChecked();
    expect(within(screen.getByTestId('terms-doc-field')).getByText(/читається/i)).toBeInTheDocument();
    expect(within(screen.getByTestId('stock-sheet-field')).getByText(/читається/i)).toBeInTheDocument();
  });

  it('an Autopilot link check failing does not block the settings form save, and its error stays in the card', async () => {
    const onSave = vi.fn();
    getAutopilotCard.mockResolvedValue(card({ enabled: true }));
    saveLinkedFile.mockRejectedValue(new AutopilotApiError('x', 422, 'autopilot.not_shared', { field: 'termsDoc' }));
    const { container } = render(<SettingsView settings={fullSettings} onSave={onSave} />);

    const terms = (await screen.findByLabelText('Документ умов (Google Документ)')) as HTMLInputElement;
    fireEvent.change(terms, { target: { value: 'https://docs.google.com/document/d/newDoc/edit' } });
    fireEvent.click(screen.getByRole('button', { name: 'Зберегти посилання' }));
    const termsBox = screen.getByTestId('terms-doc-field');
    expect(await within(termsBox).findByText(/усі, хто має посилання — читач/i)).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTitle('Очистити токен Monobank'));
    fireEvent.click(screen.getByRole('button', { name: 'Зберегти зміни' }));

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ monoToken: '' }));
    const form = container.querySelector('form')!;
    expect(within(form).queryByText(/усі, хто має посилання — читач/i)).not.toBeInTheDocument();
    expect(within(termsBox).getByText(/усі, хто має посилання — читач/i)).toBeInTheDocument();
  });
});

describe('AutopilotCard — Terms Doc and Stock Sheet links (US-02, US-03, US-04)', () => {
  const NEW_DOC = 'https://docs.google.com/document/d/newDoc/edit';
  const SHEET = 'https://docs.google.com/spreadsheets/d/sheet1/edit#gid=0';
  const termsInput = () => screen.getByLabelText('Документ умов (Google Документ)') as HTMLInputElement;
  const stockInput = () => screen.getByLabelText('Таблиця залишків (Google Таблиця)') as HTMLInputElement;
  const saveLinks = () => screen.getByRole('button', { name: 'Зберегти посилання' });
  const fieldBox = (testId: string) => screen.getByTestId(testId);

  beforeEach(() => {
    vi.clearAllMocks();
    getAutopilotCard.mockResolvedValue(card({ enabled: true, termsDoc: READABLE, stockSheet: NOT_LINKED }));
  });

  it('shows each field with its Link status: readable with the check time, or not linked', async () => {
    render(<AutopilotCard />);

    await screen.findByLabelText('Документ умов (Google Документ)');
    expect(termsInput().value).toBe(READABLE.url);
    expect(stockInput().value).toBe('');
    expect(within(fieldBox('terms-doc-field')).getByText(/читається/i)).toBeInTheDocument();
    expect(within(fieldBox('terms-doc-field')).getByText(/31\.10/)).toBeInTheDocument();
    expect(within(fieldBox('stock-sheet-field')).getByText(/не підключено/i)).toBeInTheDocument();
  });

  it('spec §6.1: tells the Seller that anyone with the link can open the file', async () => {
    render(<AutopilotCard />);
    expect(await screen.findByText(/кожен, хто має посилання/i)).toBeInTheDocument();
  });

  it('AC-13: nothing changed → Save is disabled and no file request is sent', async () => {
    render(<AutopilotCard />);
    await screen.findByLabelText('Документ умов (Google Документ)');

    expect(saveLinks()).toBeDisabled();
    fireEvent.click(saveLinks());
    expect(saveLinkedFile).not.toHaveBeenCalled();
    expect(removeLinkedFile).not.toHaveBeenCalled();
  });

  it('AC-10: saving a changed Stock Sheet sends only that field and shows it readable', async () => {
    saveLinkedFile.mockResolvedValue(
      card({ enabled: true, termsDoc: READABLE, stockSheet: { status: 'readable', url: SHEET, checkedAt: '2026-11-01T09:30:00.000Z' } }),
    );
    render(<AutopilotCard />);
    await screen.findByLabelText('Таблиця залишків (Google Таблиця)');

    fireEvent.change(stockInput(), { target: { value: SHEET } });
    fireEvent.click(saveLinks());

    await waitFor(() => expect(saveLinkedFile).toHaveBeenCalledWith('stockSheet', SHEET));
    expect(saveLinkedFile).toHaveBeenCalledTimes(1);
    expect(setAutopilotEnabled).not.toHaveBeenCalled();
    await waitFor(() => expect(within(fieldBox('stock-sheet-field')).getByText(/читається/i)).toBeInTheDocument());
  });

  it('AC-14: clearing a linked field removes it → not linked, plus the AC-08 warning while on', async () => {
    removeLinkedFile.mockResolvedValue(card({ enabled: true, termsDoc: NOT_LINKED, stockSheet: NOT_LINKED }));
    render(<AutopilotCard />);
    await screen.findByLabelText('Документ умов (Google Документ)');

    fireEvent.change(termsInput(), { target: { value: '' } });
    fireEvent.click(saveLinks());

    await waitFor(() => expect(removeLinkedFile).toHaveBeenCalledWith('termsDoc'));
    expect(saveLinkedFile).not.toHaveBeenCalled();
    await waitFor(() => expect(within(fieldBox('terms-doc-field')).getByText(/не підключено/i)).toBeInTheDocument());
    expect(screen.getByText(TERMS_WARNING)).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /автопілот/i })).toBeChecked();
  });

  it('AC-12: wrong kind → the expected kind under that field; typed value kept, Save enabled, status line unchanged', async () => {
    saveLinkedFile.mockRejectedValue(
      new AutopilotApiError('Це поле приймає посилання на Google Документ', 400, 'autopilot.wrong_kind', {
        field: 'termsDoc',
        expected: 'google_doc',
      }),
    );
    render(<AutopilotCard />);
    await screen.findByLabelText('Документ умов (Google Документ)');

    fireEvent.change(termsInput(), { target: { value: SHEET } });
    fireEvent.click(saveLinks());

    expect(await within(fieldBox('terms-doc-field')).findByText(/приймає посилання на Google Документ/i)).toBeInTheDocument();
    expect(termsInput().value).toBe(SHEET);
    expect(saveLinks()).toBeEnabled();
    expect(within(fieldBox('terms-doc-field')).getByText(/читається/i)).toBeInTheDocument();

    fireEvent.click(saveLinks());
    await waitFor(() => expect(saveLinkedFile).toHaveBeenCalledTimes(2));
    expect(saveLinkedFile).toHaveBeenLastCalledWith('termsDoc', SHEET);
  });

  it('AC-11: not shared → sharing instructions under that field; typed value kept, Save enabled, resend works', async () => {
    saveLinkedFile.mockRejectedValue(
      new AutopilotApiError('server text', 422, 'autopilot.not_shared', { field: 'termsDoc' }),
    );
    render(<AutopilotCard />);
    await screen.findByLabelText('Документ умов (Google Документ)');

    fireEvent.change(termsInput(), { target: { value: NEW_DOC } });
    fireEvent.click(saveLinks());

    expect(await within(fieldBox('terms-doc-field')).findByText(/усі, хто має посилання — читач/i)).toBeInTheDocument();
    expect(termsInput().value).toBe(NEW_DOC);
    expect(saveLinks()).toBeEnabled();
    expect(within(fieldBox('terms-doc-field')).getByText(/читається/i)).toBeInTheDocument();

    fireEvent.click(saveLinks());
    await waitFor(() => expect(saveLinkedFile).toHaveBeenCalledTimes(2));
    expect(saveLinkedFile).toHaveBeenLastCalledWith('termsDoc', NEW_DOC);
  });

  it('AC-11b: cannot check → try again in a minute, without sharing instructions; not linked stays', async () => {
    saveLinkedFile.mockRejectedValue(
      new AutopilotApiError('server text', 429, 'autopilot.cannot_check', { field: 'stockSheet', reason: 'rate_limited' }),
    );
    render(<AutopilotCard />);
    await screen.findByLabelText('Таблиця залишків (Google Таблиця)');

    fireEvent.change(stockInput(), { target: { value: SHEET } });
    fireEvent.click(saveLinks());

    const box = fieldBox('stock-sheet-field');
    expect(await within(box).findByText(/спробуйте ще раз за хвилину/i)).toBeInTheDocument();
    expect(within(box).queryByText(/усі, хто має посилання — читач/i)).not.toBeInTheDocument();
    expect(within(box).getByText(/не підключено/i)).toBeInTheDocument();
    expect(stockInput().value).toBe(SHEET);
    expect(saveLinks()).toBeEnabled();

    fireEvent.click(saveLinks());
    await waitFor(() => expect(saveLinkedFile).toHaveBeenCalledTimes(2));
    expect(saveLinkedFile).toHaveBeenLastCalledWith('stockSheet', SHEET);
  });

  it('Q7: a per-field error is role=alert, and each input is described by its status and error lines', async () => {
    saveLinkedFile.mockRejectedValue(
      new AutopilotApiError('server text', 422, 'autopilot.not_shared', { field: 'termsDoc' }),
    );
    render(<AutopilotCard />);
    await screen.findByLabelText('Документ умов (Google Документ)');

    expect(termsInput()).toHaveAccessibleDescription(/читається/i);
    expect(stockInput()).toHaveAccessibleDescription(/не підключено/i);

    fireEvent.change(termsInput(), { target: { value: NEW_DOC } });
    fireEvent.click(saveLinks());

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/усі, хто має посилання — читач/i);
    expect(fieldBox('terms-doc-field')).toContainElement(alert);
    expect(termsInput()).toHaveAccessibleDescription(/читається/i);
    expect(termsInput()).toHaveAccessibleDescription(/усі, хто має посилання — читач/i);
    expect(stockInput()).not.toHaveAccessibleDescription(/усі, хто має посилання — читач/i);
  });

  it('AC-11 / AC-18: both changed, one fails → the other still saves; the error shows only under the failing field', async () => {
    saveLinkedFile.mockImplementation(async (field: string) => {
      if (field === 'termsDoc') {
        throw new AutopilotApiError('x', 422, 'autopilot.not_shared', { field: 'termsDoc' });
      }
      return card({ enabled: true, termsDoc: READABLE, stockSheet: { status: 'readable', url: SHEET, checkedAt: '2026-11-01T09:30:00.000Z' } });
    });
    render(<AutopilotCard />);
    await screen.findByLabelText('Документ умов (Google Документ)');

    fireEvent.change(termsInput(), { target: { value: NEW_DOC } });
    fireEvent.change(stockInput(), { target: { value: SHEET } });
    fireEvent.click(saveLinks());

    await waitFor(() => expect(saveLinkedFile).toHaveBeenCalledTimes(2));
    expect(await within(fieldBox('terms-doc-field')).findByText(/усі, хто має посилання — читач/i)).toBeInTheDocument();
    await waitFor(() => expect(within(fieldBox('stock-sheet-field')).getByText(/читається/i)).toBeInTheDocument());
    expect(within(fieldBox('stock-sheet-field')).queryByText(/усі, хто має посилання — читач/i)).not.toBeInTheDocument();
    expect(stockInput().value).toBe(SHEET);
  });

  it('AC-13: toggling the switch sends no file request', async () => {
    setAutopilotEnabled.mockResolvedValue(card({ enabled: false, termsDoc: READABLE, stockSheet: NOT_LINKED }));
    render(<AutopilotCard />);

    fireEvent.click(await screen.findByRole('checkbox', { name: /автопілот/i }));

    await waitFor(() => expect(setAutopilotEnabled).toHaveBeenCalled());
    expect(saveLinkedFile).not.toHaveBeenCalled();
    expect(removeLinkedFile).not.toHaveBeenCalled();
    expect(within(fieldBox('terms-doc-field')).getByText(/читається/i)).toBeInTheDocument();
  });
});

