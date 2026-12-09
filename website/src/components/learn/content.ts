/* Study-guide copy. Every figure is imported from data/project.ts or quoted from the
   Phase 2 deck, notebook or Q&A preparation notes. Nothing here is a new result. */
import { baseline, campaign, dataset, ecb, fmt, importance, methodsSkipped, models, otherModels, testResult, threshold, timeSplit, imbalance, preprocessingTests, kbest, sensitivity } from '../../data/project'

const m = (name: string) => models.find((x) => x.name === name)!
const gb = m('Gradient Boosting'), rf = m('Random Forest'), tree = m('Decision Tree'), lr = m('Logistic Regression'), knn = m('kNN')
const tGb = timeSplit.models[0], tRf = timeSplit.models[1], tLr = timeSplit.models[2]
const a = fmt.auc, n = fmt.int
const rbf = otherModels.find((o) => o.name === 'RBF SVM')!
const vote = otherModels.find((o) => o.name.startsWith('Soft'))!
const none = imbalance[0], bal = imbalance[1]

export type Decision = { id: string; short: string; title: string; figure: string; figureLabel: string; did: string; why: string; how: string; means: string; notChosen: string }

export const decisions: Decision[] = [
  {
    id: 'duration', short: 'Drop call duration', title: 'We threw away the strongest column',
    figure: `${dataset.inputsUsed}`, figureLabel: 'inputs left, all known before dialling',
    did: 'We removed call duration (how many seconds the call lasted) before any modelling.',
    why: 'The model has to decide before anyone dials. Duration is only known after the call ends, and every 0-second call is a "no". A model that used it would look brilliant and be useless on the day.',
    how: 'This kind of mistake is called leakage: information from the future (or from the answer itself) sneaks into the inputs. The test is simple. For each column ask: would the bank know this at the moment it chooses whom to call?',
    means: 'Our scores are lower than many published results on this dataset, and they are honest. Duration comes back once, afterwards, to count phone hours saved. It is never a model input.',
    notChosen: 'Keeping duration "just to compare". Any number it produced would describe a model the bank could never run.',
  },
  {
    id: 'unknown', short: 'Keep "unknown"', title: 'We kept "unknown" as an answer, and replaced the 999 code',
    figure: '5.2%', figureLabel: 'subscribe when default status is unknown, against 12.9% for "no"',
    did: `We left "unknown" as its own category in six columns, turned the pdays code 999 into a simple contacted-before flag, and removed ${dataset.duplicates} exact duplicate rows.`,
    why: `"Unknown" is information: a client the bank knows less about behaves differently. And 999 is a label for "never contacted" (${n(dataset.pdays999)} rows), not a wait of 999 days. Left as a number it would mislead any model that measures distance.`,
    how: 'These are row-by-row rules. They look at one row at a time and learn nothing from the rest of the data, so applying them before the split cannot leak.',
    means: `We tested the alternative. Filling "unknown" with the most common value left logistic regression at ${a(preprocessingTests[0].logistic!)} and made kNN worse (${a(preprocessingTests[0].knn)} to ${a(preprocessingTests[1].knn)}).`,
    notChosen: 'Imputation. There are no empty cells to fill, and overwriting "unknown" throws away a signal.',
  },
  {
    id: 'pipeline', short: 'One pipeline, one test', title: 'Everything that learns lives inside one pipeline, and the test set is opened once',
    figure: `${n(dataset.test)}`, figureLabel: `clients held out; ${n(dataset.train)} used for everything else`,
    did: 'We split 80/20, keeping the 11.3% yes-rate in both parts. Scaling, one-hot encoding and resampling all sit inside a scikit-learn pipeline. The test set stayed closed until the model and the threshold were fixed.',
    why: 'If the scaler or encoder sees validation rows, the score is flattering and wrong. If the test set is used to pick anything, it stops being a fair exam.',
    how: `Five-fold cross-validation cuts the training set into five parts, trains on four and scores the fifth, five times. Because preprocessing is inside the pipeline it is refit on each training part, so no validation row influences training. One-hot encoding turns the 19 columns into ${dataset.encodedInputs} model inputs.`,
    means: `Cross-validation promised ${a(testResult.cvAuc)} and the test set gave ${a(testResult.auc)}. The two agree, so the process was honest.`,
    notChosen: 'Scaling or resampling the whole table first, then splitting. Simpler to write, and it leaks.',
  },
  {
    id: 'metric', short: 'Score the ranking', title: 'We judged the ranking with ROC AUC, not accuracy',
    figure: `${baseline.nullAccuracy}%`, figureLabel: 'accuracy from saying "no" to everyone, which finds nobody',
    did: 'We used ROC AUC for every comparison and every search. Precision, recall and confusion matrices come in later, for the call or skip decision.',
    why: `Only 11.3% subscribe, so a model that never says yes is ${baseline.nullAccuracy}% accurate. Default logistic regression reaches ${baseline.lrAccuracy.toFixed(1)}%. Accuracy rewards saying no. The bank does something else: it sorts the list and calls from the top.`,
    how: `AUC asks one question. Take one subscriber and one non-subscriber at random: how often does the model give the subscriber the higher score? ${a(baseline.nullAuc)} is a coin flip, 1.000 is perfect, and it needs no cut-off.`,
    means: `The numbers to beat were ${a(baseline.nullAuc)} (no model) and ${a(baseline.lrAuc)} ± ${a(baseline.lrAucStd)} (default logistic regression).`,
    notChosen: 'Accuracy and F1 both need a threshold first. PR AUC is a fair alternative for rare targets; we stayed with ROC AUC as taught in class and reported precision and recall at the chosen threshold.',
  },
  {
    id: 'models', short: 'Compare, then tune', title: 'Seven models with the same folds, then tuning',
    figure: `${a(tree.def)} to ${a(tree.tuned)}`, figureLabel: 'decision tree, before and after tuning',
    did: 'Logistic regression, kNN, Naive Bayes, linear SVM, decision tree, random forest and gradient boosting all got the same preprocessing and the same five folds. We then tuned five of them with grid and randomized search, and tried an RBF SVM on a 6,000-row sample with a halving search.',
    why: 'Default settings are not a fair race. An unlimited tree keeps splitting until it has memorised the training rows, and kNN with 5 neighbours listens to noise.',
    how: `Tuning limits how closely a model may fit. The tree was capped at depth 8 with at least 20 clients per leaf. kNN went to 600 neighbours: with a rare, noisy target, a small neighbourhood is unstable. Logistic regression did not move (${a(lr.def)} to ${a(lr.tuned)}) because with 33,000 rows and 62 inputs there was no overfitting to fix.`,
    means: `After tuning the five models sit within 0.02 of each other: boosting ${a(gb.tuned)}, forest ${a(rf.tuned)}, tree ${a(tree.tuned)}, logistic ${a(lr.tuned)}, kNN ${a(knn.tuned)}. Boosting leads the forest by 0.004, which is smaller than the fold-to-fold spread of ${a(gb.tunedStd)}.`,
    notChosen: `The RBF SVM (${a(rbf.auc)} against ${a(0.779)} for logistic regression on the same rows), a soft vote of the top three (${a(vote.auc)}, no better), and class-imbalance fixes, which left AUC between 0.789 and 0.792.`,
  },
  {
    id: 'threshold', short: 'Threshold from costs', title: 'Call when P(yes) is above 0.09, not 0.50',
    figure: a(threshold.tuned).slice(0, 4), figureLabel: 'threshold chosen from call costs',
    did: `We assumed a call costs 1 and a subscription is worth ${threshold.saleValue} calls, then let cross-validation on the training set pick the threshold that earns the most per client.`,
    why: 'A ranking is not a decision. Someone has to say where the list stops. The default 0.50 would call almost nobody, because few clients ever reach a 50% chance.',
    how: `A call is worth making when P(yes) × ${threshold.saleValue} is more than 1, so the arithmetic says ${threshold.analytic.toFixed(2)}. The tuned value came out at ${threshold.tuned.toFixed(2)}. The two agreeing shows the profit curve is flat near the top. It does not, by itself, show the probabilities are calibrated.`,
    means: `Profit per client is ${threshold.profitTuned} at ${threshold.tuned.toFixed(2)}, ${threshold.profitDefault} at 0.50 and ${threshold.profitCallAll} for calling everyone. Anything from ${threshold.flatFrom.toFixed(2)} to ${threshold.flatTo.toFixed(2)} is within 5% of the best, so the exact value is not critical.`,
    notChosen: 'Class weights, undersampling and SMOTE. They raise recall by lowering precision, which is what moving the threshold does, without the extra machinery.',
  },
  {
    id: 'time', short: 'Test over time', title: 'We tested on the future, and it changed our recommendation',
    figure: a(tGb.later), figureLabel: `gradient boosting on later calls, down from ${a(tGb.random)}`,
    did: 'We shuffled each column to see what the model relies on, then retrained on the earliest 80% of calls and scored the latest 20%.',
    why: `The file is in date order and the world changed inside it. The yes-rate is ${timeSplit.earlier.yesRate.toFixed(0)}% in the earlier rows and ${timeSplit.later.yesRate.toFixed(0)}% in the later ones. A random split mixes both periods and hides that.`,
    how: `Shuffling a column breaks its link to the answer; the drop in AUC shows how much the model leaned on it. The biggest drops are economy columns (number employed ${importance[0].v.toFixed(3)}), which are identical for everyone called in the same weeks. Age, job, marital status, education and loans each move AUC by less than 0.001.`,
    means: `On later calls boosting falls to ${a(tGb.later)}, the forest to ${a(tRf.later)} and logistic regression to ${a(tLr.later)}. The winner becomes the loser. The later period has interest rates below anything in training (${timeSplit.later.euribor} against ${timeSplit.earlier.euribor}), and trees cannot split beyond values they have seen.`,
    notChosen: `Dropping the economy and month columns. We tried: random-split AUC falls to ${a(timeSplit.withoutPeriodColumns.random)} and later-period AUC is ${a(timeSplit.withoutPeriodColumns.later)}, still below logistic regression. We measured the problem. We could not fix it.`,
  },
]

