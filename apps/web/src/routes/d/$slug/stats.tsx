import { createFileRoute } from '@tanstack/react-router';
import {
  ensureDebateWith,
  statsQueryOptions,
  thingsQueryOptions,
} from '@/features/debates/queries';
import { DebateStatsPage } from '@/pages/debate-stats-page';

export const Route = createFileRoute('/d/$slug/stats')({
  loader: ({ context, params }) =>
    ensureDebateWith(
      context.queryClient,
      params.slug,
      Promise.all([
        context.queryClient.ensureQueryData(statsQueryOptions(params.slug)),
        // For how the user's own votes compare (the things carry them).
        context.queryClient.ensureQueryData(thingsQueryOptions(params.slug)),
      ]),
    ),
  component: DebateStatsPage,
});
