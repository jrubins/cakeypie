import { MAX_REASON_LENGTH, type Side } from '@app/shared';
import { cn } from 'cn';
import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

interface VoteReasonProps {
  /** The reason the user gave for their vote, if any. */
  reason: string | null;
  /** The side the vote counts for (null if undecided), for the quote's colour. */
  side: Side | null;
  /** Open the box asking why (right after voting); otherwise it waits behind a link. */
  ask?: boolean;
  /** Saves the reason (an empty one removes it). */
  onSave: (reason: string) => Promise<unknown>;
}

/**
 * The user's reason for their vote. Right after voting, a box asks why (which they can skip);
 * otherwise a link offers it. Once given, the reason shows as a quote they can edit.
 */
export function VoteReason({ reason, side, ask = false, onSave }: VoteReasonProps) {
  const [mode, setMode] = useState<'ask' | 'editing' | 'skipped'>(ask ? 'ask' : 'skipped');
  const [text, setText] = useState(reason ?? '');
  const [saving, setSaving] = useState(false);
  const id = useId();

  if (reason && mode !== 'editing') {
    return (
      <p
        className={cn(
          'border-l-3 pl-2.5 text-sm',
          side === 'a' ? 'border-side-a' : side === 'b' ? 'border-side-b' : 'border-border',
        )}
      >
        <q className="italic">{reason}</q>{' '}
        <Button
          variant="link"
          className="text-muted-foreground h-auto p-0 text-[13px]"
          onClick={() => {
            setText(reason);
            setMode('editing');
          }}
        >
          Edit<span className="sr-only"> your reason</span>
        </Button>
      </p>
    );
  }

  if (!reason && mode === 'skipped') {
    return (
      <Button
        variant="link"
        className="text-muted-foreground h-auto self-start p-0 text-[13px]"
        onClick={() => setMode('ask')}
      >
        Say why you voted that way
      </Button>
    );
  }

  const tooLong = text.trim().length > MAX_REASON_LENGTH;
  return (
    <form
      className="space-y-1.5"
      onSubmit={(event) => {
        event.preventDefault();
        if (tooLong) return;
        setSaving(true);
        void onSave(text.trim())
          .then(() => setMode('skipped'))
          .finally(() => setSaving(false));
      }}
    >
      <Label htmlFor={id}>
        Why? <span className="text-muted-foreground font-normal">(optional)</span>
      </Label>
      <Textarea
        id={id}
        value={text}
        onChange={(event) => setText(event.target.value)}
        rows={2}
        placeholder="It’s got pastry on top, so…"
        aria-invalid={tooLong || undefined}
        aria-describedby={`${id}-count`}
        className="min-h-14 resize-none"
      />
      <div className="flex items-center justify-between gap-2">
        <span
          id={`${id}-count`}
          className={tooLong ? 'text-destructive text-xs' : 'text-muted-foreground text-xs'}
        >
          {text.trim().length} / {MAX_REASON_LENGTH}
        </span>
        <span className="flex gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setText(reason ?? '');
              setMode(reason ? 'ask' : 'skipped');
            }}
          >
            {reason ? 'Cancel' : 'Skip'}
          </Button>
          <Button type="submit" size="sm" disabled={saving || tooLong}>
            Save reason
          </Button>
        </span>
      </div>
    </form>
  );
}
