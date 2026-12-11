import { leanLabel, leanSide, type Thing } from '@app/shared';
import { split, votes } from './split';

/** What the votes add up to, from the user's point of view. */
export function VoteSummary({
  thing,
  sideA,
  sideB,
}: {
  thing: Thing;
  sideA: string;
  sideB: string;
}) {
  const total = Object.values(thing.leanVotes).reduce((sum, n) => sum + n, 0);
  const share = split(thing.aVotes, thing.bVotes);
  const leaning =
    share.a > share.b ? (
      <>
        {share.a}% lean <strong className="text-side-a-text">{sideA}</strong>
      </>
    ) : share.b > share.a ? (
      <>
        {share.b}% lean <strong className="text-side-b-text">{sideB}</strong>
      </>
    ) : null;

  if (!thing.myLean) {
    if (total === 0) return <>No votes yet. Be the first.</>;
    return (
      <>
        {votes(total)}
        {leaning ? <>: {leaning}</> : '. It’s a dead heat'}. Where do you stand?
      </>
    );
  }
  const side = leanSide(thing.myLean);
  const others = thing.leanVotes[thing.myLean] - 1;
  return (
    <>
      You said{' '}
      <strong
        className={
          side === 'a' ? 'text-side-a-text' : side === 'b' ? 'text-side-b-text' : 'text-foreground'
        }
      >
        {leanLabel(thing.myLean, sideA, sideB)}
      </strong>
      .{' '}
      {others === 0
        ? 'You’re the first to say so.'
        : `So ${others === 1 ? 'does 1 other' : `do ${others} others`}.`}
      {leaning && total > 1 ? <> Overall, {leaning}.</> : null}
    </>
  );
}
