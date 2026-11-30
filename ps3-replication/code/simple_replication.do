/*==========================================================================
  Simple replication of Békés, Borza & Fleck (2024)
  "Favoritism under multiple sources of social pressure"

  Only basic Stata: use, summarize, generate, regress, statsby,
  predict, estimates store, estimates table, lpoly, twoway, log.
  No globals, no loops: every regression is written out in full.
  Interaction terms are built by hand with "generate" (A x B = A*B).

  Question: Do referees add MORE stoppage time when the HOME team is
  losing by one goal at minute 90 (than when it is winning by one)?
  And which home teams get the most help?

  HOW TO RUN: run PART A and PART B first (log, data, new variables),
  then highlight any table block and press Ctrl+D.
  At the very end, run the last line (log close) to save the log.

  Note: coefficients should match the paper. Standard errors can differ
  slightly in the last decimals (the authors used reghdfe, which uses a
  slightly different small-sample correction). That is normal.
==========================================================================*/


*==========================================================================*
*  PART A — SET-UP
*==========================================================================*

clear all
set more off

* Go to the main folder of THIS repository (the folder that contains
* "code", "data" and "output"). CHANGE THIS PATH to where you saved it.
cd "C:/path/to/ps3-replication"

* Start a log = a text file that records every command and every result
capture log close
log using "output/simple_replication_log.txt", text replace

* Load the finished dataset (one row = one match)
use "data/for_analysis.dta", clear

* Clean the sample (same as the authors):
* drop the 5% of close games with the longest single interruption (outliers)
summarize longest_timeoff if inlist(goaldiff_before_extra, -1, 1), detail
drop if longest_timeoff >= r(p95)

* Missing "extra pass distance" counts as 0 (authors do the same)
replace extra_pass_dist_losing = 0 if missing(extra_pass_dist_losing)

/* Key variables
   extratime_sec : stoppage time added at the end of the match (seconds)
   homelose_90   : 1 = home team losing by 1 at minute 90
                   0 = home team winning by 1 at minute 90
   closed        : 1 = stadium closed to fans (COVID ghost games)
   covid         : 1 = COVID-period season

   Controls = "fair" reasons a referee adds time:
   timeoff cards subs fouls goals extra_pass_dist_losing extra_time_goals VAR round

   Fixed effects as plain dummy variables:
   i.leaguecode  = one dummy per league
   i.hometeam_id = one dummy per home team -> each team compared with ITSELF
   vce(cluster hometeam_id) = standard errors that allow matches of the
   same home team to be related to each other                              */


*==========================================================================*
*  PART B — BUILD THE INTERACTION VARIABLES (product of two variables)
*==========================================================================*

* --- Main interactions: home losing x something ---
generate homelose_covid    = homelose_90 * covid
generate homelose_closed   = homelose_90 * closed
generate homelose_top6     = homelose_90 * hometeam_rank_bigteam
generate homelose_rank     = homelose_90 * hometeam_rank
generate homelose_bigdiff  = homelose_90 * rank_bigdiff
generate homelose_rankdiff = homelose_90 * rankdiff
generate homelose_fav_rich  = homelose_90 * home_favorite_bigteams
generate homelose_fav_elo   = homelose_90 * home_favorite_elodiff
generate homelose_fav_value = homelose_90 * home_favorite_valuediff
generate homelose_round    = homelose_90 * round

* --- Each control x closed stadium (controls may work differently w/o fans) ---
generate closed_timeoff  = closed * timeoff
generate closed_cards    = closed * cards
generate closed_subs     = closed * subs
generate closed_fouls    = closed * fouls
generate closed_goals    = closed * goals
generate closed_passdist = closed * extra_pass_dist_losing
generate closed_etgoals  = closed * extra_time_goals
generate closed_VAR      = closed * VAR
generate closed_round    = closed * round

