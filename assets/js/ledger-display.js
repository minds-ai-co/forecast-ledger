/**
 * Series left out of the public ledger page.
 *
 * The records, hashes, and OpenTimestamps proofs stay in the repository.
 * This list only decides what the timeline, filters, and headline
 * approximation show. Bluesky like, repost, and follower growth forecasts
 * are not audience response forecasts. The follower targets stay sealed.
 */
export const hiddenSeriesPrefixes = ["global-bluesky-"];

export function isHiddenFromLedger(target) {
  const id = typeof target?.target_id === "string"
    ? target.target_id
    : typeof target?.id === "string"
      ? target.id
      : "";
  return hiddenSeriesPrefixes.some((prefix) => id.startsWith(prefix));
}
