# Replication of Békés, Borza & Fleck (2024): Favoritism under multiple sources of social pressure

Replication package for Problem Set 3, Empirical Methods (UZH, HS 2026).

**Paper:** Békés, G., Borza, E., & Fleck, M. (2024). Favoritism under multiple sources of social pressure. *Economic Inquiry*, 62(4), 1748–1769. https://doi.org/10.1111/ecin.13245

**Authors' original replication package (openICPSR):** https://www.openicpsr.org/openicpsr/project/195463/version/V5.3/view

This repository contains only our own code, the data we used and our output. It does not contain the authors' code or output.

## Folder structure

```
ps3-replication/
├── README.md
├── run_all.R                          runs all R scripts in order (Section 5)
├── code/
│   ├── simple_replication.do          Stata: replication in Section 3 (Tables 1–4, Figures 1–2)
│   ├── helper_functions.R             R: data preparation shared by all R scripts
│   ├── 00_list_variables.R            R: variable list and sample counts by score state
│   ├── 01_replicate_published_tables.R  R: check of the main published coefficients
│   ├── 02_extensions.R                R: extensions E1–E8 (Section 5)
│   └── 03_figures.R                   R: figures for Section 5
├── data/
│   └── for_analysis.dta               match-level analysis file (from the authors' package)
└── output/
    ├── graphs/                        Stata figures and log (Section 3)
    ├── data_check/                    variable list, sample counts
    ├── baseline_replication/          R check against the published tables
    └── extensions/                    extension results, figures, analysis samples
```

## How to run

1. **Section 3, Stata 17 or newer.** Open `code/simple_replication.do`, change the `cd` line near the top to the path of this folder, and run the whole file. It uses only built-in Stata commands, so no packages need to be installed. It writes the figures to `output/graphs/` and a log to `output/simple_replication_log.txt`.
2. **Section 5, R.** Run `Rscript run_all.R` from this folder (or open `run_all.R` in RStudio and click *Source*). Missing packages (`haven`, `fixest`, `dplyr`, `ggplot2`, `quantreg`) are installed automatically. Results go to `output/`, with a full log in `output/log.txt`.

The two parts are independent and can be run in either order.

## Data

`data/for_analysis.dta` is the match-level analysis file from the authors' replication package (top five European football leagues, seasons 2011/12–2020/21). The underlying event-level data was web-scraped from whoscored.com; under Austrian law it may be used for research but not shared publicly, so it is not part of the authors' public package or of this repository.

## How our replication differs from the authors'

- **Stata (Section 3):** all models are estimated with plain OLS (`regress`), with league, home-team and referee fixed effects included as dummy variables instead of being absorbed with `reghdfe`, and interaction terms built by hand. Coefficients are identical to the paper. Standard errors are slightly larger where home-team fixed effects are included, because `regress` counts the team dummies as parameters, while `reghdfe` does not (the fixed effects are nested within the home-team clusters).
- **R (Section 5):** models are estimated with `fixest`, which treats nested fixed effects like `reghdfe`. It reproduces the published standard errors exactly (`output/baseline_replication/baseline_check.csv`).
- **Referee fixed effects:** referees who appear in only one match are dropped (N = 6,646), as `reghdfe` and `fixest` do automatically.
