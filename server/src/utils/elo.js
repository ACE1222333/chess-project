/** Standard ELO calculation, used for rated online games. */

/** Probability that `ratingA` beats `ratingB` (0..1). */
export function expectedScore(ratingA, ratingB) {
  return 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
}

/** Higher K for newer players so their rating converges faster. */
export function kFactor(gamesPlayed) {
  return gamesPlayed < 30 ? 32 : 16;
}

/**
 * @param rating          the player's current rating
 * @param opponentRating  the opponent's current rating
 * @param score           1 win / 0.5 draw / 0 loss
 * @param gamesPlayed     rated games already recorded for this player
 */
export function computeNewRating(rating, opponentRating, score, gamesPlayed) {
  const expected = expectedScore(rating, opponentRating);
  const k = kFactor(gamesPlayed);
  const delta = Math.round(k * (score - expected));
  // users.rating is UNSIGNED — floor it so a loss streak can never go negative.
  const newRating = Math.max(100, rating + delta);
  return { newRating, delta: newRating - rating };
}
