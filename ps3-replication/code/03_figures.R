# Figures for E1-E8. Output: output/extensions/figures/

theme_set(theme_minimal(base_size = 11))
fig_dir <- file.path(dir_ext, "figures")

# Figure 1: home bias by score state (E3b)
f1 <- res %>%
  filter(model == "E3b  score state") %>%
  mutate(state = factor(sub("state::", "", variable),
                        levels = c("Home up 2", "Draw", "Home down 2", "Home down 1")))
p1 <- ggplot(f1, aes(state, coef)) +
  geom_hline(yintercept = 0, linetype = 2, colour = "grey55") +
  geom_pointrange(aes(ymin = coef - 1.96 * se, ymax = coef + 1.96 * se), size = 0.6) +
  labs(x = "Score at 90:00 (reference: home team leading by one goal)",
       y = "Extra stoppage time (seconds)",
       title = "Home bias by score state at 90:00",
       subtitle = "Controls, league and home-team FE; 95% CI clustered by home team",
       caption = sprintf("Draws and two-goal games added to the one-goal sample. N = %s.", format(nrow(ext), big.mark = ",")))
ggsave(file.path(fig_dir, "fig1_home_bias_by_score_state.png"), p1, width = 7, height = 4, dpi = 300)
ggsave(file.path(fig_dir, "fig1_home_bias_by_score_state.pdf"), p1, width = 7, height = 4)

# Figure 2: the bias under alternative specifications (E1, E2, E3a)
f2 <- res %>%
  filter(variable == "homelose_90", grepl("^E(1|1b|2a|2b|3a)", model)) %>%
  bind_rows(data.frame(model = "Baseline (Table 1, col 2)", variable = "homelose_90",
                       coef = coef(m2a)["homelose_90"], se = se(m2a)["homelose_90"],
                       p = 2 * pnorm(-abs(coef(m2a)["homelose_90"] / se(m2a)["homelose_90"])),
                       n = nobs(m2a))) %>%
  mutate(model = factor(model, levels = rev(model)))
p2 <- ggplot(f2, aes(coef, model)) +
  geom_vline(xintercept = 0, linetype = 2, colour = "grey55") +
  geom_pointrange(aes(xmin = coef - 1.96 * se, xmax = coef + 1.96 * se), size = 0.6) +
  labs(x = "Seconds of extra stoppage time when the home team is losing", y = NULL,
       title = "Home bias under alternative specifications",
       subtitle = "95% confidence intervals") +
  theme(panel.grid.major.y = element_blank())
ggsave(file.path(fig_dir, "fig2_home_bias_specifications.png"), p2, width = 7.5, height = 3.6, dpi = 300)
ggsave(file.path(fig_dir, "fig2_home_bias_specifications.pdf"), p2, width = 7.5, height = 3.6)

# Figure 3: goal timing (E4)
i1 <- "homelose_90"; i2 <- "homelose_90:ht_behind"; V <- vcov(m4)
f3 <- data.frame(
  ht  = c("Behind at half time", "Not behind at half time"),
  b   = c(coef(m4)[i1] + coef(m4)[i2], coef(m4)[i1]),
  se  = c(sqrt(V[i1, i1] + V[i2, i2] + 2 * V[i1, i2]), sqrt(V[i1, i1])))
p3 <- ggplot(f3, aes(ht, b)) +
  geom_hline(yintercept = 0, linetype = 2, colour = "grey55") +
  geom_pointrange(aes(ymin = b - 1.96 * se, ymax = b + 1.96 * se), size = 0.6) +
  labs(x = NULL, y = "Extra stoppage time when losing (seconds)",
       title = "Home bias by when the home team fell behind",
       subtitle = "One-goal sample; 95% CI clustered by home team",
       caption = "Behind at half time is a proxy for an early goal; the exact goal minute is not in the data.") +
  theme(panel.grid.major.x = element_blank())
ggsave(file.path(fig_dir, "fig3_home_bias_goal_timing.png"), p3, width = 6.5, height = 4, dpi = 300)
ggsave(file.path(fig_dir, "fig3_home_bias_goal_timing.pdf"), p3, width = 6.5, height = 4)

# Figure 4: quantile regression (E7) against OLS on the same specification
p4 <- ggplot(q, aes(tau, coef)) +
  geom_hline(yintercept = coef(ols_same)["homelose_90"], linetype = 2, colour = "grey40") +
  geom_ribbon(aes(ymin = coef - 1.96 * se, ymax = coef + 1.96 * se), alpha = 0.15) +
  geom_line() + geom_point(size = 2) +
  annotate("text", x = min(taus), y = coef(ols_same)["homelose_90"], vjust = -0.8, hjust = 0,
           label = sprintf("OLS on the same specification: %.2f", coef(ols_same)["homelose_90"]), size = 3) +
  scale_x_continuous(breaks = taus) +
  labs(x = "Quantile of stoppage time", y = "Home-lose coefficient (seconds)",
       title = "Home bias along the distribution of stoppage time",
       subtitle = "Quantile regression with controls and league FE; 95% band") +
  theme(panel.grid.minor = element_blank())
ggsave(file.path(fig_dir, "fig4_quantile_regression.png"), p4, width = 7, height = 4, dpi = 300)
ggsave(file.path(fig_dir, "fig4_quantile_regression.pdf"), p4, width = 7, height = 4)

# Figure 5: placebo distribution (E8)
p5 <- ggplot(data.frame(placebo = placebo), aes(placebo)) +
  geom_histogram(bins = 40, fill = "grey70", colour = "white") +
  geom_vline(xintercept = true_b, colour = "black", linewidth = 0.8) +
  annotate("text", x = true_b, y = Inf, hjust = 1.05, vjust = 1.5,
           label = sprintf("Observed coefficient %.2f", true_b), size = 3) +
  scale_x_continuous(expand = expansion(mult = c(0.02, 0.02))) +
  labs(x = "Home-lose coefficient after shuffling the score state within league-season cells",
       y = "Draws",
       title = "Randomization inference: 1,000 placebo estimates",
       subtitle = sprintf("Share of placebo estimates at least as large in absolute value: %.3f", p_ri))
ggsave(file.path(fig_dir, "fig5_randomization_inference.png"), p5, width = 7, height = 4, dpi = 300)
ggsave(file.path(fig_dir, "fig5_randomization_inference.pdf"), p5, width = 7, height = 4)
cat("\nFigures written to", fig_dir, "\n")