* --- Each control x COVID season (e.g. 5 subs were allowed during COVID) ---
generate covid_timeoff  = covid * timeoff
generate covid_cards    = covid * cards
generate covid_subs     = covid * subs
generate covid_fouls    = covid * fouls
generate covid_goals    = covid * goals
generate covid_passdist = covid * extra_pass_dist_losing
generate covid_etgoals  = covid * extra_time_goals
generate covid_VAR      = covid * VAR
generate covid_round    = covid * round


*==========================================================================*
*  TABLE 1 — MAIN RESULT: home bias, and does it disappear without fans?
*==========================================================================*

* (1) Raw difference, nothing else
regress extratime_sec homelose_90, vce(cluster hometeam_id)
estimates store t1_c1

* (2) + controls + league & home-team dummies      <- MAIN RESULT
regress extratime_sec homelose_90 ///
    timeoff cards subs fouls goals extra_pass_dist_losing extra_time_goals VAR round ///
    i.leaguecode i.hometeam_id, vce(cluster hometeam_id)
estimates store t1_c2

* (3) Does the bias change in COVID seasons?
regress extratime_sec homelose_90 covid homelose_covid ///
    timeoff cards subs fouls goals extra_pass_dist_losing extra_time_goals VAR round ///
    covid_timeoff covid_cards covid_subs covid_fouls covid_goals covid_passdist covid_etgoals covid_VAR covid_round ///
    i.leaguecode i.hometeam_id, vce(cluster hometeam_id)
estimates store t1_c3

* (4) Does the bias change when there are NO fans?
regress extratime_sec homelose_90 closed homelose_closed ///
    timeoff cards subs fouls goals extra_pass_dist_losing extra_time_goals VAR round ///
    closed_timeoff closed_cards closed_subs closed_fouls closed_goals closed_passdist closed_etgoals closed_VAR closed_round ///
    i.leaguecode i.hometeam_id, vce(cluster hometeam_id)
estimates store t1_c4

* Put the 4 regressions side by side (coefficient, standard error below)
estimates table t1_c1 t1_c2 t1_c3 t1_c4, ///
    keep(homelose_90 homelose_covid homelose_closed) b(%9.2f) se(%9.2f) stats(N r2)

/* PAPER: Home lose = 12.40 / 13.41 / 13.81 / 13.70 (all significant)
          x Covid = -2.41 (not sig.), x Closed = -0.99 (not sig.), N = 6,667
   -> Bias of ~13 s that does NOT go away in empty stadiums,
      so the crowd is NOT the main source of the pressure.
   (Significance: look at the P>|t| column in each regress output.)        */


*==========================================================================*
*  TABLE 2 — Is the bias bigger for BIG / STRONG home teams?
*  (all four columns use the "closed" controls, like the authors)
*==========================================================================*

* (1) Home team is a Top-6 team (dummy)
regress extratime_sec homelose_90 hometeam_rank_bigteam homelose_top6 ///
    closed timeoff cards subs fouls goals extra_pass_dist_losing extra_time_goals VAR round ///
    closed_timeoff closed_cards closed_subs closed_fouls closed_goals closed_passdist closed_etgoals closed_VAR closed_round ///
    i.leaguecode i.hometeam_id, vce(cluster hometeam_id)
estimates store t2_c1

* (2) Home team's final league rank (1 = champion, 20 = last)
regress extratime_sec homelose_90 hometeam_rank homelose_rank ///
    closed timeoff cards subs fouls goals extra_pass_dist_losing extra_time_goals VAR round ///
    closed_timeoff closed_cards closed_subs closed_fouls closed_goals closed_passdist closed_etgoals closed_VAR closed_round ///
    i.leaguecode i.hometeam_id, vce(cluster hometeam_id)
estimates store t2_c2

* (3) Home team ranked at least 10 places above the away team (dummy)
regress extratime_sec homelose_90 rank_bigdiff homelose_bigdiff ///
    closed timeoff cards subs fouls goals extra_pass_dist_losing extra_time_goals VAR round ///
    closed_timeoff closed_cards closed_subs closed_fouls closed_goals closed_passdist closed_etgoals closed_VAR closed_round ///
    i.leaguecode i.hometeam_id, vce(cluster hometeam_id)
