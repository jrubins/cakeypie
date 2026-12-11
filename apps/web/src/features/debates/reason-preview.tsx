import type { Reason } from '@app/shared';
import { LeanChip } from './lean-chip';

interface ReasonPreviewProps {
  reason: Reason;
  sideA: string;
  sideB: string;
}

/** One reason, compactly: who gave it, the step they chose, and what they said. */
export function ReasonPreview({ reason, sideA, sideB }: ReasonPreviewProps) {
  return (
    <figure className="bg-muted/50 space-y-1 rounded-lg px-3 py-2 text-sm">
      <figcaption className="flex items-center gap-2 text-xs">
        <span className="min-w-0 truncate font-semibold">{reason.author ?? 'Someone'}</span>
        <LeanChip lean={reason.lean} sideA={sideA} sideB={sideB} />
      </figcaption>
      <blockquote className="break-words">{reason.reason}</blockquote>
    </figure>
  );
}
