# Fergie Time: website (Problem Set 4)

Interactive website for Békés, Borza & Fleck (2024), "Favoritism under multiple sources of social pressure".

- **Live site:** https://vaibhavtokyo-alt.github.io/ps3-replication/
- **Site files:** `docs/` (plain HTML, CSS and JavaScript, served by GitHub Pages)
  - `docs/index.html`: page content
  - `docs/assets/style.css`: layout and design
  - `docs/assets/app.js`: the stoppage-time game, the chart, the results table
  - `docs/data/site_data.js`: all numbers shown on the site (generated, do not edit by hand)
- **Data script:** `ps4-website-code/prepare_site_data.py` rebuilds `docs/data/site_data.js` from `ps3-replication/data/for_analysis.dta`.

## Rebuild the numbers

```
pip install pandas numpy
python ps4-website-code/prepare_site_data.py
```

## Pages

The site has four tabs: **Home** (the paper explained), **Play the game**, **Results** (chart, tables and, below them, three exam-style questions) and **Sources** (paper, replication package, this repo).

## What the site computes

1. **Paper check.** The paper's main regression on the one-goal sample (N = 6,661) with its controls and home-team fixed effects, standard errors clustered by home team. It reproduces the main estimate (13.41, SE 1.65).
2. **Game model (our own extension, not in the paper).** The same regression, with the home bias allowed to vary with the home and away teams' final league positions, the league, the referee's profile (newcomer, established domestic, European, Champions League), empty stadiums and attendance.
3. **Chance to equalize.** Logits of "the trailing side scores in stoppage time" on stoppage minutes and both teams' positions, estimated separately for home teams losing and away teams losing. Win chance = equalize chance × share of stoppage-time comebacks with two goals.
4. **Baseline stoppage time.** Average stoppage time per league and season when the home team leads by one goal.
5. **Chart.** Stoppage time net of the controls and home-team fixed effects; bars show the losing-minus-winning gap by league-position group, with 95% confidence intervals.

Table values for "Is there a home bias?", "Does the crowd matter?" and "Do big clubs get more?" are the published estimates (Tables 1, 2 and A3), which our replication reproduces.

Paper data: [authors' replication package on openICPSR](https://www.openicpsr.org/openicpsr/project/195463/version/V5.3/view).
