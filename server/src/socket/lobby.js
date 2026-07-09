import { getActiveGames } from "./gameManager.js";
import { findRatingsByIds } from "../models/rating.model.js";

/** Ack a snapshot of publicly-listable ongoing games, ratings included, for
 * the Watch Games lobby. */
export async function listGames(ack) {
  if (typeof ack !== "function") return;
  const games = getActiveGames();
  const ids = [...new Set(games.flatMap((g) => [g.white?.userId, g.black?.userId]).filter(Boolean))];
  const ratings = new Map((await findRatingsByIds(ids)).map((r) => [r.id, r.rating]));
  const enriched = games.map((g) => ({
    ...g,
    white: g.white && { ...g.white, rating: ratings.get(g.white.userId) ?? null },
    black: g.black && { ...g.black, rating: ratings.get(g.black.userId) ?? null },
  }));
  ack(enriched);
}
