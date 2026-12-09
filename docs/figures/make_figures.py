"""Draws the charts used in the README.

Curves come from website/src/data/results.json (aggregates of our saved test
predictions). The handful of table values below are copied from the notebook
output (sections 8, 11 and 15). Nothing is refitted here.

    python docs/figures/make_figures.py
"""
import json
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(__file__).resolve().parent
res = json.loads((ROOT / "website/src/data/results.json").read_text())

THEMES = {
    "light": dict(bg="#ffffff", text="#191919", soft="#666666", grid="#e4e4e4",
                  blue="#257de0", orange="#f47230", mute="#a8a8a8"),
    "dark": dict(bg="#0d1117", text="#efefef", soft="#9c9c9c", grid="#2a2f37",
                 blue="#338ced", orange="#e76624", mute="#6b6b6b"),
}

# 5-fold CV ROC AUC on the training set: default settings, then tuned (sections 8 and 11)
MODELS = [
    ("Gradient boosting", 0.803, 0.805),
    ("Random forest", 0.774, 0.801),
    ("Decision tree", 0.630, 0.793),
    ("Logistic regression", 0.791, 0.791),
    ("kNN", 0.732, 0.787),
]
# random 80/20 split vs. train on the earliest 80%, score the latest 20% (section 15)
TIME_SPLIT = [
    ("Gradient boosting", 0.805, 0.629),
    ("Random forest", 0.801, 0.742),
    ("Logistic regression", 0.791, 0.748),
]
# permutation importance on the test set, 10 repeats (section 15); True = describes the period
IMPORTANCE = [
    ("Number employed", 0.0492, True),
    ("Employment variation rate", 0.0284, True),
    ("Contact type (mobile / landline)", 0.0185, False),
    ("Consumer price index", 0.0181, True),
    ("Euribor 3-month", 0.0128, True),
    ("Month", 0.0079, True),
    ("Consumer confidence", 0.0046, True),
    ("Calls so far", 0.0039, False),
    ("Weekday", 0.0026, False),
    ("Earlier campaign outcome", 0.0019, False),
]


def style(t):
    plt.rcParams.update({
        "font.family": ["Helvetica Neue", "Helvetica", "Arial", "DejaVu Sans"],
        "font.size": 11,
        "figure.facecolor": t["bg"], "axes.facecolor": t["bg"], "savefig.facecolor": t["bg"],
        "text.color": t["text"], "axes.labelcolor": t["soft"],
        "xtick.color": t["soft"], "ytick.color": t["soft"],
        "axes.edgecolor": t["grid"], "grid.color": t["grid"], "grid.linewidth": 0.8,
        "axes.spines.top": False, "axes.spines.right": False,
        "xtick.major.size": 0, "ytick.major.size": 0,
    })


def title(fig, head, sub, t):
    h = fig.get_figheight()
    fig.text(0.02, 1 - 0.18 / h, head, fontsize=14.5, fontweight="bold", va="top", color=t["text"])
    fig.text(0.02, 1 - 0.50 / h, sub, fontsize=10.5, va="top", color=t["soft"])


def save(fig, name, theme):
    fig.savefig(OUT / f"{name}-{theme}.png", dpi=200)
    plt.close(fig)


def calendar(t, theme):
    rows = [b[0] / 1000 for b in res["byBlock"]]
    rate = [b[1] for b in res["byBlock"]]
    eur = [b[2] for b in res["byBlock"]]
    fig, (a, b) = plt.subplots(2, 1, figsize=(8.6, 5.0), sharex=True,
                               gridspec_kw=dict(hspace=0.28, top=0.80, bottom=0.11, left=0.08, right=0.97))
    title(fig, "Subscriptions took off when interest rates fell",
          "Averages over consecutive blocks of 2,000 calls. The file is in date order, May 2008 to November 2010.", t)
    for ax, y, c, lab in [(a, rate, t["blue"], "Clients who subscribed (%)"),
                          (b, eur, t["orange"], "Euribor 3-month (%)")]:
        ax.plot(rows, y, color=c, lw=2, marker="o", ms=4.5, mec=t["bg"], mew=1)
        ax.set_title(lab, loc="left", fontsize=10.5, color=t["text"], pad=6)
        ax.grid(axis="y")
        ax.set_ylim(0, max(y) * 1.18)
        ax.spines["left"].set_visible(False)
        ax.annotate(f"{y[0]:.1f}", (rows[0], y[0]), textcoords="offset points", xytext=(0, 8), ha="center", fontsize=9.5)
        ax.annotate(f"{y[-1]:.1f}", (rows[-1], y[-1]), textcoords="offset points", xytext=(0, 8), ha="center", fontsize=9.5)
    b.set_xlabel("Row in the file (thousands of calls)")
    save(fig, "calendar", theme)


