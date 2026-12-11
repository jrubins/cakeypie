import { leanLabel, type Thing } from '@app/shared';
import { cn } from 'cn';
import { useState, type ReactNode } from 'react';
import { ReasonPreview } from './reason-preview';
import { RESULTS_ORDERS, orderResults, totalVotes, type ResultsOrder } from './results-order';
import { SplitBar } from './split-bar';
import { votes } from './split';

interface ResultsListProps {
  things: Thing[];
  sideA: string;
  sideB: string;
  /** A thing's full card (slider, reasons), shown when its row is opened. */
  renderThing: (thing: Thing, reasonsOpen: boolean) => ReactNode;
}

/**
 * Every thing in a debate as a compact row with how its votes split and a couple of its
 * reasons, in a chosen order. A row opens into the thing's full card, to see the spread and
 * every reason, or change a vote.
 */
export function ResultsList({ things, sideA, sideB, renderThing }: ResultsListProps) {
  const [order, setOrder] = useState<ResultsOrder>('votes');
  // The open row, and whether it was opened to see all its reasons.
  const [open, setOpen] = useState<{ id: number; reasons: boolean } | null>(null);
  const ordered = orderResults(things, order);

  return (
    <div className="space-y-3">
      <div role="group" aria-label="Order" className="flex flex-wrap gap-1.5">
        {RESULTS_ORDERS.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            aria-pressed={order === key}
            onClick={() => setOrder(key)}
            className={cn(
              'h-8 rounded-full border px-3 text-sm transition-colors outline-none focus-visible:ring-[3px]',
              order === key
                ? 'bg-foreground text-background border-transparent'
                : 'bg-background hover:bg-muted',
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="text-muted-foreground text-xs">
        Tap a thing to see its full spread and every reason, or change your vote.
      </p>
      <ul aria-label="Results" className="divide-y">
        {ordered.map((thing) => {
          const isOpen = open?.id === thing.id;
          const more = thing.reasonCount - thing.topReasons.length;
          const total = totalVotes(thing);
          return (
            <li key={thing.id} className="py-1">
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={`result-${thing.id}`}
                onClick={() => setOpen(isOpen ? null : { id: thing.id, reasons: false })}
                className="hover:bg-muted/60 -mx-2 flex w-[calc(100%+1rem)] flex-col gap-1.5 rounded-lg px-2 py-2.5 text-left transition-colors outline-none focus-visible:ring-[3px]"
              >
                <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                  <span className="font-semibold break-words">{thing.name}</span>
                  <span className="text-muted-foreground text-xs">
                    {total === 0 ? 'No votes yet' : votes(total)} ·{' '}
                    {thing.myLean ? `you: ${leanLabel(thing.myLean, sideA, sideB)}` : 'not voted'}
                  </span>
                </span>
                <SplitBar aVotes={thing.aVotes} bVotes={thing.bVotes} sideA={sideA} sideB={sideB} />
              </button>
              {!isOpen && thing.topReasons.length > 0 ? (
                <div className="space-y-2 pb-2">
                  {thing.topReasons.map((reason) => (
                    <ReasonPreview
                      key={`${reason.updatedAt} ${reason.reason}`}
                      reason={reason}
                      sideA={sideA}
                      sideB={sideB}
                    />
                  ))}
                  {more > 0 ? (
                    <button
                      type="button"
                      onClick={() => setOpen({ id: thing.id, reasons: true })}
                      className="text-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-[3px]"
                    >
                      See all {thing.reasonCount} reasons
                      <span className="sr-only"> about {thing.name}</span>{' '}
                      <span aria-hidden>→</span>
                    </button>
                  ) : null}
                </div>
              ) : null}
              {isOpen ? (
                <div
                  id={`result-${thing.id}`}
                  className="pt-1 pb-3 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1"
                >
                  {renderThing(thing, open.reasons)}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