estimates store t2_c3

* (4) Rank difference home minus away (number)
regress extratime_sec homelose_90 rankdiff homelose_rankdiff ///
    closed timeoff cards subs fouls goals extra_pass_dist_losing extra_time_goals VAR round ///
    closed_timeoff closed_cards closed_subs closed_fouls closed_goals closed_passdist closed_etgoals closed_VAR closed_round ///
    i.leaguecode i.hometeam_id, vce(cluster hometeam_id)
estimates store t2_c4

estimates table t2_c1 t2_c2 t2_c3 t2_c4, ///
    keep(homelose_90 homelose_top6 homelose_rank homelose_bigdiff homelose_rankdiff) ///
    b(%9.2f) se(%9.2f) stats(N r2)

/* Careful with rank: lower number = better team, so a NEGATIVE
   interaction with rank means better teams get MORE help.
   PAPER: Home lose = 10.86 / 22.08 / 12.25 / 14.29
          interactions = 12.09 / -0.75 / 17.35 / -0.80 (all significant)
   -> Top-6 home teams get ~23 s of bias vs ~11 s for the rest.            */


*==========================================================================*
*  FIGURE 1 — The same idea as a smooth line
*  Step 1: regress stoppage time on the controls, keep what is left over
*          (the residual = the part the "fair" reasons cannot explain)
*  Step 2: plot the residual against the home team's rank
*  i.leaguecode##i.closed = league dummies + a separate dummy for each
*  league in empty-stadium games; i.seasoncode = one dummy per season
*==========================================================================*

capture drop extratime_residual
regress extratime_sec ///
    closed timeoff cards subs fouls goals extra_pass_dist_losing extra_time_goals VAR round ///
    closed_timeoff closed_cards closed_subs closed_fouls closed_goals closed_passdist closed_etgoals closed_VAR closed_round ///
    i.leaguecode##i.closed i.seasoncode if !missing(homelose_90)
predict extratime_residual, residuals

/* Note: the paper's figure note says "95% confidence interval", but the
   authors' code uses level(90). We follow the code. The paper's Equation (3)
   also mentions home-team FE; the code uses league + season dummies.     */

* (a) Left-over stoppage time vs home team's final rank (home losing only)
lpoly extratime_residual hometeam_rank if homelose_90 == 1, noscatter bwidth(3) ci level(90) ///
    legend(off) note("") xlabel(1 5 10 15 20) ///
    xtitle("Home team ranking at the end of the season") ytitle("Estimated additional bias") title("")
graph export "output/graphs/Figure_1a_simple.png", as(png) width(800) replace

* (b) Same, against the rank difference home - away
lpoly extratime_residual rankdiff if homelose_90 == 1, noscatter bwidth(3) ci level(90) ///
    legend(off) note("") xlabel(-19 -10 0 10 19) ///
    xtitle("Ranking difference at the end of the season") ytitle("Estimated additional bias") title("")
graph export "output/graphs/Figure_1b_simple.png", as(png) width(800) replace


*==========================================================================*
*  TABLE 3 — Is the bias bigger when the home team is the FAVOURITE?
*  Same regression 3 times, with 3 different definitions of "favourite"
*==========================================================================*

* (1) Favourite = one of the 20 richest clubs
regress extratime_sec homelose_90 home_favorite_bigteams homelose_fav_rich ///
    closed timeoff cards subs fouls goals extra_pass_dist_losing extra_time_goals VAR round ///
    closed_timeoff closed_cards closed_subs closed_fouls closed_goals closed_passdist closed_etgoals closed_VAR closed_round ///
    i.leaguecode i.hometeam_id, vce(cluster hometeam_id)
estimates store t3_c1

