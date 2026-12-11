import type { ReactNode } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { YourTake } from './your-take';

interface YourTakeCardProps {
  take: YourTake;
  sideA: string;
  sideB: string;
  /** A link to the Vote tab, while there's something left to vote on. */
  voteLink?: ReactNode;
}

/** The user's votes next to everyone else's: how often they agree, and their hottest take. */
export function YourTakeCard({ take, sideA, sideB, voteLink }: YourTakeCardProps) {
  const lean =
    take.aCount > take.bCount
      ? `You lean ${sideA}, ${take.aCount} to ${take.bCount}.`
      : take.bCount > take.aCount
        ? `You lean ${sideB}, ${take.bCount} to ${take.aCount}.`
        : take.sided > 0
          ? `You're split evenly, ${take.aCount} each.`
          : null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>You vs everyone</h2>
        </CardTitle>
        {take.compared > 0 ? (
          <CardDescription className="text-foreground text-xl font-bold">
            You agree with everyone else on {take.agreed} of {take.compared}
          </CardDescription>
        ) : (
          <CardDescription>
            Vote on things others have voted on to see how you compare.
          </CardDescription>
        )}
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        {take.hottest ? (
          <p>
            Your hottest take: <strong>{take.hottest.thing.name}</strong>. Only{' '}
            {take.hottest.agreePercent}% of the others agree.
          </p>
        ) : null}
        {lean ? <p className="text-muted-foreground">{lean}</p> : null}
        {voteLink ? <p>{voteLink}</p> : null}
      </CardContent>
    </Card>
  );
}
