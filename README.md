# AI Predictions Tracker

A publication-grade static scorecard of major AI predictors, their dated public forecasts (2024–2027+), and verified Hit / Partial / Miss / Pending outcomes as of **December 22, 2026**.

Live site (GitHub Pages): [https://ocnarb0.github.io/ai-predictions/](https://ocnarb0.github.io/ai-predictions/)

The site is plain HTML, CSS, and JavaScript. It loads `data/predictions.json` in the browser. No build step is required.

## Local preview

```bash
python3 -m http.server 8000
```

Then open [http://localhost:8000/](http://localhost:8000/). Relative paths keep the same files working under the `/ai-predictions/` GitHub Pages subpath.

## What the site shows

- Summary KPIs computed from the ledger: predictors, total predictions, resolved Hit / Partial / Miss counts, pending 2027+ calls, and primary-source coverage
- A sortable predictor scorecard with outcome accuracy `(hits + 0.5 × partials) / resolved calls`, timing accuracy `(on-time + early) / resolved calls`, and Exact / Directional / Scenario counts
- A 5 × 3 **Forecasting Camps by Track** matrix comparing camps across Capability, Deployment, and Societal Impact; clicking a cell filters the explorer
- An explorer with search, bucket / status / track / specificity / source-tier / category / year / predictor filters, cards view, and a target-year timeline
- Methodology notes and December 2026 verdicts, with source and verdict-evidence links

Predictors with **zero resolved calls** (for example a brand-new 2027 book) are labeled as awaiting a first resolution. They are not scored as 0%. Timing accuracy shows `—` when a predictor has no resolved calls.

## Dataset: `data/predictions.json`

Monthly updates should edit this file only, then refresh the site. Keep every claim, date, status, verdict note, and URL source-backed.

```json
{
  "lastUpdated": "2026-12-22",
  "methodology": "How claims were compiled and graded.",
  "predictors": [
    {
      "id": "stable-predictor-id",
      "name": "Display name",
      "role": "Public role",
      "bucket": "Lab Leaders",
      "stance": "Short stance tag",
      "bio": "One-paragraph bio.",
      "primaryUrl": "https://example.com/"
    }
  ],
  "predictions": [
    {
      "id": "stable-prediction-id",
      "predictorId": "stable-predictor-id",
      "claim": "The dated public claim.",
      "category": "AGI / Capabilities",
      "dateMade": "2025-04",
      "targetDate": "2026-12",
      "targetYear": 2026,
      "status": "pending",
      "sourceTitle": "Original source title",
      "sourceUrl": "https://example.com/source",
      "verdictNote": "December 2026 grading note.",
      "verdictSourceUrl": "https://example.com/evidence",
      "specificity": "exact",
      "timingStatus": "pending",
      "track": "Capability",
      "sourceTier": "primary"
    }
  ]
}
```

### Field notes

| Field | Meaning |
| --- | --- |
| `lastUpdated` | ISO date shown in the header badge |
| `methodology` | Displayed verbatim in the Methodology section |
| `predictors[].bucket` | One of: `Forecasters & Papers`, `Lab Leaders`, `Skeptics`, `Benchmarks & Crowds`, `Creators & Commentators` |
| `predictions[].status` | `hit`, `partial`, `miss`, or `pending` |
| `predictions[].targetYear` | Used by the year filter and timeline (`2028+` groups 2028 and later) |
| `predictions[].specificity` | `exact`, `directional`, or `scenario` |
| `predictions[].timingStatus` | `on-time`, `early`, `late`, `missed`, or `pending` |
| `predictions[].track` | `Capability`, `Deployment`, or `Societal Impact` |
| `predictions[].sourceTier` | `primary` or `secondary` |
| `verdictSourceUrl` | Optional. The Verdict evidence link appears only when this field is present |

### Grading

- **Hit** — the predicted outcome clearly occurred on or before the deadline
- **Partial** — occurred in narrow form, internally only, or slipped modestly
- **Miss** — a 2025 or 2026 deadline passed without the predicted outcome
- **Pending** — the target date is 2027+ or the window is still open

Outcome accuracy on the scorecard is `(hits + 0.5 × partials) / resolved calls`. Timing accuracy is `(on-time + early) / resolved calls`. Pending calls are excluded from both rates.

The tracker is reviewed monthly.

## GitHub Pages

Serve from the `main` branch `/ (root)`. After merging, confirm Pages is enabled for that source so the site publishes at `/ai-predictions/`.
