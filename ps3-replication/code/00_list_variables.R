# Variable list of the replication data set and sample counts by score state.
# Output: output/data_check/variable_list.csv, sample_by_score_state.csv

d_raw <- read_dta("data/for_analysis.dta")
v <- data.frame(
  variable = names(d_raw),
  label    = vapply(d_raw, function(x) { l <- attr(x, "label"); if (is.null(l)) "" else as.character(l)[1] }, ""),
  type     = vapply(d_raw, function(x) class(x)[1], ""),
  missing  = vapply(d_raw, function(x) sum(is.na(x)), 0L)
)
write.csv(v, file.path(dir_data, "variable_list.csv"), row.names = FALSE)

d <- load_data()
s <- d %>%
  group_by(state) %>%
  summarise(matches = n(), mean_stoppage_seconds = round(mean(extratime_sec), 1), .groups = "drop") %>%
  arrange(state)
write.csv(s, file.path(dir_data, "sample_by_score_state.csv"), row.names = FALSE)

cat("Raw file:", nrow(d_raw), "matches,", nrow(v), "variables\n")
cat("Outlier cutoff (p95 of longest interruption, one-goal games):", attr(d, "cutoff"), "\n")
cat("After the outlier rule:\n"); print(as.data.frame(s), row.names = FALSE)
