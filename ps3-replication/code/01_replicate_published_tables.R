# Baseline replication: Table 1, Table 2 (column 1) and Table A3 (column 5).
# Output: output/baseline_replication/baseline_check.csv

d   <- load_data()
one <- d %>% filter(!is.na(homelose_90))
cat("One-goal sample:", nrow(one), "matches\n")

# Each control also interacted with the stadium / pandemic indicator (authors' rule)
one <- one %>%
  mutate(
    closed_timeoff = closed * timeoff, closed_cards = closed * cards,
    closed_subs = closed * subs, closed_fouls = closed * fouls,
    closed_goals = closed * goals, closed_passdist = closed * extra_pass_dist_losing,
    closed_etgoals = closed * extra_time_goals, closed_VAR = closed * VAR,
    closed_round = closed * round,
    covid_timeoff = covid * timeoff, covid_cards = covid * cards,
    covid_subs = covid * subs, covid_fouls = covid * fouls,
    covid_goals = covid * goals, covid_passdist = covid * extra_pass_dist_losing,
    covid_etgoals = covid * extra_time_goals, covid_VAR = covid * VAR,
    covid_round = covid * round
  )
closed_ctrl <- c(controls, paste0("closed_", c("timeoff", "cards", "subs", "fouls", "goals",
                                               "passdist", "etgoals", "VAR", "round")))
covid_ctrl  <- c(controls, paste0("covid_",  c("timeoff", "cards", "subs", "fouls", "goals",
                                               "passdist", "etgoals", "VAR", "round")))

m1 <- feols(extratime_sec ~ homelose_90, one, cluster = ~hometeam_id)
m2 <- feols(extratime_sec ~ homelose_90 + .[controls] | leaguecode + hometeam_id, one, cluster = ~hometeam_id)
m3 <- feols(extratime_sec ~ homelose_90 * covid  + .[covid_ctrl]  | leaguecode + hometeam_id, one, cluster = ~hometeam_id)
m4 <- feols(extratime_sec ~ homelose_90 * closed + .[closed_ctrl] | leaguecode + hometeam_id, one, cluster = ~hometeam_id)
m5 <- feols(extratime_sec ~ homelose_90 + .[controls] | leaguecode + hometeam_id + referee_id, one, cluster = ~hometeam_id)
m6 <- feols(extratime_sec ~ homelose_90 * hometeam_rank_bigteam + .[closed_ctrl] | leaguecode + hometeam_id, one, cluster = ~hometeam_id)

out <- rbind(
  row(m1, "homelose_90", "Table 1, col 1 (no controls)"),
  row(m2, "homelose_90", "Table 1, col 2 (main)"),
  row(m3, "homelose_90:covid", "Table 1, col 3 (Home lose x Covid)"),
  row(m4, "homelose_90:closed", "Table 1, col 4 (Home lose x Closed)"),
  row(m5, "homelose_90", "Table A3, col 5 (+ referee FE)"),
  row(m6, "homelose_90", "Table 2, col 1 (outside Top 6)"),
  row(m6, "homelose_90:hometeam_rank_bigteam", "Table 2, col 1 (Top 6 interaction)")
) %>%
  mutate(published = c("12.40 (2.07)", "13.41 (1.65)", "-2.41 (5.19)", "-0.99 (5.08)",
                       "13.40", "10.86", "12.09 (3.05)"),
         ours = cell(coef, se, p))

cat("\nBaseline check against the published tables\n")
print(as.data.frame(out %>% select(model, published, ours, n)), row.names = FALSE)
write.csv(out, file.path(dir_base, "baseline_check.csv"), row.names = FALSE)
