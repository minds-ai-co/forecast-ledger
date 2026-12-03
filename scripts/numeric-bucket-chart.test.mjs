import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  formatLedgerCount,
  ledgerNumericBucketModel,
  observedCountBucketIndex,
  parseCountBucket,
} from "../assets/js/numeric-bucket-chart.js";

const OPTIONS = [
  "Under 10",
  "10 to 29",
  "30 to 99",
  "100 to 299",
  "300 to 999",
  "1,000 to 2,999",
  "3,000 to 9,999",
  "10,000 or more",
];

test("count ranges accept open-ended totals, including very large counts", () => {
  assert.deepEqual(parseCountBucket("Under 10"), { lo: 0, hi: 10, hiExclusive: true });
  assert.deepEqual(parseCountBucket("1,000 to 2,999"), { lo: 1000, hi: 2999, hiExclusive: false });
  assert.equal(parseCountBucket("10,000 or more").hi, Number.POSITIVE_INFINITY);
  assert.equal(parseCountBucket("1.0 to 1.9 stars"), null);
  assert.equal(observedCountBucketIndex(OPTIONS, 9), 0);
  assert.equal(observedCountBucketIndex(OPTIONS, 10), 1);
  assert.equal(observedCountBucketIndex(OPTIONS, 29), 1);
  assert.equal(observedCountBucketIndex(OPTIONS, 30), 2);
  assert.equal(observedCountBucketIndex(OPTIONS, 999), 4);
  assert.equal(observedCountBucketIndex(OPTIONS, 1000), 5);
  assert.equal(observedCountBucketIndex(OPTIONS, 2999), 5);
  assert.equal(observedCountBucketIndex(OPTIONS, 9999), 6);
  assert.equal(observedCountBucketIndex(OPTIONS, 10000), 7);
  assert.equal(observedCountBucketIndex(OPTIONS, 250000), 7);
  assert.equal(observedCountBucketIndex(OPTIONS, 1_500_000_000), 7);
  assert.equal(formatLedgerCount(1860.84), "1,860.84");
  assert.equal(formatLedgerCount(1500000), "1,500,000");
});

test("each disclosed Bluesky likes and reposts target charts the observed bucket", () => {
  const targets = [
    ["global-bluesky-post-likes-washingtonpost-com-2026-12-01", 59, "30 to 99"],
    ["global-bluesky-post-likes-cnn-com-2026-12-01", 105, "100 to 299"],
    ["global-bluesky-post-likes-nytimes-com-2026-12-01", 32, "30 to 99"],
    ["global-bluesky-post-likes-npr-org-2026-12-01", 76, "30 to 99"],
    ["global-bluesky-post-likes-theonion-com-2026-12-01", 1151, "1,000 to 2,999"],
    ["global-bluesky-post-likes-propublica-org-2026-12-01", 357, "300 to 999"],
    ["global-bluesky-post-reposts-washingtonpost-com-2026-12-01", 9, "Under 10"],
    ["global-bluesky-post-reposts-cnn-com-2026-12-01", 57, "30 to 99"],
    ["global-bluesky-post-reposts-nytimes-com-2026-12-01", 4, "Under 10"],
    ["global-bluesky-post-reposts-npr-org-2026-12-01", 12, "10 to 29"],
    ["global-bluesky-post-reposts-theonion-com-2026-12-01", 153, "100 to 299"],
    ["global-bluesky-post-reposts-propublica-org-2026-12-01", 202, "100 to 299"],
  ];
  for (const [id, actual, bucket] of targets) {
    const forecast = JSON.parse(readFileSync(`forecasts/${id}/mosaic.json`, "utf8"));
    const result = JSON.parse(readFileSync(`results/${id}.json`, "utf8"));
    const model = ledgerNumericBucketModel(forecast.entries[0], result.items[0]);
    assert.ok(model, id);
    assert.equal(model.observedIndex, OPTIONS.indexOf(bucket), id);
    assert.equal(model.distribution.data[model.observedIndex].label, `${bucket} (observed)`);
    assert.equal(model.muted.includes(model.observedIndex), false);
    assert.equal(model.muted.length, OPTIONS.length - 1);
    assert.equal(model.chart.data.length, 8);
    assert.match(model.caption, /^Observed \d.*Predicted /);
    assert.equal(model.caption.includes("\u2014"), false);
    assert.equal(model.ariaLabel.includes("\u2014"), false);
    assert.equal(result.items[0].numeric.actual, actual);
  }
});

test("sealed follower entries and survey or rating questions are not charted", () => {
  const sealed = JSON.parse(readFileSync(
    "forecasts/global-bluesky-followers-washingtonpost-com-2026-12-01/mosaic.json",
    "utf8",
  ));
  assert.equal(sealed.disclosure, "hashes_only");
  assert.equal(ledgerNumericBucketModel(sealed.entries[0], {
    status: "scored_numeric",
    released_values_public: true,
    numeric: { actual: 10, point: 10, unit: "followers" },
  }), null);

  const system1 = JSON.parse(readFileSync("forecasts/gb-system1-xmas-2026-tesco/mosaic.json", "utf8"));
  assert.equal(ledgerNumericBucketModel(system1.entries[0], {
    status: "scored_numeric",
    released_values_public: true,
    numeric: { actual: 3.2, point: 3.4, unit: "System1 stars" },
  }), null);
  assert.equal(ledgerNumericBucketModel(system1.entries[0], {
    status: "scored",
    released_values_public: true,
    numeric: { actual: 3.2, point: 3.4, unit: "System1 stars" },
  }), null);

  const survey = JSON.parse(readFileSync("forecasts/us-economist-yougov-2026-10-30/mosaic.json", "utf8"));
  assert.equal(ledgerNumericBucketModel(survey.entries[0], {
    status: "scored",
    released_values_public: true,
  }), null);

  assert.equal(ledgerNumericBucketModel(survey.entries[0], {
    status: "scored_numeric",
    released_values_public: false,
    numeric: { actual: 10, point: 12, unit: "count" },
  }), null);
});

test("a huge open-ended count still highlights the top bucket", () => {
  const shares = [0.01, 0.02, 0.07, 0.1, 0.2, 0.3, 0.2, 0.1];
  const model = ledgerNumericBucketModel({
    question: { options: OPTIONS },
    forecast: shares,
  }, {
    status: "scored_numeric",
    released_values_public: true,
    numeric: { actual: 875432, point: 1200.5, unit: "Bluesky likes" },
  });
  assert.equal(model.observedIndex, 7);
  assert.equal(model.distribution.data[7].label, "10,000 or more (observed)");
  assert.match(model.caption, /Observed 875,432 Bluesky likes\. Predicted 1,200\.50 Bluesky likes\./);
  assert.equal(model.distribution.data[5].valueLabel, "30.0%");
});
