import React from 'react';
import { CirclePause, Hand } from 'lucide-react';
import { Conversation } from '../../types';

const LABELS = {
  seller: 'Пауза: відповідає продавець',
  needs_person: 'Пауза: потрібна людина',
} as const;

// visible reason: short in the chat list, longer in the thread header
const TEXT = {
  seller: { short: 'Продавець', long: 'Пауза: продавець' },
  needs_person: { short: 'Людина', long: 'Потрібна людина' },
} as const;

/** Pause icon with its reason; nothing when the conversation is not paused (ADR-0003). */
export const PauseBadge: React.FC<{ reason: Conversation['pauseReason']; showText?: boolean }> = ({ reason, showText }) => {
  if (!reason) return null;
  const isNeedsPerson = reason === 'needs_person';
  const Icon = isNeedsPerson ? Hand : CirclePause;
  return (
    <span
      role="img"
      aria-label={LABELS[reason]}
      title={LABELS[reason]}
      data-pause-reason={reason}
      className={`inline-flex items-center gap-1 flex-shrink-0 rounded-full border px-1.5 py-0.5 text-[10px] font-medium whitespace-nowrap ${
        isNeedsPerson
          ? 'text-rose-300 bg-rose-500/10 border-rose-500/30'
          : 'text-amber-300 bg-amber-500/10 border-amber-500/30'
      }`}
    >
      <Icon className="w-3 h-3" aria-hidden="true" />
      <span>{showText ? TEXT[reason].long : TEXT[reason].short}</span>
    </span>
  );
};
