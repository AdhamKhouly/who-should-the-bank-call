# Differences between the final deck, the notebook and the saved results

Investigated from files only (final PowerPoint, both Phase II notebook copies, the corrections note and
`deck_data.pkl`, the results saved by the run that built the deck). No model was re-run. The PowerPoint
is not modified; the website shows it as exported.

There appear to have been two executions of the notebook. Their test-set predictions for the final model
are identical (test ROC AUC 0.8019; at threshold 0.09: 1,942 flagged, 624 found, 1,318 wasted, 304 missed;
at 0.50: 372 flagged, 231 found), so every headline result agrees. Four secondary figures differ:

| Figure | Final deck | Notebook printed output | Saved results (`deck_data.pkl`) | Status |
|---|---|---|---|---|
| Decision tree, default CV AUC | 0.630 | 0.6304 (table), 0.628 (older prose) | 0.6280 | Deck agrees with the notebook table. The corrections note already replaces 0.628 in the prose. |
| Random forest, default CV AUC | 0.774 | 0.7736 (table), 0.772 (older prose) | 0.7722 | Same as above. |
| Random forest, AUC on the later 20% of calls | 0.742 | 0.7421 (table), 0.738 (older prose) | 0.7384 | Deck agrees with the notebook table. Corrections note replaces 0.738. |
| Subscribers reached by 1,942 random calls | 218 (hit rate 11.2%, 141 h, "2.9×") | 234 (12.0%, 143 h, "2.7×") | 218 | **Unresolved.** Deck and saved results agree with each other; the notebook copy available here prints a different random draw. Both are valid draws of the same baseline (expected value about 219). The website follows the deck. |

Other checks that passed: every text run on all 18 slides (274) appears on the matching exported slide
image; the deck's chart series (EDA rates, 2,000-row blocks, CV profit curve, ROC, gains, permutation
importance, time split) match the saved results to the printed precision.

What to do before submitting: make the notebook PDF and the deck quote the same random baseline
(re-export the notebook from the run that gives 218, or change slide 12 and its note to 234 / 2.7×).
That is the team's decision; nothing here changes either file.
