/**
 * Bar charts for disclosed open-ended numeric forecasts.
 *
 * This repository serves the built timeline bundle
 * (assets/js/timeline-main-*.js), exported from the private
 * forecast-track-record app. ForecastCard.vue is not here. The bundle calls
 * ledgerNumericBucketModel. Upstream should move this into ForecastCard.vue:
 * compact cards and the Details dialog should draw the locked bucket shares,
 * with the observed count's bucket highlighted.
 *
 * scored_numeric rows whose options are all count ranges are charted.
 * Share questions and bounded ratings (System1 stars) return null so their
 * existing charts stay as they are. A hashes-only entry has no forecast
 * array and returns null, so sealed values are not shown.
 */

const SHARE_TOLERANCE = 0.02;

function isShareDistribution(values, optionCount) {
  return Array.isArray(values)
    && optionCount > 0
    && values.length === optionCount
    && values.every((value) => typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1)
    && Math.abs(values.reduce((sum, value) => sum + value, 0) - 1) < SHARE_TOLERANCE;
}

/**
 * Count ranges such as "Under 10", "1,000 to 2,999", and "10,000 or more".
 * The open top has no upper bound, so counts in the hundreds of thousands
 * still land in a bucket. Returns null for labels that are not count ranges.
 */
export function parseCountBucket(label) {
  const text = String(label).replace(/,/g, "").replace(/\s+/g, " ").trim();
  let match = /^under\s+(\d+(?:\.\d+)?)$/i.exec(text);
  if (match) {
    return { lo: 0, hi: Number(match[1]), hiExclusive: true };
  }
  match = /^(\d+(?:\.\d+)?)\s+to\s+(\d+(?:\.\d+)?)$/i.exec(text);
  if (match) {
    const lo = Number(match[1]);
    const hi = Number(match[2]);
    if (!(hi >= lo)) return null;
    return { lo, hi, hiExclusive: false };
  }
  match = /^(\d+(?:\.\d+)?)\s+or\s+more$/i.exec(text);
  if (match) {
    return { lo: Number(match[1]), hi: Number.POSITIVE_INFINITY, hiExclusive: false };
  }
  return null;
}

function bucketContains(bucket, value) {
  if (!bucket || !Number.isFinite(value) || value < bucket.lo) return false;
  if (bucket.hi === Number.POSITIVE_INFINITY) return true;
  if (bucket.hiExclusive) return value < bucket.hi;
  return value <= bucket.hi;
}

export function observedCountBucketIndex(options, actual) {
  const buckets = options.map(parseCountBucket);
  if (buckets.some((bucket) => bucket === null) || !Number.isFinite(actual)) return -1;
  const candidates = [actual];
  if (Math.abs(actual - Math.round(actual)) < 1e-6) candidates.push(Math.round(actual));
  for (const value of candidates) {
    for (let index = 0; index < buckets.length; index += 1) {
      if (bucketContains(buckets[index], value)) return index;
    }
  }
  return -1;
}

export function formatLedgerCount(value) {
  if (!Number.isFinite(value)) return "";
  const whole = Math.abs(value - Math.round(value)) < 1e-6;
  return value.toLocaleString("en-GB", {
    maximumFractionDigits: whole ? 0 : 2,
    minimumFractionDigits: whole ? 0 : 2,
  });
}

function chartRows(options, shares, observedIndex) {
  return options.map((label, index) => {
    const percent = shares[index] * 100;
    return {
      id: `bucket-${index}`,
      label: observedIndex === index ? `${label} (observed)` : label,
      value: percent,
      valueLabel: `${percent.toFixed(1)}%`,
    };
  });
}

function countCaption(numeric) {
  const unit = typeof numeric.unit === "string" ? numeric.unit.trim() : "";
  const observed = Number.isFinite(numeric.actual) ? formatLedgerCount(numeric.actual) : "";
  const predicted = Number.isFinite(numeric.point) ? formatLedgerCount(numeric.point) : "";
  const parts = [];
  if (observed) parts.push(unit ? `Observed ${observed} ${unit}` : `Observed ${observed}`);
  if (predicted) parts.push(unit ? `Predicted ${predicted} ${unit}` : `Predicted ${predicted}`);
  return parts.length ? `${parts.join(". ")}.` : "";
}

/**
 * @returns {null | {
 *   distribution: object,
 *   chart: object,
 *   muted: number[],
 *   caption: string,
 *   ariaLabel: string,
 *   observedIndex: number,
 * }}
 */
export function ledgerNumericBucketModel(entry, score) {
  const options = entry?.question?.options;
  const shares = entry?.forecast;
  if (!Array.isArray(options) || !isShareDistribution(shares, options.length)) return null;
  if (score?.status !== "scored_numeric") return null;
  if (score.released_values_public === false) return null;
  const numeric = score.numeric;
  if (!numeric || (!Number.isFinite(numeric.actual) && !Number.isFinite(numeric.point))) return null;
  if (options.some((label) => parseCountBucket(label) === null)) return null;

  const observedIndex = Number.isFinite(numeric.actual)
    ? observedCountBucketIndex(options, numeric.actual)
    : -1;
  const rows = chartRows(options, shares, observedIndex);
  const muted = observedIndex < 0
    ? []
    : options.map((_, index) => index).filter((index) => index !== observedIndex);
  const caption = countCaption(numeric);
  const distribution = {
    kind: "horizontal",
    label: "",
    unit: "percent",
    scaleRange: [0, 100],
    data: rows,
  };
  return {
    distribution,
    chart: { ...distribution, label: caption, data: rows },
    muted,
    caption,
    ariaLabel: caption
      ? `Forecast probability by outcome range. ${caption}`
      : "Forecast probability by outcome range",
    observedIndex,
  };
}
