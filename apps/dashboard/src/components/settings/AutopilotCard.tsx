import React, { useCallback, useEffect, useId, useState } from 'react';
import { AlertTriangle, Bot, Loader2 } from 'lucide-react';
import { AutopilotCard as AutopilotCardData, LinkedFile, LinkedFileField } from '../../types';
import { getAutopilotCard, setAutopilotEnabled, saveLinkedFile, removeLinkedFile } from '../../api/client';

const TERMS_DOC_MISSING = 'Без Документа умов питання про доставку та повернення буде передано людині.';
const STOCK_SHEET_MISSING = 'Без Таблиці залишків питання про наявність і ціни буде передано людині.';
const INSTAGRAM_DISCONNECTED = 'Instagram-акаунт відключено — бот мовчить, доки ви не підключите його знову.';

const FILE_FIELDS: { field: LinkedFileField; testId: string; label: string; wrongKind: string; placeholder: string }[] = [
  {
    field: 'termsDoc',
    testId: 'terms-doc-field',
    label: 'Документ умов (Google Документ)',
    wrongKind: 'Це поле приймає посилання на Google Документ',
    placeholder: 'https://docs.google.com/document/d/…',
  },
  {
    field: 'stockSheet',
    testId: 'stock-sheet-field',
    label: 'Таблиця залишків (Google Таблиця)',
    wrongKind: 'Це поле приймає посилання на Google Таблицю',
    placeholder: 'https://docs.google.com/spreadsheets/d/…',
  },
];

const NOT_SHARED = 'Файл недоступний. Відкрийте доступ «Усі, хто має посилання — читач» і збережіть ще раз';
const CANNOT_CHECK = 'Не вдалося перевірити файл зараз. Спробуйте ще раз за хвилину';

function fileErrorText(err: any, wrongKind: string): string {
  if (err?.code === 'autopilot.wrong_kind') return wrongKind;
  if (err?.code === 'autopilot.not_shared') return NOT_SHARED;
  if (err?.code === 'autopilot.cannot_check') return CANNOT_CHECK;
  return err?.message || CANNOT_CHECK;
}

