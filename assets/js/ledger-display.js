/**
 * Forecasts left out of the public ledger page.
 *
 * The records, hashes, and OpenTimestamps proofs stay in the repository.
 * This only decides what the timeline, filters, and headline show.
 *
 * Bluesky like, repost, and follower growth forecasts are not audience
 * response forecasts. The follower targets stay sealed.
 *
 * A target whose ledger status is not_scoreable has no accuracy bar:
 * every counted question is not_scoreable or not_released. Those cards
 * stay out of the page. Sealed forecasts (status pending) stay as they are.
 */
export const hiddenSeriesPrefixes = ["global-bluesky-"];

export function isHiddenFromLedger(target) {
  const id = typeof target?.target_id === "string"
    ? target.target_id
    : typeof target?.id === "string"
      ? target.id
      : "";
  if (hiddenSeriesPrefixes.some((prefix) => id.startsWith(prefix))) return true;
  return target?.status === "not_scoreable";
}