* (2) Favourite = much higher ELO rating (strength rating) than the opponent
regress extratime_sec homelose_90 home_favorite_elodiff homelose_fav_elo ///
    closed timeoff cards subs fouls goals extra_pass_dist_losing extra_time_goals VAR round ///
    closed_timeoff closed_cards closed_subs closed_fouls closed_goals closed_passdist closed_etgoals closed_VAR closed_round ///
    i.leaguecode i.hometeam_id, vce(cluster hometeam_id)
estimates store t3_c2

* (3) Favourite = much more valuable squad than the opponent
regress extratime_sec homelose_90 home_favorite_valuediff homelose_fav_value ///
    closed timeoff cards subs fouls goals extra_pass_dist_losing extra_time_goals VAR round ///
    closed_timeoff closed_cards closed_subs closed_fouls closed_goals closed_passdist closed_etgoals closed_VAR closed_round ///
    i.leaguecode i.hometeam_id, vce(cluster hometeam_id)
estimates store t3_c3

estimates table t3_c1 t3_c2 t3_c3, ///
    keep(homelose_90 home_favorite_bigteams homelose_fav_rich ///
         home_favorite_elodiff homelose_fav_elo home_favorite_valuediff homelose_fav_value) ///
    b(%9.2f) se(%9.2f) stats(N r2)

/* PAPER: Home lose = 12.35 / 10.55 / 11.03
          Home lose x Home favourite = 10.69 / 13.41 / 12.62 (all sig.)    */


*==========================================================================*
*  APPENDIX TABLE A3 — Robustness: add dummies step by step
*==========================================================================*

* (1) nothing
regress extratime_sec homelose_90, vce(cluster hometeam_id)
estimates store a3_c1

* (2) + controls
regress extratime_sec homelose_90 ///
    timeoff cards subs fouls goals extra_pass_dist_losing extra_time_goals VAR round, ///
    vce(cluster hometeam_id)
estimates store a3_c2

* (3) + league dummies
regress extratime_sec homelose_90 ///
    timeoff cards subs fouls goals extra_pass_dist_losing extra_time_goals VAR round ///
    i.leaguecode, vce(cluster hometeam_id)
estimates store a3_c3

* (4) + home-team dummies
regress extratime_sec homelose_90 ///
    timeoff cards subs fouls goals extra_pass_dist_losing extra_time_goals VAR round ///
    i.leaguecode i.hometeam_id, vce(cluster hometeam_id)
estimates store a3_c4

* (5) + referee dummies
/* Referees with only ONE match get a dummy that explains that match
   perfectly, so the match adds no information. The authors' command
   (reghdfe) drops these "singleton" matches automatically; regress does
   not. So we drop them by hand to get the paper's N = 6,646:
   step 1: run the regression once and mark which matches it used
   step 2: count how many of those matches each referee has
   step 3: re-run it without referees who have only 1 match              */
regress extratime_sec homelose_90 ///
    timeoff cards subs fouls goals extra_pass_dist_losing extra_time_goals VAR round ///
    i.leaguecode i.hometeam_id i.referee_officialid, vce(cluster hometeam_id)
capture drop used ref_matches
generate used = e(sample)                                   // 1 = match was used
bysort referee_officialid: egen ref_matches = total(used)   // matches per referee
tabulate used if ref_matches == 1                           // how many we drop

regress extratime_sec homelose_90 ///
    timeoff cards subs fouls goals extra_pass_dist_losing extra_time_goals VAR round ///
    i.leaguecode i.hometeam_id i.referee_officialid if ref_matches > 1, vce(cluster hometeam_id)
estimates store a3_c5

estimates table a3_c1 a3_c2 a3_c3 a3_c4 a3_c5, ///
    keep(homelose_90 timeoff cards subs fouls goals extra_pass_dist_losing extra_time_goals VAR round) ///
    b(%9.2f) se(%9.2f) stats(N r2)

