import React, { useEffect, useState } from 'react';
import { AlertTriangle, Bot, Loader2 } from 'lucide-react';
import { AutopilotCard as AutopilotCardData } from '../../types';
import { getAutopilotCard, setAutopilotEnabled } from '../../api/client';

const TERMS_DOC_MISSING = 'Без Документа умов питання про доставку та повернення буде передано людині.';
const STOCK_SHEET_MISSING = 'Без Таблиці залишків питання про наявність і ціни буде передано людині.';
const INSTAGRAM_DISCONNECTED = 'Instagram-акаунт відключено — бот мовчить, доки ви не підключите його знову.';

/**
 * Autopilot card on SCR-01. Loads and saves on its own, outside the settings <form> (AC-18);
 * renders nothing while Autopilot is not available for the Shop (AC-07).
 */
export const AutopilotCard: React.FC = () => {
  const [card, setCard] = useState<AutopilotCardData | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [switchError, setSwitchError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const state = await getAutopilotCard();
        if (!cancelled && state.available) setCard(state);
      } catch {
        // Not loaded — the card stays hidden
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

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
        <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-800 text-rose-200 text-xs">{switchError}</div>
      )}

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
