import { createFileRoute } from '@tanstack/react-router';
import { safePath } from '@/lib/return-to';
import { LoginPage } from '@/pages/login-page';

export const Route = createFileRoute('/login')({
  validateSearch: (search: Record<string, unknown>): { redirect?: string } => ({
    redirect: safePath(search.redirect),
  }),
  component: LoginPage,
});
