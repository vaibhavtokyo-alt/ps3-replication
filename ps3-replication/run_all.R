# Master script. Run from anywhere:
#   Rscript run_all.R        (or open in RStudio and click Source)
# Reads data/for_analysis.dta and writes
#   output/data_check/             variable list, sample counts
#   output/baseline_replication/   comparison with the published tables
#   output/extensions/             E1-E8 results, analysis samples, figures
#   output/log.txt                 complete log

args <- grep("^--file=", commandArgs(FALSE), value = TRUE)
if (length(args)) setwd(dirname(normalizePath(sub("^--file=", "", args[1]))))
if (requireNamespace("rstudioapi", quietly = TRUE) && rstudioapi::isAvailable())
  setwd(dirname(rstudioapi::getSourceEditorContext()$path))

need <- c("haven", "fixest", "dplyr", "ggplot2", "quantreg")
miss <- need[!vapply(need, requireNamespace, logical(1), quietly = TRUE)]
if (length(miss)) {
  cat("Installing packages:", paste(miss, collapse = ", "), "\n")
  install.packages(miss, repos = "https://cloud.r-project.org")
}
dir.create("output", showWarnings = FALSE)

sink("output/log.txt", split = TRUE)
cat("Run:", format(Sys.time()), "|", R.version.string,
    "| fixest", as.character(packageVersion("fixest")),
    "| quantreg", as.character(packageVersion("quantreg")), "\n\n")
for (f in c("code/helper_functions.R", "code/00_list_variables.R",
            "code/01_replicate_published_tables.R", "code/02_extensions.R", "code/03_figures.R")) {
  cat("\n==========", f, "==========\n")
  source(f, echo = FALSE, print.eval = FALSE)
}
cat("\nAll done.\n")
sink()
cat("Done: see output/data_check, output/baseline_replication, output/extensions\n")
