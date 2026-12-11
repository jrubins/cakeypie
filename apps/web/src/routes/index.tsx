import { createFileRoute } from '@tanstack/react-router';
import { originalDebateQueryOptions } from '@/features/debates/queries';
import { HomePage } from '@/pages/home-page';

export const Route = createFileRoute('/')({
  loader: ({ context }) => context.queryClient.ensureQueryData(originalDebateQueryOptions),
  component: HomePage,
});
