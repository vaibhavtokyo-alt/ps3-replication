# Shared data preparation and helpers.
# All paths are relative to the main repository folder (set by run_all.R).

suppressPackageStartupMessages({
  library(haven); library(fixest); library(dplyr); library(ggplot2); library(quantreg)
})

# Output folders (one per stage of the analysis)
dir_data  <- "output/data_check"
dir_base  <- "output/baseline_replication"
dir_ext   <- "output/extensions"
for (p in c(dir_data, dir_base, dir_ext, file.path(dir_ext, "figures")))
  dir.create(p, showWarnings = FALSE, recursive = TRUE)

# Author control set (regressions.do)
controls <- c("timeoff", "cards", "subs", "fouls", "goals",
              "extra_pass_dist_losing", "extra_time_goals", "VAR", "round")
# Replacement set for the extended sample: "losing-team pass distance" is only
# defined when one team is one goal behind, so both teams' pass distances are used.
controls2 <- c("timeoff", "cards", "subs", "fouls", "goals",
               "home_pass", "away_pass", "extra_time_goals", "VAR", "round")

load_data <- function(path = "data/for_analysis.dta") {
  d <- read_dta(path) %>%
    mutate(
      leaguecode  = as.integer(zap_labels(leaguecode)),
      seasoncode  = as.integer(zap_labels(seasoncode)),
      hometeam_id = as.integer(hometeam_id),
      referee_id  = as.integer(referee_officialid),
      gd90        = as.integer(goaldiff_before_extra),
      extra_pass_dist_losing = coalesce(extra_pass_dist_losing, 0),
      home_pass = coalesce(home_avg_dist_extrapass, 0),
      away_pass = coalesce(away_avg_dist_extrapass, 0),
      ht_behind = as.integer((home_goals_ht - away_goals_ht) < 0)
    )
  # Outlier rule of the authors: drop matches whose longest single interruption
  # is at or above the 95th percentile of one-goal games (166 seconds).
  p95 <- quantile(d$longest_timeoff[abs(d$gd90) == 1], 0.95, names = FALSE)
  attr(d, "cutoff") <- p95
  d %>% filter(longest_timeoff < p95) %>%
    mutate(state = case_when(gd90 == -2 ~ "Home down 2", gd90 == -1 ~ "Home down 1",
                             gd90 ==  0 ~ "Draw",         gd90 ==  1 ~ "Home up 1",
                             gd90 ==  2 ~ "Home up 2"))
}

# One row per coefficient: estimate, clustered SE, N, p-value.
row <- function(m, v, model) {
  b <- unname(coef(m)[v]); s <- unname(se(m)[v])
  data.frame(model = model, variable = v, coef = b, se = s,
             p = 2 * pnorm(-abs(b / s)), n = nobs(m), stringsAsFactors = FALSE)
}

stars <- function(p) ifelse(p < 0.01, "***", ifelse(p < 0.05, "**", ifelse(p < 0.10, "*", "")))

# "12.34 (1.23)***" for the report table
cell <- function(b, s, p) sprintf("%.2f (%.2f)%s", b, s, stars(p))