function linkStatusText(file: LinkedFile): string {
  if (file.status === 'not_linked' || !file.checkedAt) return 'Не підключено';
  const time = new Date(file.checkedAt).toLocaleString('uk-UA', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
  return `Читається · перевірено ${time}`;
}

/**
 * Autopilot card on SCR-01. Loads and saves on its own, outside the settings <form> (AC-18);
 * renders nothing while Autopilot is not available for the Shop (AC-07).
 */
export const AutopilotCard: React.FC = () => {
  const [card, setCard] = useState<AutopilotCardData | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [switchError, setSwitchError] = useState<string | null>(null);
  const [links, setLinks] = useState<Record<LinkedFileField, string>>({ termsDoc: '', stockSheet: '' });
  const [fileErrors, setFileErrors] = useState<Partial<Record<LinkedFileField, string>>>({});
  const [isSavingLinks, setIsSavingLinks] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const idPrefix = useId();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const state = await getAutopilotCard();
        if (!cancelled && state.available) {
          setCard(state);
          setLinks({ termsDoc: state.termsDoc.url || '', stockSheet: state.stockSheet.url || '' });
        }
      } catch (err: any) {
        // 403 not_available hides the card; any other failure shows a retry.
        // Only a network failure (status 0) keeps its own text — the rest is the client's save fallback or raw server text.
        if (!cancelled && err?.code !== 'autopilot.not_available') {
          setLoadError(err?.status === 0 && err.message ? err.message : 'Не вдалося завантажити Автопілот');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const handleRetry = useCallback(() => {
    setLoadError(null);
    setReloadKey((k) => k + 1);
  }, []);

  if (!card && loadError) {
    return (
      <div data-testid="autopilot-card" className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 md:p-5 space-y-3">
        <div role="alert" className="p-3 rounded-xl bg-rose-950/60 border border-rose-800 text-rose-200 text-xs">
          {loadError}
        </div>
        <button
          type="button"
          onClick={handleRetry}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs transition-all"
        >
          Спробувати ще раз
        </button>
      </div>
    );
  }

  if (!card) return null;

  const handleToggle = async (enabled: boolean) => {
    setIsSaving(true);
    setSwitchError(null);
    try {
      setCard(await setAutopilotEnabled(enabled));
    } catch (err: any) {
      setSwitchError(err?.message || 'Не вдалося зберегти Автопілот');
    } finally {
      setIsSaving(false);
    }
  };

  const changedFields = FILE_FIELDS.filter(({ field }) => links[field].trim() !== (card[field].url || ''));

  /** Each changed field is its own request; unchanged fields are not sent (AC-13, ADR-0007). */
  const handleSaveLinks = async () => {
    setIsSavingLinks(true);
    setFileErrors({});
    await Promise.all(
      changedFields.map(async ({ field, wrongKind }) => {
        const url = links[field].trim();
        try {
          const updated = url ? await saveLinkedFile(field, url) : await removeLinkedFile(field);
          setCard((prev) => (prev ? { ...prev, [field]: updated[field] } : prev));
          setLinks((prev) => ({ ...prev, [field]: updated[field].url || '' }));
        } catch (err: any) {
          setFileErrors((prev) => ({ ...prev, [field]: fileErrorText(err, wrongKind) }));
        }
      })
    );
    setIsSavingLinks(false);
  };

  const warnings = card.enabled
    ? [
        ...(card.instagramConnected ? [] : [INSTAGRAM_DISCONNECTED]),
        ...(card.termsDoc.status === 'not_linked' ? [TERMS_DOC_MISSING] : []),
        ...(card.stockSheet.status === 'not_linked' ? [STOCK_SHEET_MISSING] : []),
      ]
    : [];

  return (
    <div data-testid="autopilot-card" className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 md:p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-xs text-white">Автопілот</h3>
            <p className="text-[11px] text-slate-400">Бот відповідає покупцям у Direct, коли вас немає поруч</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {isSaving && <Loader2 className="w-3.5 h-3.5 text-slate-400 animate-spin" />}
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              aria-label="Автопілот"
              checked={card.enabled}
              disabled={isSaving}
              onChange={(e) => handleToggle(e.target.checked)}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
          </label>
        </div>
      </div>

      {switchError && (
        <div role="alert" className="p-3 rounded-xl bg-rose-950/60 border border-rose-800 text-rose-200 text-xs">{switchError}</div>
      )}

      <div className="space-y-3 pt-2 border-t border-slate-800">
        {FILE_FIELDS.map(({ field, testId, label, placeholder }) => (
          <div key={field} data-testid={testId} className="space-y-1.5">
            <label htmlFor={`autopilot-${testId}`} className="block text-xs font-medium text-slate-300">
              {label}
            </label>
            <input
              id={`autopilot-${testId}`}
              type="url"
              value={links[field]}
              placeholder={placeholder}
              disabled={isSavingLinks}
              aria-describedby={
                fileErrors[field] ? `${idPrefix}-${field}-status ${idPrefix}-${field}-error` : `${idPrefix}-${field}-status`
              }
              onChange={(e) => {
                const value = e.target.value;
                setLinks((prev) => ({ ...prev, [field]: value }));
              }}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <p id={`${idPrefix}-${field}-status`} className={`text-[11px] ${card[field].status === 'readable' ? 'text-emerald-400' : 'text-slate-400'}`}>
              {linkStatusText(card[field])}
            </p>
            {fileErrors[field] && (
              <p id={`${idPrefix}-${field}-error`} role="alert" className="text-[11px] text-rose-300">
                {fileErrors[field]}
              </p>
            )}
          </div>
        ))}

        <p className="text-[11px] text-slate-500">
          Файл може відкрити кожен, хто має посилання. Тримайте в ньому лише залишки, ціни та умови — без даних покупців.
        </p>

        <button
          type="button"
          onClick={handleSaveLinks}
          disabled={changedFields.length === 0 || isSavingLinks}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs transition-all disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSavingLinks && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          Зберегти посилання
        </button>
      </div>

      {warnings.map((warning) => (
        <div
          key={warning}
          className="flex items-start gap-2 p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs"
        >
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{warning}</span>
        </div>
      ))}
    </div>
  );
};