/* PAPER: Home lose = 12.40 / 13.38 / 11.65 / 13.41 / 13.40
          N = 6,667 in columns 1-4 and 6,646 in column 5                  */


*==========================================================================*
*  APPENDIX TABLE A4 — Re-run the specifications of the older paper
*  Garicano, Palacios-Huerta & Prendergast (2005), pre-COVID seasons only
*  (names like T2C4 = their Table 2, Column 4)
*  !! This block CHANGES the data (units of attendance / squad value).
*     Run it after the other tables, or re-run PART A + B afterwards.
*==========================================================================*

replace attendance = . if attendance == 0 & before_covid == 1   // 0 = missing info
replace attendance = attendance / 1000                          // in thousands
replace home_value = home_value / 1000000                       // in millions
replace away_value = away_value / 1000000

generate homelose_att      = homelose_90 * attendance
generate homelose_attratio = homelose_90 * attendance_ratio

* T2C4
regress extratime_sec homelose_90 yellow red subs home_value away_value hometeam_rank rankdiff ///
    i.leaguecode i.seasoncode i.hometeam_id if before_covid == 1, vce(cluster hometeam_id)
estimates store T2C4

* T2C6 (+ referee dummies) — same singleton fix as Table A3, column 5
regress extratime_sec homelose_90 yellow red subs home_value away_value hometeam_rank rankdiff ///
    i.leaguecode i.seasoncode i.hometeam_id i.referee_officialid if before_covid == 1, vce(cluster hometeam_id)
capture drop used ref_matches
generate used = e(sample)
bysort referee_officialid: egen ref_matches = total(used)
tabulate used if ref_matches == 1

regress extratime_sec homelose_90 yellow red subs home_value away_value hometeam_rank rankdiff ///
    i.leaguecode i.seasoncode i.hometeam_id i.referee_officialid if before_covid == 1 & ref_matches > 1, vce(cluster hometeam_id)
estimates store T2C6

* T5C4 (does the bias change over the season?)
regress extratime_sec homelose_90 round homelose_round yellow red subs home_value away_value hometeam_rank rankdiff ///
    i.leaguecode i.seasoncode if before_covid == 1, vce(cluster hometeam_id)
estimates store T5C4

* T6C3 (does the bias grow with a bigger crowd?)
regress extratime_sec homelose_90 attendance homelose_att yellow home_value away_value hometeam_rank rankdiff round ///
    i.leaguecode i.seasoncode if before_covid == 1, vce(cluster hometeam_id)
estimates store T6C3

* T6C4 (... or with a FULLER stadium?)
regress extratime_sec homelose_90 attendance homelose_att attendance_ratio homelose_attratio ///
    yellow home_value away_value hometeam_rank rankdiff round ///
    i.leaguecode i.seasoncode if before_covid == 1, vce(cluster hometeam_id)
estimates store T6C4

estimates table T2C4 T2C6 T5C4 T6C3 T6C4, ///
    keep(homelose_90 homelose_round homelose_att homelose_attratio) ///
    b(%9.2f) se(%9.2f) stats(N r2)

/* PAPER: Home lose = 9.04 / 8.94 / 8.99 / 3.22 (not sig.) / 11.18
          N = 5,876 / 5,853 / 5,876 / 5,390 / 5,390                        */


*==========================================================================*
*  APPENDIX TABLE A5 — Do big away teams fill the stadium more?
*  (Outcome here is how FULL the stadium is, not stoppage time)
*==========================================================================*

regress attendance_ratio awayteam_rank_bigteam i.leaguecode i.seasoncode i.hometeam_id, vce(cluster hometeam_id)
estimates store a5_c1

regress attendance_ratio rank_bigdiff i.leaguecode i.seasoncode i.hometeam_id, vce(cluster hometeam_id)
estimates store a5_c2

regress attendance_ratio rankdiff i.leaguecode i.seasoncode i.hometeam_id, vce(cluster hometeam_id)
estimates store a5_c3

