import { leanLabel, type Lean, type Tally } from '@app/shared';
import { barX, colorLegend, defineChart, ruleX, stack } from '@tanstack/charts';
import { motion } from '@tanstack/charts/motion';
import { RendererChart } from '@tanstack/charts/react/tooltip';
import { scaleBand } from '@tanstack/charts/scales/band';
import { scaleLinear } from '@tanstack/charts/scales/linear';
import { tooltip } from '@tanstack/charts/tooltip';
import { useMemo } from 'react';
import { SplitBar } from './split-bar';
import { split, votes } from './split';

interface MostVotedChartProps {
  sideA: string;
  sideB: string;
  /** Most votes first; the chart keeps that order, top to bottom. */
  tallies: readonly Tally[];
  /** The signed-in user's own votes, by thing, to show in the tooltip. */
  myLeans?: ReadonlyMap<number, Lean>;
}

/** One bar segment: a thing's share for one side. */
interface Row {
  key: string;
  tally: Tally;
  name: string;
  side: string;
  share: number;
}

/**
 * Bars spring in one after another, and glide to the new split as live votes come in (still
 * for anyone who prefers reduced motion).
 */
const renderer = motion({ transition: { type: 'spring', stiffness: 160, damping: 20, mass: 1 } });

/**
 * Each of the most-voted things as a 100% bar split between the two sides, around 50%.
 * Pointing at (or arrowing to) a thing shows its split, its votes and the user's own vote.
 */
export function MostVotedChart({ sideA, sideB, tallies, myLeans }: MostVotedChartProps) {
  const definition = useMemo(() => {
    const rows: Row[] = tallies.flatMap((tally) => {
      const share = split(tally.aVotes, tally.bVotes);
      return [
        { key: `${tally.id}-a`, tally, name: tally.name, side: sideA, share: share.a },
        { key: `${tally.id}-b`, tally, name: tally.name, side: sideB, share: share.b },
      ];
    });
    return defineChart({
      marks: [
        barX(rows, {
          id: 'most-voted',
          x: 'share',
          y: 'name',
          z: 'side',
          key: 'key',
          layout: stack({ order: [sideA, sideB] }),
          inset: 2,
          maxThickness: 28,
          radius: { end: 6, stack: 'each' },
        }),
        // Halfway: which side of it a bar's split falls on is the thing's verdict.
        ruleX([50], { id: 'halfway', strokeDasharray: '3 3', strokeOpacity: 0.6 }),
      ],
      scales: {
        x: {
          scale: scaleLinear().domain([0, 100]),
          axis: { label: 'Share of votes (%)', ticks: { count: 4 } },
        },
        y: {
          scale: () =>
            scaleBand<string>()
              .domain(tallies.map((t) => t.name))
              .padding(0.25),
        },
      },
      color: {
        domain: [sideA, sideB],
        range: ['var(--side-a)', 'var(--side-b)'],
        legend: colorLegend({ label: 'Side' }),
      },
      // A thing's two segments are one focus: the tooltip is about the thing, not a side.
      focus: 'group-y',
      tooltip: { use: tooltip, anchor: 'group-center', placement: ['top', 'bottom'] },
    });
  }, [sideA, sideB, tallies]);

  if (tallies.length === 0) {
    return <p className="text-muted-foreground text-sm">No votes yet.</p>;
  }

  return (
    <div className="text-muted-foreground">
      <RendererChart
        definition={definition}
        renderer={renderer}
        height={80 + tallies.length * 36}
        initialWidth={640}
        ariaLabel={`Share of votes for ${sideA} and ${sideB}, for the most-voted things`}
        renderTooltipBody={({ points, defaultBody }) => {
          const tally = points[0]?.datum.tally;
          if (!tally) return defaultBody;
          const mine = myLeans?.get(tally.id);
          return (
            // A custom body comes without the default tooltip's card, so it draws its own.
            <div className="bg-popover text-popover-foreground flex w-60 flex-col gap-2 rounded-xl border px-3.5 py-3 font-sans shadow-lg motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95">
              <p className="text-foreground text-sm font-semibold break-words">{tally.name}</p>
              <SplitBar
                aVotes={tally.aVotes}
                bVotes={tally.bVotes}
                sideA={sideA}
                sideB={sideB}
                labelled
              />
              <p className="text-muted-foreground text-xs">
                {votes(tally.aVotes + tally.bVotes)}
                {mine ? ` · you said ${leanLabel(mine, sideA, sideB)}` : ''}
              </p>
            </div>
          );
        }}
      />
    </div>
  );
}