export const glossary: { term: string; plain: string }[] = [
  { term: 'Leakage', plain: 'Using information the model would not have at decision time. Our example: call duration, known only after the call.' },
  { term: 'Pipeline', plain: 'One object that holds the preprocessing and the model, so every step is fitted on training rows only.' },
  { term: 'Cross-validation', plain: 'Train on four fifths of the training set, score the remaining fifth, repeat five times and average. It estimates how a model does on rows it has not seen.' },
  { term: 'ROC AUC', plain: `How often a random subscriber is scored above a random non-subscriber. 0.5 is chance. Ours is ${a(testResult.auc)} on the test set.` },
  { term: 'Precision', plain: `Of the clients we call, the share who subscribe. Also the hit rate: ${(testResult.at009.precision * 100).toFixed(1)}% at our threshold.` },
  { term: 'Recall', plain: `Of all the clients who would subscribe, the share we reach: ${(testResult.at009.recall * 100).toFixed(1)}% at our threshold.` },
  { term: 'Threshold', plain: `The score above which we call. Ours is ${threshold.tuned.toFixed(2)}, set from costs.` },
  { term: 'Overfitting', plain: `Memorising the training rows instead of the pattern. The default tree scored ${a(tree.def)} because of it.` },
  { term: 'Regularisation', plain: 'A penalty that keeps a model simple. Lasso can push coefficients to exactly zero, ridge shrinks them. Our best logistic regression used lasso with C = 0.1.' },
  { term: 'Bootstrap', plain: `Refit the model on resampled copies of the training set to see how much a score wobbles. Over ${testResult.bootstrap.refits} refits, boosting beat logistic regression by ${testResult.bootstrap.diff} on average.` },
  { term: 'Permutation importance', plain: 'Shuffle one column and measure how far AUC drops. It shows what the model relies on, not what causes subscriptions.' },
  { term: 'Class weights', plain: 'Telling the model that mistakes on the rare class count for more.' },
  { term: 'SMOTE', plain: 'Creating synthetic examples of the rare class by blending real ones. It did not improve our ranking.' },
  { term: 'One-hot encoding', plain: `Turning a text column into one 0/1 column per category. It is how 19 columns become ${dataset.encodedInputs} inputs.` },
]