estimates table a5_c1 a5_c2 a5_c3, ///
    keep(awayteam_rank_bigteam rank_bigdiff rankdiff) b(%9.2f) se(%9.2f) stats(N r2)

/* PAPER: 6.09 / -1.68 / 0.28 (all sig.), N = 16,075                     */


*==========================================================================*
*  APPENDIX TABLES A6 & A7 — Same tests, one league at a time
*  "bysort league:" = run the regression separately for each league
*==========================================================================*

* Table A6: home bias and empty-stadium effect, per league
bysort league: regress extratime_sec homelose_90 closed homelose_closed ///
    timeoff cards subs fouls goals extra_pass_dist_losing extra_time_goals VAR round ///
    closed_timeoff closed_cards closed_subs closed_fouls closed_goals closed_passdist closed_etgoals closed_VAR closed_round ///
    i.hometeam_id, vce(cluster hometeam_id)

/* PAPER Home lose: England 9.37, France 13.22, Germany 17.91,
                    Italy 14.43, Spain 12.36 (all sig.)
         x Closed: all small and not significant                          */

* Table A7: Top-6 home team effect, per league
bysort league: regress extratime_sec homelose_90 hometeam_rank_bigteam homelose_top6 ///
    closed timeoff cards subs fouls goals extra_pass_dist_losing extra_time_goals VAR round ///
    closed_timeoff closed_cards closed_subs closed_fouls closed_goals closed_passdist closed_etgoals closed_VAR closed_round ///
    i.hometeam_id, vce(cluster hometeam_id)

/* PAPER x Top 6: 6.79 / 10.21 / 11.55 / 11.38 / 16.42 (England -> Spain)
   (weak at league level: top teams rarely lose at home -> few cases)     */


*==========================================================================*
*  FIGURE A4 — Picture of the key coefficients: full sample + each league
*  (the authors use the add-on "coefplot"; here only built-in commands)
*
*  statsby = run a regression (per league with by(), or once without it)
*            and turn the coefficient (_b) and standard error (_se) into
*            a small new dataset. "preserve/restore" brings our match
*            data back afterwards.
*  Run PART A + B first. Do NOT run this after Table A4 without re-running
*  PART A + B (A4 changes some variables).
*==========================================================================*

* --- Per league: home bias and x Closed (same regression as Table A6) ---
* (the authors take the per-league "home bias" dot from this regression too)
preserve
statsby b1=_b[homelose_90] se1=_se[homelose_90] b2=_b[homelose_closed] se2=_se[homelose_closed], ///
    by(league) clear: regress extratime_sec homelose_90 closed homelose_closed ///
    timeoff cards subs fouls goals extra_pass_dist_losing extra_time_goals VAR round ///
    closed_timeoff closed_cards closed_subs closed_fouls closed_goals closed_passdist closed_etgoals closed_VAR closed_round ///
    i.hometeam_id, vce(cluster hometeam_id)
save "output/figA4_part1.dta", replace
restore

* --- Per league: x Top 6 (same regression as Table A7) ---
preserve
statsby b3=_b[homelose_top6] se3=_se[homelose_top6], ///
    by(league) clear: regress extratime_sec homelose_90 hometeam_rank_bigteam homelose_top6 ///
    closed timeoff cards subs fouls goals extra_pass_dist_losing extra_time_goals VAR round ///
    closed_timeoff closed_cards closed_subs closed_fouls closed_goals closed_passdist closed_etgoals closed_VAR closed_round ///
    i.hometeam_id, vce(cluster hometeam_id)
save "output/figA4_part2.dta", replace
restore

* --- Full sample: home bias (= Table 1, column 2) ---
preserve
statsby b1=_b[homelose_90] se1=_se[homelose_90], clear: regress extratime_sec homelose_90 ///
    timeoff cards subs fouls goals extra_pass_dist_losing extra_time_goals VAR round ///
    i.leaguecode i.hometeam_id, vce(cluster hometeam_id)
