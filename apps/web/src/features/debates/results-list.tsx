import { leanLabel, type Thing } from '@app/shared';
import { cn } from 'cn';
import { useState, type ReactNode } from 'react';
import { RESULTS_ORDERS, orderResults, totalVotes, type ResultsOrder } from './results-order';
import { SplitBar } from './split-bar';
import { votes } from './split';

interface ResultsListProps {
  things: Thing[];
  sideA: string;
  sideB: string;
  /** A thing's full card (slider, reasons), shown when its row is opened. */
  renderThing: (thing: Thing) => ReactNode;
}

/**
 * Every thing in a debate as a compact row with how its votes split, in a chosen order. A row
 * opens into the thing's full card, to see the spread and reasons, or change a vote.
 */
export function ResultsList({ things, sideA, sideB, renderThing }: ResultsListProps) {
  const [order, setOrder] = useState<ResultsOrder>('votes');
  const [open, setOpen] = useState<number | null>(null);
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
      <ul aria-label="Results" className="divide-y">
        {ordered.map((thing) => {
          const isOpen = open === thing.id;
          const total = totalVotes(thing);
          return (
            <li key={thing.id} className="py-1">
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={`result-${thing.id}`}
                onClick={() => setOpen(isOpen ? null : thing.id)}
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
              {isOpen ? (
                <div
                  id={`result-${thing.id}`}
                  className="pt-1 pb-3 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1"
                >
                  {renderThing(thing)}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
