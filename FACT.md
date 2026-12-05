# Fact check: social-spending-by-country

Claims (README, datapackage description and three view descriptions), all from `archive/socx-aggregates.csv` (OECD, retrieved 2026-12-05) via `data/*.csv`:

- 42 countries; 1,560 country-year rows 1980-2024; 23 countries with a 1980 total; latest.csv 42 rows (24 in 2024, 10 in 2023, 5 in 2022, 3 in 2021).
- OECD average public total: 14.404 (1980), 23.32 (2020), 21.229 (2024). Areas: old age 4.973 (1980), 7.746 (2021); health 4.08, 6.637; family 1.457, 2.314; unemployment 0.569, 1.034.
- Latest: Austria 31.554, Finland 31.437, France 30.649 (third), Belgium 28.573, Germany 27.854, Italy 27.569, Denmark 26.423, Sweden 26.086, US 19.814, Mexico 10.034 (2023), Peru 7.548 (2023); median of the 42 is 20.155.
- France 1980 20.333; US 1980 12.86; Korea 2000 4.245, 2024 15.326; Canada 2022 public 19.331, voluntary private 5.082.
- Where all nine areas and the public total are present, country rows agree within 0.002; the OECD average's areas do not necessarily sum to its public total (gap up to 0.571, 1983).
- Codex gpt-6.1-sol check (2026-12-05): PASS-WITH-FIXES, 7 must-fixes (47% not 'half'; France is 30.6%, not 31%+; old age rose most in points, not fastest in percent; area-sum scope; public-only area wording; terms 'verbatim' wording; area chart title), all applied.
