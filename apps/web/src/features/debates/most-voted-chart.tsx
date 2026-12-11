import type { Tally } from '@app/shared';
import { barX, colorLegend, defineChart, stack } from '@tanstack/charts';
import { Chart } from '@tanstack/charts/react';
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

/** Each of the most-voted things as a 100% bar split between the two sides. */
export function MostVotedChart({ sideA, sideB, tallies }: MostVotedChartProps) {
  const definition = useMemo(() => {
    // One row per thing and side: its share of the thing's votes, in percent.
    const rows = tallies.flatMap((t) => {
      const share = split(t.aVotes, t.bVotes);
      return [
        { name: t.name, side: sideA, share: share.a, votes: t.aVotes },
        { name: t.name, side: sideB, share: share.b, votes: t.bVotes },
      ];
    });
    return defineChart({
      marks: [
        barX(rows, {
          id: 'most-voted',
          x: 'share',
          y: 'name',
          z: 'side',
          layout: stack({ order: [sideA, sideB] }),
          inset: 1,
        }),
      ],
      scales: {
        x: {
          scale: scaleLinear().domain([0, 100]),
          axis: { label: 'Share of votes (%)', ticks: { count: 5 } },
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
        height={80 + tallies.length * 36}
        initialWidth={640}
        ariaLabel={`Share of votes for ${sideA} and ${sideB}, for the most-voted things`}
      />
    </div>
  );
}
