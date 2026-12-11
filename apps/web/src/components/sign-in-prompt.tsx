import { Button } from '@/components/ui/button';

interface SignInPromptProps {
  /** What signing in lets you do, e.g. "Sign in to add something." */
  message: string;
  onSignIn: () => void;
}

/** Stands in for a form that needs a signed-in user. */
export function SignInPrompt({ message, onSignIn }: SignInPromptProps) {
  return (
    <div className="bg-muted/50 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed p-4">
      <p className="text-muted-foreground text-sm">{message}</p>
      <Button size="sm" onClick={onSignIn}>
        Sign in
      </Button>
    </div>
  );
}
