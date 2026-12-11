import { createFileRoute } from '@tanstack/react-router';
import { ensureDebate, statsQueryOptions } from '@/features/debates/queries';
import { DebateStatsPage } from '@/pages/debate-stats-page';

export const Route = createFileRoute('/d/$slug/stats')({
  loader: ({ context, params }) =>
    Promise.all([
      ensureDebate(context.queryClient, params.slug),
      context.queryClient.ensureQueryData(statsQueryOptions(params.slug)),
    ]),
  component: DebateStatsPage,
});
