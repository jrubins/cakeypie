import { createFileRoute } from '@tanstack/react-router';
import { ensureDebateWith, thingsQueryOptions } from '@/features/debates/queries';
import { DebatePage } from '@/pages/debate-page';

export const Route = createFileRoute('/d/$slug/')({
  loader: ({ context, params }) =>
    ensureDebateWith(
      context.queryClient,
      params.slug,
      context.queryClient.ensureQueryData(thingsQueryOptions(params.slug)),
    ),
  component: DebatePage,
});
