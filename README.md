<div align="center">

<a href="https://who-should-the-bank-call.vercel.app">
  <img src="docs/img/home-1-desk.webp" alt="Landing page of the project website: a call centre at night with a ringing orange phone and the title 'Who should the bank call?'" width="100%">
</a>

# Who should the bank call?

**Ranking 41,188 telemarketing calls so a bank can skip most of the ones that end in "no".**

BA810 Supervised Machine Learning · Team B1-09 · Boston University Questrom School of Business · Fall 2026

[![Live site](https://img.shields.io/badge/live_site-who--should--the--bank--call.vercel.app-0a1a44?style=flat-square&logo=vercel&logoColor=white)](https://who-should-the-bank-call.vercel.app)
[![Open in Colab](https://img.shields.io/badge/notebook-open_in_Colab-f9ab00?style=flat-square&logo=googlecolab&logoColor=white)](https://colab.research.google.com/drive/18L4Dq4t1PFEWqSj7ntI44SM-MpdBt2QJ)
[![Slides](https://img.shields.io/badge/slides-18_with_narration-2a5be0?style=flat-square&logo=googleslides&logoColor=white)](https://who-should-the-bank-call.vercel.app/present)

![Python](https://img.shields.io/badge/python-3.13-3776ab?style=flat-square&logo=python&logoColor=white)
![scikit-learn](https://img.shields.io/badge/scikit--learn-1.5+-f7931e?style=flat-square&logo=scikitlearn&logoColor=white)
![imbalanced-learn](https://img.shields.io/badge/imbalanced--learn-SMOTE-4c9a2a?style=flat-square)
![pandas](https://img.shields.io/badge/pandas-150458?style=flat-square&logo=pandas&logoColor=white)
![React](https://img.shields.io/badge/react-19-20232a?style=flat-square&logo=react&logoColor=61dafb)
![three.js](https://img.shields.io/badge/three.js-r187-000000?style=flat-square&logo=threedotjs&logoColor=white)
![Test ROC AUC](https://img.shields.io/badge/test_ROC_AUC-0.802-257de0?style=flat-square)
[![Data](https://img.shields.io/badge/data-UCI_Bank_Marketing-8a2be2?style=flat-square)](https://archive.ics.uci.edu/dataset/222/bank+marketing)

[Adham Elkhouly](#team) · [Juan Duque](#team) · [Pushan Parihar](#team)

</div>

---

## The short version

A Portuguese bank sold term deposits over the phone between May 2008 and November 2010. About 9 calls in 10
ended without a subscription. We built a model that scores each client before the call, so the campaign
manager can start from the top of the list instead of calling everybody.

On the 8,236 clients we held out:

| | Calls | Subscribers reached | Hit rate | Hours on the phone |
|---|--:|--:|--:|--:|
| Call everyone (what the bank did) | 8,236 | 928 | 11.3% | 589 |
| **Our model, threshold 0.09** | **1,942** | **624** | **32.1%** | **148** |
| Same number of calls, picked at random | 1,942 | 218 | 11.2% | 141 |

So roughly a quarter of the calls keeps two thirds of the subscriptions. It also loses 304 subscribers,
and we try not to hide that anywhere in the project.

The part we did not expect: the model is mostly reading the economy, not the client. When we trained on
the earlier calls and scored the later ones, our best model became our worst. More on that
[below](#the-biggest-challenge-time).

## Contents

- [What is in this repo](#what-is-in-this-repo)
- [The data](#the-data)
- [How we set it up](#how-we-set-it-up)
- [Results](#results)
- [The biggest challenge: time](#the-biggest-challenge-time)
- [What we would tell the bank](#what-we-would-tell-the-bank)
- [The website](#the-website)
- [Run it yourself](#run-it-yourself)
- [Limitations](#limitations)
- [Team](#team)
- [Sources](#sources)

## What is in this repo

```
.
├── notebooks/
│   └── BA810_Phase2.ipynb        the whole analysis, with outputs (19 sections)
├── reports/
│   ├── phase1_proposal.pdf       two-page proposal
│   ├── phase1_notebook.pdf       first look at the data
│   └── BA810_Phase2_Presentation_FINAL.pptx
├── website/                      the companion site (Vite + React + three.js)
├── docs/
│   ├── figures/                  charts in this README + the script that draws them
│   └── img/                      screenshots
└── requirements.txt
```

The raw CSV is not in the repo. It is a free download from UCI, see [Run it yourself](#run-it-yourself).

## The data

[UCI Bank Marketing](https://archive.ics.uci.edu/dataset/222/bank+marketing), the `bank-additional-full.csv`
file, documented by Moro, Cortez and Rita (2014). One row is one client's last call in a campaign.

| | |
|---|---|
| Rows | 41,188 (41,176 after removing 12 exact duplicates) |
| Columns | 20 inputs + the outcome `y` (10 numeric, 11 categorical counting `y`) |
| Said yes | 4,640 clients, 11.3% |
| Period | May 2008 to November 2010, one bank, in date order |
| Extra columns | five economic indicators from Banco de Portugal (Euribor, employment, prices, confidence) |

Three things about this file shaped most of our decisions:

1. **`duration` has to go.** Call length predicts the outcome very well, but you only know it after you
   hang up. We dropped it before doing anything else.
2. **`"unknown"` is information, not missing data.** Clients whose default status is unknown subscribe
   at 5.2%, against 12.9% for a recorded "no". We kept it as its own category. Imputing it made kNN worse
   (0.772 to 0.766) and did nothing for logistic regression.
3. **The file is in date order, and the world changed while it was being collected.**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/figures/calendar-dark.png">
  <img src="docs/figures/calendar-light.png" alt="Two line charts over the row order of the file. Subscription rate per 2,000-call block rises from 2.2% to 51.9%. Euribor stays near 4.9% for the first 22,000 rows and then falls to about 0.9%." width="820">
</picture>

The subscription rate goes from about 2% in the first 2,000 calls to over 50% in the last 2,000, while
Euribor falls from near 5% to under 1%. We are not claiming one causes the other. We are saying a model
trained on this file can get a long way just by knowing what month it is.

A few groups do say yes much more often (65.0% of clients who subscribed in an earlier campaign, 47.2% of
clients aged 66 and over, 31.8% of students), but they are small. Earlier subscribers are 1,109 of the
32,940 training clients.

## How we set it up

```mermaid
flowchart LR
    A[41,188 raw rows] --> B[Drop duplicates<br/>and duration]
    B --> C[pdays = 999<br/>becomes a 0/1 flag]
    C --> D{Stratified<br/>80 / 20 split}
    D -->|32,940| E[Training set]
    D -->|8,236| F[Test set<br/>locked away]
    E --> G[Pipeline:<br/>scale + one-hot<br/>62 inputs]
    G --> H[5-fold CV<br/>9 model families]
    H --> I[Tune<br/>grid / random / halving]
    I --> J[Pick threshold<br/>from call costs]
    J --> K[Score the test set]
    F --> K
```

Everything that learns from data (scaler, encoder, SelectKBest, SMOTE) sits inside a scikit-learn or
imbalanced-learn pipeline, so it is refit on each training fold. The test set is first touched in section 13
of the notebook, after the model and the threshold are fixed.

**Why ROC AUC and not accuracy.** Predicting "no" for everyone is 88.7% accurate and finds zero
subscribers. Default logistic regression gets 90.0%, which sounds like progress and mostly is not. The
bank needs a ranking, so we compared models on ROC AUC and only chose a threshold at the end.

## Results

### Which models worked

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/figures/models-dark.png">
  <img src="docs/figures/models-light.png" alt="Dumbbell chart of cross-validated ROC AUC with default and tuned settings. Gradient boosting 0.803 to 0.805, random forest 0.774 to 0.801, decision tree 0.630 to 0.793, logistic regression 0.791 unchanged, kNN 0.732 to 0.787." width="820">
</picture>

Tuning mattered a lot for the models that overfit out of the box. The default decision tree memorised the
training set (0.630) and a depth limit of 8 took it to 0.793. kNN wanted k = 600, far more neighbours than
we would have guessed. Logistic regression did not move at all.

After tuning, the top five are within 0.02 of each other. Gradient boosting's lead over logistic regression
is small but consistent: 0.006 AUC on average over 20 paired bootstrap refits (middle 95%: 0.003 to 0.011),
and ahead in 20 of 20.

Also tried: Naive Bayes (0.767), linear SVM (0.787), an RBF SVM tuned on a 6,000-row sample (0.733, against
0.779 for logistic regression on the same rows) and a soft vote of the top three (0.802, no better than
boosting alone).

### Things from class that did not help

We expected at least one of these to move the ranking. None did.

| Idea | What happened |
|---|---|
| Class weights, undersampling, SMOTE | AUC stays between 0.789 and 0.792. Recall goes from 0.23 to 0.63 because precision drops from 0.66 to 0.35. That is a different threshold, not a better model. |
| Feature selection | The best 15 inputs by SelectKBest score 0.790; all 62 score 0.791. Lasso tells the same story. We kept everything. |
| Imputing `"unknown"` | Slightly worse for kNN, no change for logistic regression. |
| Kernel SVM | Slower and worse than logistic regression on the same sample. |

### From a score to a decision

We assumed a call costs 1 and a subscription is worth 10 calls. That gives an analytic threshold of 0.10;
tuning it on cross-validated profit gave 0.09, and the profit curve is flat from about 0.08 to 0.20, so the
exact value is not delicate. The default 0.50 would have flagged only 372 clients.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/figures/gains-dark.png">
  <img src="docs/figures/gains-light.png" alt="Cumulative gains curve on the test set. At threshold 0.09 the model calls 23.6% of clients and reaches 67.2% of subscribers, well above the diagonal for random calling." width="820">
</picture>

Final model: tuned `HistGradientBoostingClassifier`, **test ROC AUC 0.802** (cross-validation said 0.805,
training 0.84).

| Top of the ranking | Calls | Subscribers reached | Hit rate |
|---|--:|--:|--:|
| 10% | 824 | 44.6% | 50.2% |
| 20% | 1,647 | 64.4% | 36.3% |
| 30% | 2,471 | 71.4% | 26.8% |
| 50% | 4,118 | 83.2% | 18.7% |

The 1-to-10 value is our assumption, not the bank's number, so we reran the campaign for other values.
Profit is in units of one call:

| A subscription is worth | Threshold | Clients called | Subscribers reached | Profit, model | Profit, call everyone |
|--:|--:|--:|--:|--:|--:|
| 3 calls | 0.333 | 9.7% | 43.8% | 418 | -5,452 |
| 5 calls | 0.200 | 14.8% | 59.2% | 1,530 | -3,596 |
| 10 calls | 0.100 | 21.7% | 65.6% | 4,302 | 1,044 |
| 20 calls | 0.050 | 58.3% | 86.9% | 11,316 | 10,324 |
| 40 calls | 0.025 | 99.4% | 99.9% | 28,896 | 28,884 |

The model is worth the most when calls are expensive relative to a sale. Once a subscription is worth 40
calls, you should simply call everyone and the model adds nothing.

## The biggest challenge: time

Permutation importance on the test set says the model leans on the columns that describe the period, not
the person.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/figures/importance-dark.png">
  <img src="docs/figures/importance-light.png" alt="Bar chart of permutation importance. Number employed 0.049 and employment variation rate 0.028 lead. Contact type is the only client or call column in the top four at 0.018." width="820">
</picture>

So we ran the check a random split cannot give you: train on the earliest 80% of rows, score the latest 20%.
In those later rows 30.8% of clients subscribe (6.4% in the earlier part), and Euribor sits between 0.63 and
1.30, lower than anything in the training rows.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/figures/timesplit-dark.png">
  <img src="docs/figures/timesplit-light.png" alt="Dumbbell chart comparing ROC AUC on a random split and on the later 20% of calls. Gradient boosting falls from 0.805 to 0.629, random forest from 0.801 to 0.742, logistic regression from 0.791 to 0.748." width="820">
</picture>

Gradient boosting falls to 0.629 and logistic regression holds at 0.748. Trees cannot split on values they
have never seen, and the later economy is outside the training range. Dropping the period columns helps
boosting on later calls (0.681) but it still trails logistic regression.

We measured this. We did not fix it. This check also reuses hyperparameters that were tuned on all periods,
so treat it as a diagnostic and not as a clean test of the future.

## What we would tell the bank

1. **Rank, then call from the top.** Under our cost assumption that is 1,942 calls instead of 8,236 while
   keeping 67% of subscriptions.
2. **Start with logistic regression, not our "winner".** It gives up less than one AUC point today, held
   up better on later calls and is easier to explain to a campaign manager. This is a judgment call from the
   time check, not something the test set proves.
3. **Retrain often and watch the hit rate.** The model learned from one unusual period. When the economy
   moves, the ranking moves with it.

## The website

We turned the project into a site so that someone who was not in the room can still follow it:
**[who-should-the-bank-call.vercel.app](https://who-should-the-bank-call.vercel.app)**

<table>
  <tr>
    <td width="50%"><img src="docs/img/home-5-campaign.webp" alt="Home page: 8,236 test calls laid out as tiles with a threshold slider and counters for calls made, subscribers reached and missed"></td>
    <td width="50%"><img src="docs/img/explore-6-time-flip.webp" alt="Explore page: chapter 12, the time split, with pillars for each model's AUC on later calls"></td>
  </tr>
  <tr>
    <td><b>Home.</b> The 8,236 test calls as a floor of tiles. Move the threshold and watch calls, hits and misses change.</td>
    <td><b>Explore.</b> Thirteen chapters of the analysis, each with the chart behind it.</td>
  </tr>
  <tr>
    <td><img src="docs/img/learn-5-tree.webp" alt="Learn page: an interactive decision tree with a depth slider and training versus unseen accuracy"></td>
    <td><img src="docs/img/present.webp" alt="Presentation page: slide 8 of the original deck with narration controls and captions"></td>
  </tr>
  <tr>
    <td><b>Learn.</b> Eight small stations on the methods, a glossary and a quiz. Demos that use made-up points are labelled as illustrations.</td>
    <td><b>Present.</b> Our original 18 slides, exported from PowerPoint, with optional narration per slide.</td>
  </tr>
</table>

Every number on the site comes from `website/src/data/project.ts` and `results.json`, which are aggregates
of the saved test predictions. Nothing is refitted in the browser. Details on the deck player, the
narration and the offline copy are in [`website/README.md`](website/README.md), and third-party photos and
3D models are credited in [`website/ASSET_CREDITS.md`](website/ASSET_CREDITS.md).

## Run it yourself

**Notebook.** The easiest way is [Colab](https://colab.research.google.com/drive/18L4Dq4t1PFEWqSj7ntI44SM-MpdBt2QJ).
To run it locally:

```bash
pip install -r requirements.txt
jupyter lab notebooks/BA810_Phase2.ipynb
```

Download `bank-additional-full.csv` from the [UCI page](https://archive.ics.uci.edu/dataset/222/bank+marketing)
(it is inside `bank-additional.zip`). The first code cell mounts our team Google Drive, so replace those
lines with your own path:

```python
data = pd.read_csv("data/bank-additional-full.csv", sep=";")
```

The full run takes a while because of the searches in section 11. `TunedThresholdClassifierCV` needs
scikit-learn 1.5 or newer.

**Website.**

```bash
cd website
npm install
npm run dev
```

**README charts.**

```bash
python docs/figures/make_figures.py
```

## Limitations

- One bank, 2008 to 2010, in the middle of a financial crisis.
- Call cost and subscription value are our assumptions. Results are in call-costs, not euros.
- We only see clients the bank chose to call, and only their last contact.
- A random split mixes periods and overstates how well this would work next year.
- This is prediction. Nothing here says that changing X causes more subscriptions.

<details>
<summary>Methods from class we skipped, and why</summary>

| Method | Why we skipped it |
|---|---|
| Bayesian search | Fits take seconds and the random-search candidates were already within noise of each other |
| Stepwise selection, RFECV | About 2,000 refits to answer a question lasso had already answered |
| Stacking, XGBoost | Tuned models are within noise; XGBoost is the same family as HistGradientBoosting |
| Cost-complexity pruning | We used depth and leaf-size limits so every model shared one search loop |
| Linear regression, RMSE | The target is yes or no |

</details>

## Team

| | Led | Reviewed |
|---|---|---|
| **Adham Elkhouly** | Data checks, cleaning, split and EDA; metric and baseline; threshold and call costs; business impact and the 2008 to 2010 deposit rates | Pushan's sections |
| **Juan Duque** | Preprocessing pipeline and its comparison; logistic regression, kNN, Naive Bayes; class imbalance; feature selection; the earlier-vs-later check | Adham's sections |
| **Pushan Parihar** | Linear SVM, tree, forest and boosting; tuning, RBF SVM and model choice; test evaluation, bootstrap and saving the model; permutation importance | Juan's sections |

Conclusions and the methods summary were written together. Course instructor: Prof. Nachiketa Sahoo.

Our use of generative AI tools (Claude, ChatGPT, Grammarly) is disclosed in the appendix of the notebook
and at the end of the Phase I proposal, along with how we checked the output.

## Sources

- Moro, S., Cortez, P. and Rita, P. (2014). A data-driven approach to predict the success of bank
  telemarketing. *Decision Support Systems*, 62, 22-31.
- Moro, S., Rita, P. and Cortez, P. (2014). Bank Marketing dataset. UCI Machine Learning Repository (CC BY 4.0).
- European Central Bank, MFI interest rate statistics: new household deposits with agreed maturity up to
  one year, Portugal.
- BA810 lab notebooks; scikit-learn and imbalanced-learn documentation.
