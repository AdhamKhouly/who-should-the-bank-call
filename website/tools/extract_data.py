"""Build src/data/results.json from the team's saved Phase 2 artefacts.

Input : deck_data.pkl (written by the Phase 2 notebook run that produced the final deck).
Output: aggregates only (curves, counts, tables). No client-level rows are published;
        `rankBits` is the test labels in score order, which is the same information as the ROC curve.
Nothing is refit or re-run here.
Usage : python tools/extract_data.py "<path>/deck_data.pkl"
"""
import sys, json, pickle
import numpy as np
from sklearn.metrics import roc_curve, precision_recall_curve, roc_auc_score

D = pickle.load(open(sys.argv[1], 'rb'))
y = np.asarray(D['y_test']).astype(int); p = np.asarray(D['p_test'])
n, pos = len(y), int(y.sum())
r = lambda a, k=4: [round(float(v), k) for v in a]

order = np.argsort(-p, kind='stable')
ys = y[order]; ps = p[order]
cum = np.cumsum(ys)

# threshold table on the test set (same rule as the notebook: call when p >= t)
tt = []
for t in np.round(np.linspace(0, 1, 101), 2):
    called = p >= t
    tp = int((called & (y == 1)).sum()); fp = int((called & (y == 0)).sum())
    tt.append([float(t), int(called.sum()), tp, fp, pos - tp, n - pos - fp])

fpr, tpr, thr = roc_curve(y, p)
idx = np.unique(np.round(np.linspace(0, len(fpr) - 1, 240)).astype(int))
prec, rec, _ = precision_recall_curve(y, p)
pidx = np.unique(np.round(np.linspace(0, len(prec) - 1, 240)).astype(int))

# cumulative gains, every 0.5% of the list
gains = []
for share in np.linspace(0, 1, 201):
    k = int(round(share * n))
    gains.append([round(float(share), 4), round(float(cum[k - 1] / pos) if k else 0.0, 4)])

bins = np.linspace(0, 1, 41)
h0, _ = np.histogram(p[y == 0], bins); h1, _ = np.histogram(p[y == 1], bins)

eda = {k: {str(i): round(float(v) * (100 if float(s.max()) <= 1 else 1), 1) for i, v in s.items()} for k, s in D['eda'].items()}

out = {
  'test': {'n': n, 'pos': pos, 'auc': round(float(roc_auc_score(y, p)), 4)},
  'rankBits': ''.join(map(str, ys.tolist())),
  'rankScores': r(ps[::8], 3),           # every 8th score in rank order, for the threshold position
  'thresholdTable': tt,                   # [t, called, tp, fp, fn, tn]
  'roc': [[round(float(fpr[i]), 4), round(float(tpr[i]), 4)] for i in idx],
  'pr': [[round(float(rec[i]), 4), round(float(prec[i]), 4)] for i in pidx],
  'gains': gains,
  'hist': {'edges': r(bins, 3), 'no': h0.tolist(), 'yes': h1.tolist()},
  'cvProfit': [[round(float(a), 2), round(float(b), 4)] for a, b in zip(D['thresholds'], D['cv_profit'])],
  'byBlock': [[int(i), round(float(a) * 100, 2), round(float(b), 3)] for i, (a, b) in zip(D['by_block'].index, D['by_block'].values)],
  'eda': eda,
  'bootstrap': {'gb': r(D['gb']), 'lr': r(D['lr'])},
  'depositRate': r(D['deposit_rate'], 2),
  'vote': r(D['vote']),
}
json.dump(out, open('src/data/results.json', 'w'), separators=(',', ':'))
t9 = [x for x in tt if x[0] == 0.09][0]; t5 = [x for x in tt if x[0] == 0.5][0]
print('n', n, 'pos', pos, 'auc', out['test']['auc']); print('t=0.09', t9); print('t=0.50', t5)
for s in (0.1, 0.2, 0.3, 0.5): k = int(round(s * n)); print(s, k, int(cum[k - 1]))
print('eda', json.dumps(eda)[:900]); print('vote mean', np.mean(D['vote']))
d = D['gb'] - D['lr']; print('boot diff', d.mean(), np.percentile(d, [2.5, 97.5]), (d > 0).mean())
