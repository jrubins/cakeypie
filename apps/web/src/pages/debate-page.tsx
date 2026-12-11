import { leanSide, type Lean, type Thing } from '@app/shared';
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
import { ThingReasons } from '@/features/debates/thing-reasons';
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
          onSubmit={({ name, side }) =>
            addThing.mutateAsync({ name, lean: side === 'a' ? 'definitely_a' : 'definitely_b' })
          }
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
              onVote={(lean) =>
                user
                  ? vote.mutate({ thingId: thing.id, lean, reason: keptReason(thing, lean) })
                  : signIn()
              }
              onSaveReason={(reason) =>
                vote.mutateAsync({ thingId: thing.id, lean: thing.myLean, reason })
              }
              renderReasons={() => (
                <ThingReasons thingId={thing.id} sideA={debate.sideA} sideB={debate.sideB} />
              )}
            />
          ))}
        </section>
      )}
    </div>
  );
}

/**
 * The reason to keep when the user moves their vote: theirs, while it stays on the same side
 * (it still argues for it), and none once they cross over.
 */
function keptReason(thing: Thing, lean: Lean | null): string | undefined {
  if (!lean || !thing.myLean || !thing.myReason) return undefined;
  return leanSide(lean) === leanSide(thing.myLean) ? thing.myReason : undefined;
}
