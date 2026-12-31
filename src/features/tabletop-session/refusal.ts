/** A reason that whoever pressed the button may read. Any other error only tells them that it didn't work. */
export class Refusal extends Error {}
export function ensure(ok:unknown, reason="This selection has changed or is unavailable. Refresh and choose again."): asserts ok {
  if (!ok) throw new Refusal(reason);
}
