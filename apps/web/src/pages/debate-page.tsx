import { useSuspenseQuery } from '@tanstack/react-query';
import { getRouteApi } from '@tanstack/react-router';
import { SignInPrompt } from '@/components/sign-in-prompt';
import { AddThingForm } from '@/features/debates/add-thing-form';
import {
  debateQueryOptions,
  thingsQueryOptions,
  useAddThing,
  useVote,
} from '@/features/debates/queries';
import { ThingCard } from '@/features/debates/thing-card';
import { useSignInFromHere } from '@/lib/return-to';
import { useSession } from '@/lib/session';
import { DebateHeader } from './debate-header';

const route = getRouteApi('/d/$slug/');

export function DebatePage() {
  const { slug } = route.useParams();
  const { data: debate } = useSuspenseQuery(debateQueryOptions(slug));
  const { data: things } = useSuspenseQuery(thingsQueryOptions(slug));
  const addThing = useAddThing(slug);
  const vote = useVote(slug);
  const failure = addThing.error ?? vote.error;
  const { user } = useSession();
  const signIn = useSignInFromHere();

  return (
    <div className="space-y-6">
      <DebateHeader debate={debate} />
      {user ? (
        <AddThingForm
          sideA={debate.sideA}
          sideB={debate.sideB}
          onSubmit={(values) => addThing.mutateAsync(values)}
        />
      ) : (
        <SignInPrompt message="Sign in to vote and add things." onSignIn={signIn} />
      )}
      {failure ? (
        <p role="alert" className="text-destructive text-sm">
          That didn&rsquo;t work: {failure.message}
        </p>
      ) : null}
      {things.length === 0 ? (
        <p className="text-muted-foreground text-sm">Nothing to vote on yet.</p>
      ) : (
        <section aria-label="Things to vote on" className="space-y-3">
          {things.map((thing) => (
            <ThingCard
              key={thing.id}
              thing={thing}
              sideA={debate.sideA}
              sideB={debate.sideB}
              disabled={vote.isPending && vote.variables.thingId === thing.id}
              onVote={(side) => (user ? vote.mutate({ thingId: thing.id, side }) : signIn())}
            />
          ))}
        </section>
      )}
    </div>
  );
}
