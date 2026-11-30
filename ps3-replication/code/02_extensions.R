# Extensions E1-E8. Output: output/extensions/
#   extension_results.csv      E1-E6 (coefficient, SE, p, N)
#   quantile_regression.csv    E7
#   placebo_test.csv           E8
#   analysis_sample_*.csv      the samples the extensions are estimated on

d   <- load_data()
one <- d %>% filter(!is.na(homelose_90))     # authors' sample
ext <- d %>% filter(!is.na(state))           # + draws and two-goal games
cat("\nScore state at 90:00 (after outlier rule):\n"); print(table(ext$state))

# ---- Specification checks (E1-E6) ------------------------------------------
# E1  Season fixed effects. The authors use them only in Table A4 and Figure 1.
m1  <- feols(extratime_sec ~ homelose_90 + .[controls] | leaguecode + hometeam_id + seasoncode, one, cluster = ~hometeam_id)
m1b <- feols(extratime_sec ~ homelose_90 + .[controls] | leaguecode^seasoncode + hometeam_id, one, cluster = ~hometeam_id)

# E2  Inference: the referee decides the whistle, so cluster by referee instead.
m2a <- feols(extratime_sec ~ homelose_90 + .[controls] | leaguecode + hometeam_id, one, cluster = ~referee_id)
m2b <- feols(extratime_sec ~ homelose_90 + .[controls] | leaguecode + hometeam_id, one, cluster = ~hometeam_id + referee_id)

# E3  Sample: draws and two-goal margins. Same controls as the baseline (controls2),
#     so the one-goal sample is re-estimated with controls2 as the comparison.
m3a <- feols(extratime_sec ~ homelose_90 + .[controls2] | leaguecode + hometeam_id, one, cluster = ~hometeam_id)
m3b <- feols(extratime_sec ~ i(state, ref = "Home up 1") + .[controls2] | leaguecode + hometeam_id, ext, cluster = ~hometeam_id)
m3c <- feols(extratime_sec ~ i(state, ref = "Home up 1") + .[controls2] | leaguecode + hometeam_id + seasoncode, ext, cluster = ~hometeam_id)

# E4  Goal timing: was the home team already behind at half time?
m4 <- feols(extratime_sec ~ homelose_90 * ht_behind + .[controls] | leaguecode + hometeam_id, one, cluster = ~hometeam_id)

# E5  Stakes over the season: does the bias grow with the round?
m5 <- feols(extratime_sec ~ homelose_90 * round + .[controls] | leaguecode + hometeam_id, one, cluster = ~hometeam_id)

# E6  Functional form: log stoppage time
m6 <- feols(log(extratime_sec) ~ homelose_90 + .[controls] | leaguecode + hometeam_id, one, cluster = ~hometeam_id)

states <- c("Home down 2", "Home down 1", "Draw", "Home up 2")
res <- rbind(
  row(m3a, "homelose_90", "E3a  One-goal sample, controls2"),
  row(m1,  "homelose_90", "E1   + season FE"),
  row(m1b, "homelose_90", "E1b  + league x season FE"),
  row(m2a, "homelose_90", "E2a  cluster by referee"),
  row(m2b, "homelose_90", "E2b  two-way cluster"),
  do.call(rbind, lapply(states, function(s) row(m3b, paste0("state::", s), "E3b  score state"))),
  do.call(rbind, lapply(states, function(s) row(m3c, paste0("state::", s), "E3c  score state + season FE"))),
  row(m4, "homelose_90",           "E4   goal timing"),
  row(m4, "homelose_90:ht_behind", "E4   goal timing"),
  row(m5, "homelose_90",       "E5   round"),
  row(m5, "homelose_90:round", "E5   round"),
  row(m6, "homelose_90", "E6   log(stoppage time)")
) %>%
  mutate(stars = stars(p), n = as.integer(n), ours = cell(coef, se, p))

cat("\nE1-E6\n")
print(as.data.frame(res %>% select(model, variable, ours, n)), row.names = FALSE)
write.csv(res, file.path(dir_ext, "extension_results.csv"), row.names = FALSE)

# ---- E7  Quantile regression: is the bias a shift of the whole distribution
#         or concentrated in the tail? League FE only (team dummies are too
#         many for rq); OLS on the same specification is shown for comparison.
taus <- c(0.10, 0.25, 0.50, 0.75, 0.90)
f_q <- reformulate(c("homelose_90", controls, "factor(leaguecode)"), response = "extratime_sec")
q <- lapply(taus, function(t) {
  fit <- rq(f_q, data = one, tau = t)
  sm  <- summary(fit, se = "ker")
  data.frame(tau = t, coef = coef(fit)["homelose_90"], se = sm$coefficients["homelose_90", "Std. Error"])
})
q <- do.call(rbind, q) %>%
  mutate(p = 2 * pnorm(-abs(coef / se)), stars = stars(p), ours = cell(coef, se, p))
ols_same <- lm(f_q, data = one)
cat("\nE7 quantile regression (league FE only); OLS on the same specification:",
    sprintf("%.2f", coef(ols_same)["homelose_90"]), "\n")
print(q, row.names = FALSE)
write.csv(q, file.path(dir_ext, "quantile_regression.csv"), row.names = FALSE)

# ---- E8  Randomization inference: shuffle the score state within league-season
#         cells and re-estimate the baseline. If the 13.4 seconds is produced by
#         the other regressors or by the sample, placebo estimates of the same
#         size should be common.
set.seed(20261128)
n_draw <- 1000
placebo <- numeric(n_draw)
cell <- interaction(one$leaguecode, one$seasoncode)
for (i in seq_len(n_draw)) {
  one$h_star <- ave(one$homelose_90, cell, FUN = sample)
  placebo[i] <- coef(feols(extratime_sec ~ h_star + .[controls] | leaguecode + hometeam_id,
                           one, cluster = ~hometeam_id))["h_star"]
}
true_b <- coef(m2a)["homelose_90"]
p_ri  <- mean(abs(placebo) >= abs(true_b))
cat("\nE8 randomization inference: true coefficient", round(true_b, 2),
    "| placebo sd", round(sd(placebo), 3), "| two-sided p =", p_ri, "\n")
write.csv(data.frame(draw = seq_len(n_draw), placebo_coefficient = placebo),
          file.path(dir_ext, "placebo_test.csv"), row.names = FALSE)

# ---- Samples used by the extensions ----------------------------------------
keep <- c("wh_match_id", "league", "season", "round", "date", "hometeam_name", "awayteam_name",
          "referee_name", "extratime_sec", "gd90", "state", "homelose_90", "ht_behind",
          "closed", "covid", "attendance_ratio", controls, "home_pass", "away_pass")
write.csv(one %>% select(all_of(keep)), file.path(dir_ext, "analysis_sample_one_goal.csv"), row.names = FALSE)
write.csv(ext %>% select(all_of(keep)), file.path(dir_ext, "analysis_sample_extended.csv"), row.names = FALSE)
