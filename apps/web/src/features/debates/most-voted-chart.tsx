import type { Tally } from '@app/shared';
import { barX, colorLegend, defineChart, ruleX, stack } from '@tanstack/charts';
import { motion } from '@tanstack/charts/motion';
import { Chart } from '@tanstack/charts/react/core';
import { scaleBand } from '@tanstack/charts/scales/band';
import { scaleLinear } from '@tanstack/charts/scales/linear';
import { tooltip } from '@tanstack/charts/tooltip';
import { useMemo } from 'react';
import { split } from './split';

interface MostVotedChartProps {
  sideA: string;
  sideB: string;
  /** Most votes first; the chart keeps that order, top to bottom. */
  tallies: readonly Tally[];
}

/**
 * Bars spring in one after another, and glide to the new split as live votes come in (still
 * for anyone who prefers reduced motion).
 */
const renderer = motion({ transition: { type: 'spring', stiffness: 160, damping: 20, mass: 1 } });

/** Each of the most-voted things as a 100% bar split between the two sides, around 50%. */
export function MostVotedChart({ sideA, sideB, tallies }: MostVotedChartProps) {
  const definition = useMemo(() => {
    // One row per thing and side: its share of the thing's votes, in percent.
    const rows = tallies.flatMap((t) => {
      const share = split(t.aVotes, t.bVotes);
      return [
        { key: `${t.id}-a`, name: t.name, side: sideA, share: share.a, votes: t.aVotes },
        { key: `${t.id}-b`, name: t.name, side: sideB, share: share.b, votes: t.bVotes },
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
      tooltip,
    });
  }, [sideA, sideB, tallies]);

  if (tallies.length === 0) {
    return <p className="text-muted-foreground text-sm">No votes yet.</p>;
  }

  return (
    <div className="text-muted-foreground">
      <Chart
        definition={definition}
        renderer={renderer}
        height={80 + tallies.length * 36}
        initialWidth={640}
        ariaLabel={`Share of votes for ${sideA} and ${sideB}, for the most-voted things`}
      />
    </div>
  );
}