export type QA = { group: string; q: string; a: string }
const G = { data: 'Problem and data', metric: 'Metric and validation', methods: 'Methods', business: 'Business result', challenge: 'Biggest challenge' }
const s10 = sensitivity.find((s) => s.worth === 10)!

export const questions: QA[] = [
  { group: G.data, q: 'Why drop duration? It is the strongest predictor in this dataset.', a: 'It is only known after the call ends, and every 0-second call is a "no". Our model has to decide before dialling, so using it would be leakage.' },
  { group: G.data, q: 'Why keep "unknown" instead of imputing?', a: `"Unknown" is informative: clients with unknown default status subscribe 5.2% of the time against 12.9% for "no". We tested most-frequent imputation: logistic regression did not move (${a(preprocessingTests[0].logistic!)}) and kNN got worse (${a(preprocessingTests[0].knn)} to ${a(preprocessingTests[1].knn)}).` },
  { group: G.data, q: 'Could cleaning before the split leak?', a: 'No. Dropping duplicates, dropping duration and turning pdays = 999 into a flag are row-by-row rules that learn nothing from the data. Everything that learns (scaler, encoder, samplers, feature selection) is inside the pipeline and refit in each fold.' },
  { group: G.data, q: 'You removed 12 duplicates. Does that matter?', a: `Very little. ${dataset.duplicates} of ${n(dataset.rows)} rows were exact copies, leaving ${n(dataset.rowsAfterCleaning)}. We removed them so the same row cannot sit in both training and test. The subscription rate stays at 11.3%.` },
  { group: G.data, q: 'Where does the data come from?', a: `The UCI Bank Marketing dataset, documented by Moro, Cortez and Rita (2014): ${n(dataset.rows)} phone contacts from one Portuguese bank, ${dataset.period}, in date order. Five economic indicators come from Banco de Portugal.` },

  { group: G.metric, q: 'Why ROC AUC and not accuracy or F1?', a: `The bank ranks clients and calls from the top, so we judge the ranking. Accuracy is misleading: predicting "no" for everyone scores ${baseline.nullAccuracy}%. The call or skip cut-off is a separate decision that we set from costs.` },
  { group: G.metric, q: 'Why not PR AUC, given the imbalance?', a: 'Fair alternative. We used ROC AUC as covered in class and reported precision and recall at the chosen threshold. The business tables (hit rate, subscribers reached) carry the precision and recall story.' },
  { group: G.metric, q: 'Is gradient boosting really better than logistic regression?', a: `Slightly. Paired bootstrap, ${testResult.bootstrap.refits} refits: mean difference ${testResult.bootstrap.diff} AUC, middle 95% from ${testResult.bootstrap.diffLo} to ${testResult.bootstrap.diffHi}, boosting ahead in all 20. Consistent but under one AUC point. In cross-validation its lead over the random forest (0.004) is inside the fold spread (${a(gb.tunedStd)}).` },
  { group: G.metric, q: 'Did you overfit?', a: `Mildly. Training AUC ${a(testResult.trainAuc)}, cross-validation ${a(testResult.cvAuc)}, test ${a(testResult.auc)}. Cross-validation and test agree, so cross-validation was honest.` },
  { group: G.metric, q: 'How many times did you use the test set?', a: 'The model and the threshold were fixed before the test set was read, and nothing was re-selected afterwards. The business replay and the permutation importance re-read the same test rows as diagnostics on the frozen model.' },

  { group: G.methods, q: 'Why did SMOTE and class weights not help?', a: `They do not change the ranking (AUC 0.789 to 0.792). They move recall from ${none.recall.toFixed(2)} to ${bal.recall.toFixed(2)} by lowering precision from ${none.precision.toFixed(2)} to ${bal.precision.toFixed(2)}, which is what lowering the threshold does. We set the threshold from costs instead. Plain SMOTE also interpolates one-hot columns; SMOTENC would be the proper variant.` },
  { group: G.methods, q: 'How was the 0.09 threshold chosen? Is the 10 to 1 value real?', a: `TunedThresholdClassifierCV with a profit scorer, five-fold cross-validation on training data only. The 10 to 1 value is an assumption; we do not have the bank's figures. The analytic threshold is 1/10 = 0.10 and the tuned one is 0.09. Any threshold from 0.08 to 0.20 is within 5% of the best, so the profit curve is flat near the optimum. We also varied the value from 3 to 40.` },
  { group: G.methods, q: 'Does 0.09 agreeing with 0.10 prove the probabilities are calibrated?', a: 'No. It shows the profit curve is flat near the optimum, so the exact threshold is not critical. We did not compute a calibration measure such as a Brier score.' },
  { group: G.methods, q: 'Why tune kNN up to k = 600?', a: `The data is noisy and the target is rare, so small neighbourhoods are unstable. Cross-validated AUC kept rising with k and peaked at 600 (${a(knn.tuned)}), inside the grid, not at its edge.` },
  { group: G.methods, q: 'Why HistGradientBoosting rather than XGBoost?', a: 'It is the gradient boosting model in scikit-learn, it is fast on 33,000 rows and it fits in the same pipeline and search loop as every other model. XGBoost is the same family of model, so we did not expect a different answer.' },
  { group: G.methods, q: 'Which methods from class did you skip, and why?', a: methodsSkipped.map((x) => `${x.m}: ${x.why.charAt(0).toLowerCase()}${x.why.slice(1)}.`).join(' ') },
  { group: G.methods, q: 'Why is the RBF SVM only on 6,000 rows?', a: `Kernel SVM training time grows faster than linearly with rows. On the same 6,000 rows and folds it scored ${a(rbf.auc)} against 0.779 for logistic regression, so we did not scale it up.` },
  { group: G.methods, q: 'Did feature selection help?', a: `No. SelectKBest with 15 inputs scores ${a(kbest.find((k) => k.k === 15)!.auc)} and all 62 score ${a(kbest.find((k) => k.k === 62)!.auc)}. Lasso agrees. Nothing to gain, so we kept everything.` },

  { group: G.business, q: 'What exactly would the bank have gained?', a: `On the ${n(campaign.all.calls)} test clients: ${n(campaign.model.calls)} calls instead of ${n(campaign.all.calls)}, ${campaign.model.subs} of ${campaign.all.subs} subscribers kept (${campaign.kept}%), hit rate ${campaign.model.hit}% instead of ${campaign.all.hit}%, about ${campaign.hoursSaved} fewer hours on the phone (${campaign.model.hours} against ${campaign.all.hours}, from real call durations). The cost: ${campaign.missed} subscribers missed.` },
  { group: G.business, q: 'Is that just from calling fewer people?', a: `No. The same ${n(campaign.random.calls)} calls to random clients reach ${campaign.random.subs} subscribers; the model reaches ${campaign.model.subs}, which is ${campaign.lift} times as many.` },
  { group: G.business, q: 'Why is the random baseline 218 subscribers?', a: `It is one random draw of ${n(campaign.random.calls)} clients, and about 11% of any random group subscribes. The final deck reports ${campaign.random.subs} (${campaign.lift} times fewer than the model). The notebook's printed run drew a different random sample and shows 234, or 2.7 times. The deck figure is the final one, and either way the model finds far more than chance.` },
  { group: G.business, q: 'What if a subscription is not worth 10 calls?', a: `We varied it. Worth 3 to 5 calls: calling everyone loses money and the model is the only profitable plan. Worth 10: the model earns ${n(s10.model)} call-costs against ${n(s10.all)}, about four times as much. Worth 40: the model calls almost everyone and adds nothing. It matters most when calls are expensive.` },
  { group: G.business, q: 'What did the ECB data add?', a: `Real 2008 to 2010 context. Portuguese banks paid households ${ecb.may2008.deposit}% on new one-year deposits in May 2008 against a Euribor of ${ecb.may2008.euribor}%, and ${ecb.nov2010.deposit}% in November 2010 against ${ecb.nov2010.euribor}%. Deposits went from cheaper than interbank funding to dearer, so the value of a subscription changed during the campaign and one fixed value is a simplification.` },

  { group: G.challenge, q: 'Why does gradient boosting collapse on later calls?', a: `The later 20% of rows has economic values below anything in the earlier 80% (Euribor ${timeSplit.later.euribor} against ${timeSplit.earlier.euribor}) and a subscription rate of ${timeSplit.later.yesRate.toFixed(0)}% against ${timeSplit.earlier.yesRate.toFixed(0)}%. Trees split on cut-offs seen in training and cannot extrapolate; logistic regression extends its line and holds ${a(tLr.later)}. Boosting goes from ${a(tGb.random)} to ${a(tGb.later)}, the forest to ${a(tRf.later)}.` },
  { group: G.challenge, q: 'Why not just drop the economic columns?', a: `We tried: random-split AUC falls to ${a(timeSplit.withoutPeriodColumns.random)} and later-period AUC is ${a(timeSplit.withoutPeriodColumns.later)}, better than ${a(tGb.later)} but still below logistic regression. Other columns shift over time too.` },
  { group: G.challenge, q: 'Is the time-split test clean?', a: 'No, and we say so. Hyperparameters were tuned on a random split that includes later rows. It is a diagnostic, not a clean future test.' },
  { group: G.challenge, q: 'What would a clean time test look like?', a: 'Tune only on the earlier period, for example with a time-series split, then score the later period once. With more time we would also retrain on a rolling window.' },
  { group: G.challenge, q: 'So which model do you recommend?', a: 'Gradient boosting has the best test score. For a new period we would start with logistic regression: under one AUC point lower, more stable over time, easier to explain. That is a judgment from the time check, not from the test set.' },
  { group: G.challenge, q: 'What would you do with more time?', a: 'Tune inside a time-ordered split, retrain on a rolling window, replace period-level columns with features that vary between clients on the same day, and get real cost and margin figures from the bank.' },
  { group: G.challenge, q: 'Is this causal? Should the bank call on mobiles or in certain months?', a: 'No. It is prediction. For example, repeated calls look bad partly because the bank stops calling people who say yes.' },
]
export const questionGroups = Object.values(G)