def dumbbell(t, theme, name, data, head, sub, left_lab, right_lab, xlim):
    fig, ax = plt.subplots(figsize=(8.6, 0.62 * len(data) + 2.0))
    fig.subplots_adjust(top=1 - 1.25 / fig.get_figheight(), bottom=0.75 / fig.get_figheight(), left=0.215, right=0.95)
    title(fig, head, sub, t)
    for i, (m, x0, x1) in enumerate(data):
        y = len(data) - 1 - i
        ax.plot([x0, x1], [y, y], color=t["mute"], lw=2, zorder=1, solid_capstyle="round")
        ax.scatter([x0], [y], s=70, color=t["bg"], edgecolor=t["mute"], linewidth=2, zorder=2)
        ax.scatter([x1], [y], s=80, color=t["blue"], edgecolor=t["bg"], linewidth=1.5, zorder=3)
        lo, hi = min(x0, x1), max(x0, x1)
        if hi - lo < 0.012:
            ax.annotate(f"{x1:.3f}", (hi, y), textcoords="offset points", xytext=(9, -4), fontsize=10)
        else:
            ax.annotate(f"{lo:.3f}", (lo, y), textcoords="offset points", xytext=(-9, -4), ha="right", fontsize=10,
                        color=t["text"] if lo == x1 else t["soft"])
            ax.annotate(f"{hi:.3f}", (hi, y), textcoords="offset points", xytext=(9, -4), fontsize=10,
                        color=t["text"] if hi == x1 else t["soft"])
    ax.set_yticks(range(len(data)))
    ax.set_yticklabels([d[0] for d in data][::-1], fontsize=11, color=t["text"])
    ax.set_ylim(-0.6, len(data) - 0.4)
    ax.set_xlim(*xlim)
    ax.grid(axis="x")
    ax.spines["left"].set_visible(False)
    ax.set_xlabel("ROC AUC")
    ax.scatter([], [], s=70, color=t["bg"], edgecolor=t["mute"], linewidth=2, label=left_lab)
    ax.scatter([], [], s=80, color=t["blue"], label=right_lab)
    ax.legend(loc="lower left", bbox_to_anchor=(-0.27, 1.0), ncol=2, frameon=False, fontsize=10,
              handletextpad=0.3, columnspacing=1.4)
    save(fig, name, theme)


def gains(t, theme):
    g = res["gains"]
    x = [p[0] * 100 for p in g]
    y = [p[1] * 100 for p in g]
    fig, ax = plt.subplots(figsize=(8.6, 5.0))
    fig.subplots_adjust(top=0.80, bottom=0.12, left=0.09, right=0.96)
    title(fig, "A quarter of the calls reaches two thirds of the subscribers",
          "Held-out test set, 8,236 clients ranked by predicted P(yes). 928 of them subscribed.", t)
    ax.plot([0, 100], [0, 100], color=t["mute"], lw=1.5, ls=(0, (4, 3)))
    ax.plot(x, y, color=t["blue"], lw=2.2)
    cx, cy = 1942 / 8236 * 100, 624 / 928 * 100
    ax.plot([cx, cx], [0, cy], color=t["soft"], lw=1, ls=":")
    ax.plot([0, cx], [cy, cy], color=t["soft"], lw=1, ls=":")
    ax.scatter([cx], [cy], s=90, color=t["blue"], edgecolor=t["bg"], linewidth=2, zorder=5)
    ax.text(3.5, 72, "Threshold 0.09\n1,942 calls (23.6%)\n624 subscribers (67.2%)",
            fontsize=10.5, linespacing=1.45, va="bottom")
    ax.annotate("Model ranking", (52, 84.5), textcoords="offset points", xytext=(-6, 10), ha="right",
                fontsize=10.5, fontweight="bold")
    ax.annotate("Calling at random", (70, 70), textcoords="offset points", xytext=(10, -14),
                fontsize=10.5, color=t["soft"])
    ax.set_xlim(0, 100); ax.set_ylim(0, 102)
    ax.set_xticks(range(0, 101, 20)); ax.set_yticks(range(0, 101, 20))
    ax.set_xlabel("Share of clients called, best scores first (%)")
    ax.set_ylabel("Share of subscribers reached (%)")
    ax.grid(True)
    save(fig, "gains", theme)


def importance(t, theme):
    fig, ax = plt.subplots(figsize=(8.6, 5.2))
    fig.subplots_adjust(top=0.76, bottom=0.12, left=0.33, right=0.94)
    title(fig, "The model learned when to call more than whom to call",
          "Permutation importance on the test set: drop in ROC AUC when one column is shuffled (10 repeats).", t)
    n = len(IMPORTANCE)
    for i, (lab, v, period) in enumerate(IMPORTANCE):
        y = n - 1 - i
        ax.barh(y, v, height=0.62, color=t["blue"] if period else t["orange"])
        ax.annotate(f"{v:.3f}", (v, y), textcoords="offset points", xytext=(6, -4), fontsize=10)
    ax.set_yticks(range(n))
    ax.set_yticklabels([d[0] for d in IMPORTANCE][::-1], fontsize=10.5, color=t["text"])
    ax.set_xlim(0, 0.056)
    ax.grid(axis="x")
    ax.set_axisbelow(True)
    ax.spines["left"].set_color(t["soft"])
    ax.set_xlabel("Drop in test ROC AUC")
    ax.barh([0], [0], color=t["blue"], label="Describes the period (economy, month)")
    ax.barh([0], [0], color=t["orange"], label="Describes the client or the call")
    ax.legend(loc="lower left", bbox_to_anchor=(-0.5, 1.0), ncol=2, frameon=False, fontsize=10,
              handlelength=1.1, handleheight=1.0, columnspacing=1.4)
    save(fig, "importance", theme)


for theme, t in THEMES.items():
    style(t)
    calendar(t, theme)
    dumbbell(t, theme, "models", MODELS,
             "After tuning, five models land within two AUC points",
             "5-fold cross-validated ROC AUC on the training set (32,940 clients).",
             "Default settings", "Tuned", (0.60, 0.83))
    dumbbell(t, theme, "timesplit", TIME_SPLIT,
             "Trained on the past and scored on the future, the ranking flips",
             "Same tuned models: a random 80/20 split against training on the earliest 80% of calls.",
             "Random split (CV)", "Later 20% of calls", (0.60, 0.83))
    gains(t, theme)
    importance(t, theme)
print("wrote", len(list(OUT.glob("*.png"))), "figures to", OUT)