generate league = "full"      // label this row as the full sample
save "output/figA4_part3.dta", replace
restore

* --- Full sample: x Closed (= Table 1, column 4) ---
preserve
statsby b2=_b[homelose_closed] se2=_se[homelose_closed], clear: regress extratime_sec homelose_90 closed homelose_closed ///
    timeoff cards subs fouls goals extra_pass_dist_losing extra_time_goals VAR round ///
    closed_timeoff closed_cards closed_subs closed_fouls closed_goals closed_passdist closed_etgoals closed_VAR closed_round ///
    i.leaguecode i.hometeam_id, vce(cluster hometeam_id)
generate league = "full"      // label this row as the full sample
save "output/figA4_part4.dta", replace
restore

* --- Full sample: x Top 6 (= Table 2, column 1) ---
preserve
statsby b3=_b[homelose_top6] se3=_se[homelose_top6], clear: regress extratime_sec homelose_90 hometeam_rank_bigteam homelose_top6 ///
    closed timeoff cards subs fouls goals extra_pass_dist_losing extra_time_goals VAR round ///
    closed_timeoff closed_cards closed_subs closed_fouls closed_goals closed_passdist closed_etgoals closed_VAR closed_round ///
    i.leaguecode i.hometeam_id, vce(cluster hometeam_id)
generate league = "full"      // label this row as the full sample
save "output/figA4_part5.dta", replace
restore

* --- Put the pieces together and draw the picture ---
preserve

* leagues: one row per league with b1 b2 b3
use "output/figA4_part1.dta", clear
merge 1:1 league using "output/figA4_part2.dta", nogenerate
save "output/figA4_leagues.dta", replace

* full sample: one row with b1 b2 b3
use "output/figA4_part3.dta", clear
merge 1:1 league using "output/figA4_part4.dta", nogenerate
merge 1:1 league using "output/figA4_part5.dta", nogenerate

* stack them: 6 rows (full sample + 5 leagues)
append using "output/figA4_leagues.dta"
list league b1 b2 b3

* Make a "long" dataset: one row per (league, coefficient)
expand 3
bysort league: generate coef = _n
generate b  = b1  if coef == 1
generate se = se1 if coef == 1
replace  b  = b2  if coef == 2
replace  se = se2 if coef == 2
replace  b  = b3  if coef == 3
replace  se = se3 if coef == 3

* 95% confidence interval (only drawn for the full sample)
generate lo = b - 1.96*se
generate hi = b + 1.96*se

* Vertical position: full sample slightly shifted so the dots don't overlap
generate ypos = coef
replace  ypos = coef - 0.2 if league == "full"

twoway (rcap lo hi ypos if league == "full", horizontal) ///
       (scatter ypos b if league == "full",    msymbol(O)) ///
       (scatter ypos b if league == "england", msymbol(D)) ///
       (scatter ypos b if league == "france",  msymbol(T)) ///
       (scatter ypos b if league == "germany", msymbol(S)) ///
       (scatter ypos b if league == "italy",   msymbol(X) msize(large)) ///
       (scatter ypos b if league == "spain",   msymbol(+) msize(large)), ///
       ylabel(1 "Home bias" 2 "Home lose x Closed" 3 "Home lose x Top 6", angle(0) noticks) ///
       yscale(reverse range(0.5 3.5)) xline(0) xlabel(-20(10)20) ///
       ytitle("") xtitle("Seconds of stoppage time") ///
       legend(order(2 "Full sample (95% CI)" 3 "England" 4 "France" 5 "Germany" 6 "Italy" 7 "Spain") rows(2) position(6))
graph export "output/graphs/Figure_A4_simple.png", as(png) width(800) replace

restore

/* PAPER: same dots as Tables 1, 2, A6, A7. Full-sample bars for x Closed
   cross zero (no crowd effect); x Top 6 is clearly positive.             */


*==========================================================================*
*  END — save and close the log
*==========================================================================*
log close
