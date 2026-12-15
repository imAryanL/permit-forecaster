# Results

All the numbers for this project in one place: the data, the cleaning, the test, the simple guess, the model, and how they stack up. Model numbers were rerun on 2026-11-29 and the AI exam on 2026-12-15. The reasons behind each choice are in [DECISIONS.md](DECISIONS.md).

## The short version

1. I collected **664,069 real building permits** from 5 cities and cleaned them down to **654,574**.
2. For each permit I know how many days it took from applying to getting approved. That's what the model learns to predict.
3. I hid the newest permits (August to October 2026) and had the model guess them, like a final exam it never studied for.
4. I compared it to a simple guess (the **baseline**): "a permit takes about as long as the same kind of permit did last spring."
5. The model beat the simple guess by **19%** on the typical case and **25 to 27%** on the slow cases.
6. It does best in **Miami and Austin**, the two slowest cities, where planning around the wait matters most.
7. For the optional text box, an AI with RAG picks the right permit type **98%** of the time on homeowner questions, vs 59% for keyword search (section 11).

## Words used here

| Word | Plain meaning |
|---|---|
| Wait | Days from applying for a permit to getting it approved. |
| 50th / 80th / 90th percentile | The typical wait / a slower wait / a slow wait. "90th" means 9 out of 10 permits should finish by then. |
| Baseline | The simple guess the model has to beat. If the model can't beat it, the model is pointless. |
| Clue | Something the model looks at to make its guess, like city, permit type or cost. |
| Train / test | Train = older permits the model learns from. Test = newer permits it never saw, used to grade it. |
| Pinball loss | The grade. Lower is better, like golf. On the slow cases, guessing too low costs more points than guessing too high. |
| Coverage | How often the real wait came in at or under the forecast. The 90th should be about 90%. |
| Leak | When the model accidentally gets a hint from the test permits. It makes scores look better than they really are. |

## At a glance

| | |
|---|---|
| Permits loaded | 664,069 from 5 cities, issued 2023-01-01 to 2026-10-26 |
| Permits after cleaning | 654,574 (98.6% kept) |
| Train / test | 616,018 issued before 2026-08-01 / 38,556 issued 2026-08-01 to 2026-10-26 |
| Model | `HistGradientBoostingRegressor`, one model each for the 50th, 80th and 90th percentile |
| Clues | city, permit type, work category, cost, description word count, common description |
| Score (pinball loss, lower is better) | **25.94 / 27.69 / 21.94** vs baseline 31.99 / 37.02 / 30.21 |
| Better than the baseline | **19% / 25% / 27%** at the 50th / 80th / 90th |
| Typical guess off by | 51.9 days on average, vs 64.0 for the baseline |
| Coverage (should be about 50 / 80 / 90%) | 48.5% / 79.1% / 89.7% |

## 1. The data

Pulled from each city's open data API into one Postgres `permits` table. Only permits issued since 2023-01-01.

| City | Source | Permits loaded | Issued through |
|---|---|---|---|
| Austin | Socrata | 217,192 | 2026-10-26 |
| Chicago | Socrata `ydr8-5enu` | 126,314 | 2026-10-26 |
| Orlando | Socrata `ryhf-m453` | 121,069 | 2026-10-21 |
| Miami | ArcGIS `Building_Permits_Since_2014` | 116,635 | 2026-10-26 |
| San Francisco | Socrata `i98e-djp9` | 82,859 | 2026-10-26 |
| **Total** | | **664,069** | |

## 2. Cleaning

All cleaning happens in the `clean_permits` view, so the original table is never changed.

| Rule | Rows it hits |
|---|---|
| Drop negative waits (issued before applied) | 86 |
| Drop waits over 4 years (1,460 days) | 4,010 |
| Drop 3 types that aren't a normal permit | 5,747 (Miami recertification 4,307, Chicago reinstate 1,378, Orlando concurrency 62) |
| Permit types under 50 per city become OTHER | 50 rows, kept |
| Cost of $0 or less becomes missing | rows kept |
| Fix a dash character in a Chicago type name | 71,504 rows, kept |

Some rows break more than one rule, so in total **9,495 rows were removed (1.4%)**, leaving **654,574**.

**In plain English:** I threw away less than 2% of the data, only rows that were broken (approved before they were applied for), stuck for over 4 years, or not really a building permit.

| City | Before | After | Kept |
|---|---|---|---|
| Austin | 217,192 | 215,231 | 99.1% |
| Chicago | 126,314 | 124,867 | 98.9% |
| Orlando | 121,069 | 120,917 | 99.9% |
| Miami | 116,635 | 111,081 | 95.2% |
| San Francisco | 82,859 | 82,478 | 99.5% |

## 3. What the clean data looks like

Wait = days from applied to issued.

| City | Permits | Median wait | 80th percentile | 90th percentile | Same day | Has a cost | Has a description | Permit types |
|---|---|---|---|---|---|---|---|---|
| Miami | 111,081 | 62 | 235 | 426 | 4.8% | 97.1% | yes | 16 |
| Austin | 215,231 | 27 | 181 | 357 | 4.9% | 10.0% | yes | 5 |
| Chicago | 124,867 | 4 | 35 | 82 | 33.0% | 89.3% | yes | 8 |
| Orlando | 120,917 | 2 | 31 | 68 | 35.2% | 92.1% | no | 10 |
| San Francisco | 82,478 | 0 | 27 | 95 | 52.3% | 99.6% | yes | 8 |

Miami is the slowest city by far. Its median permit takes about 2 months, and 1 in 10 takes over a year. Over half of San Francisco permits are approved the same day.

## 4. Train and test split

Split on **issued date** at 2026-08-01. The model learns from older permits and is graded on newer ones it never saw.

| City | Train (before 8/1) | Test (8/1 to 10/26) |
|---|---|---|
| Austin | 201,205 | 14,026 |
| Chicago | 116,474 | 8,393 |
| Orlando | 115,358 | 5,559 |
| Miami | 104,018 | 7,063 |
| San Francisco | 78,963 | 3,515 |
| **Total** | **616,018** | **38,556** |

**In plain English:** the model studies 94% of the permits (the older ones) and gets tested on the newest 6%, the same way it would have to guess real permits in the future.

## 5. How forecasts are scored

- **Pinball loss** (lower is better): for the 90th percentile, a guess that's too low costs 0.9 points per day and one that's too high costs 0.1 per day. That way the model can't win by always guessing huge numbers. At the 50th percentile it's exactly half the average miss in days.
- **Coverage**: how often the real wait came in at or under the guess. The 50th should cover about 50%, the 80th about 80% and the 90th about 90%. Too low means the slow-case date is too early. Too high means it's padded with extra days.
- Only compare pinball scores at the same percentile. The 90th scoring lower than the 80th doesn't make it better.

## 6. Baseline

The simple guess the model has to beat: for each city and permit type, the 50th, 80th and 90th percentile wait of permits issued in the 90 days before the cutoff (42,926 permits, 2026-05-03 to 2026-07-31).

| Percentile | Pinball loss | Coverage |
|---|---|---|
| 50th | 31.99 | 51.5% |
| 80th | 37.02 | 79.5% |
| 90th | 30.21 | 89.7% |

It's off by 64.0 days on average at the 50th.

**In plain English:** the simple guess is already decent (its coverage is on target), so to win, the model has to give tighter, more specific forecasts without missing more often.

## 7. How the model got better

Pinball loss at each step. Every clue I kept made all 3 percentiles better and kept coverage on target. The rows before the last one were run before I fixed the row order (see section 9), so they can be off by up to about 0.1.

**In plain English:** each row is one new clue I gave the model. Work category was the biggest single jump. The scores keep going down, and down is good.

| Step | 50th | 80th | 90th | vs baseline |
|---|---|---|---|---|
| Baseline | 31.99 | 37.02 | 30.21 | |
| Model: city, permit type, cost | 30.56 | 35.10 | 28.54 | 4% / 5% / 6% better |
| + work category | 27.52 | 29.95 | 23.89 | 14% / 19% / 21% better |
| + description word count | 26.68 | 28.79 | 22.86 | 17% / 22% / 24% better |
| + common description (top 60 per city) | 26.16 | 27.90 | 22.02 | 18% / 25% / 27% better |
| Leak fix (lists built from training permits only) | 26.14 | 27.97 | 22.15 | 18% / 24% / 27% better |
| Hide some answers + newer permits count more | **25.94** | **27.69** | **21.94** | **19% / 25% / 27% better** |

```mermaid
xychart-beta
    title "Pinball loss at the 50th percentile (lower is better)"
    x-axis ["Baseline", "3 clues", "+ work category", "+ word count", "+ common description", "Leak fix", "Hide + newer"]
    y-axis "Pinball loss" 0 --> 35
    bar [31.99, 30.56, 27.52, 26.68, 26.16, 26.14, 25.94]
```

### Clues tried and dropped

| Clue | 50th / 80th / 90th | Why dropped |
|---|---|---|
| Applied month | 31.11 / 36.55 / 29.13 vs 30.56 / 35.10 / 28.54 | Worse at all 3 |
| Applied weekday | 30.58 / 35.22 / 28.61 vs 30.56 / 35.10 / 28.54 | Tie, slightly worse |
| How busy the city was (permits issued in the 30 days before) | 30.50 / 34.64 / 28.47 vs 30.56 / 35.10 / 28.54 | Better pinball but coverage fell to 45 / 75 / 86%, and 3 cities got worse |

**In plain English:** not every idea helps. I tried these, measured them, and dropped them because the scores got worse or the forecasts started missing more often.

I never tried the year a permit was applied for. The test is split on the approval date, so the year would teach the model that newer permits are faster, which is a leak. Permit status is never used either, because nobody knows it on the day they apply.

## 8. Final model vs baseline, by city

### Pinball loss (lower is better)

| City | 50th | 80th | 90th |
|---|---|---|---|
| Miami | 45.38 vs 57.77 (**21% better**) | 45.11 vs 63.16 (**29%**) | 33.38 vs 48.78 (**32%**) |
| Austin | 33.84 vs 42.63 (**21%**) | 36.89 vs 51.08 (**28%**) | 29.24 vs 42.20 (**31%**) |
| Orlando | 10.28 vs 11.98 (14%) | 12.17 vs 15.17 (20%) | 10.80 vs 13.77 (22%) |
| Chicago | 10.89 vs 12.14 (10%) | 11.17 vs 12.70 (12%) | 9.21 vs 10.24 (10%) |
| San Francisco | 16.09 vs 16.76 (4%) | 19.99 vs 20.97 (5%) | 17.88 vs 18.69 (4%) |
| **All cities** | **25.94 vs 31.99 (19%)** | **27.69 vs 37.02 (25%)** | **21.94 vs 30.21 (27%)** |

```mermaid
xychart-beta
    title "Pinball loss at the 90th percentile by city: baseline (back) vs model (front)"
    x-axis ["Miami", "Austin", "San Francisco", "Orlando", "Chicago"]
    y-axis "Pinball loss" 0 --> 50
    bar [48.78, 42.20, 18.69, 13.77, 10.24]
    bar [33.38, 29.24, 17.88, 10.80, 9.21]
```

The model does best in the two slowest cities, Miami and Austin, and on the slow cases (80th and 90th). San Francisco improves the least (4 to 5%). Over half its permits are same-day and the permit type already tells you which ones, so the simple guess is already good there.

### Coverage (target 50 / 80 / 90%)

| City | Model 50th | Model 80th | Model 90th | Baseline 50th | Baseline 80th | Baseline 90th |
|---|---|---|---|---|---|---|
| Austin | 47.9% | 80.5% | 90.8% | 52.4% | 80.1% | 91.7% |
| Chicago | 48.5% | 78.7% | 88.6% | 51.8% | 79.1% | 88.3% |
| Miami | 53.7% | 80.2% | 89.7% | 49.7% | 80.1% | 89.2% |
| Orlando | 45.4% | 76.5% | 89.1% | 54.0% | 80.8% | 89.0% |
| San Francisco | 45.3% | 77.0% | 88.6% | 47.3% | 75.1% | 87.5% |
| **All cities** | **48.5%** | **79.1%** | **89.7%** | **51.5%** | **79.5%** | **89.7%** |

Overall coverage is close to target, a little low at all 3. By city, Orlando and San Francisco are lowest at the 80th (about 77%), so their slow-case dates are a little too early.

**In plain English:** when the model says "9 out of 10 permits like yours finish within X days," that's true about 9 out of 10 times. So the model doesn't only score better, its dates also hold up.

## 9. Checks that the gains are real

<details>
<summary>Practice test, leak fix, spot check, repeat runs and automated tests (click to open)</summary>

**Practice test.** I graded seven versions of the model on the same Aug to Oct test, so the model could end up fitting those exact permits. So I checked the clues again on months I never used to pick them: train before 2026-05-01 (572,422 permits), test May to July 2026 (43,596).

| Percentile | 3 clues | 6 clues | Better by (practice) | Better by (real test) |
|---|---|---|---|---|
| 50th | 31.22 | 26.61 | 15% | 14% |
| 80th | 36.18 | 28.73 | 21% | 21% |
| 90th | 29.24 | 22.69 | 22% | 23% |

Every city improved on the practice test too, and coverage stayed on target (52.0%, 81.1%, 91.3%).

**In plain English:** the clues worked just as well on a different set of months, so the model didn't just get lucky on one test.

**Leak fix (2026-11-25).** The common-description list and the rare work category rule were first made from all permits, test months included. Now they're made from training permits only. Scores moved by less than 0.15 (26.16 / 27.90 / 22.02 before, 26.14 / 27.97 / 22.15 after), so the leak was real but tiny.

**Spot check through the API.** I sent 20 random real permits issued after 8/1 (Miami, Orlando, Chicago) through `/forecast`. 19 of 20 came in under the 90th, 18 of 20 under the 80th, and 12 of 20 under the 50th. The one miss was tearing down a 3-story building in Chicago (real wait 76 days, 90th guess 73). The model can't tell that apart from tearing down something small.

**Final model on the practice test (2026-11-29).** Trained on permits issued before 2026-05-01 and graded on May to July 2026. "Before" is the same 6 clues without hiding answers or making newer permits count more.

| Percentile | Baseline | Before | Final model | Final vs baseline |
|---|---|---|---|---|
| 50th | 32.94 | 26.64 | 26.43 | 20% better |
| 80th | 38.88 | 28.78 | 28.15 | 28% better |
| 90th | 31.91 | 22.66 | 22.23 | 30% better |

Coverage was 50.8%, 80.4% and 90.4%.

**Same numbers every run (2026-11-29).** The SQL in `train.py` didn't set an order, so Postgres could hand back the permits in a different order each time and the scores moved by up to about 0.1 (25.94 / 27.61 / 21.93 in one run, 25.90 / 27.62 / 21.90 in another). With `ORDER BY id`, four runs gave the same 25.94 / 27.69 / 21.94.

**Automated tests.** 17 tests check the forecast rules and the API (never below 0 days, slower dates never earlier, bad inputs rejected). They use pretend models so they can run without the database. They check the code's rules, not how good the model's guesses are.

</details>

## 10. Website answers vs city records

<details>
<summary>Skipped answers and typed descriptions (click to open)</summary>

The scores above use each city's full records. People on the website skip questions and use their own words, so I tested those cases here, on the Aug to Oct test.

**Skipped answers.** Hiding 15% of descriptions and 15% of costs in training teaches the model what to guess when an answer is missing. "Before" is the model without hiding answers or making newer permits count more. All cities together, 50th / 80th / 90th:

| Answers given | Before | Final model |
|---|---|---|
| Everything | 26.13 / 27.98 / 22.12 | 25.94 / 27.69 / 21.94 |
| Cost skipped | 29.92 / 32.08 / 24.87 | 26.66 / 28.78 / 22.74 |
| Description skipped | 29.60 / 31.64 / 25.01 | 27.82 / 30.23 / 24.11 |

Miami gains the most: at the 50th, cost skipped went from 61.70 to 46.94 and description skipped from 61.76 to 54.47. The downside is a slightly worse Miami score when everything is answered (44.90 to 45.38).

**Typed descriptions.** I made fake typed answers: short descriptions (4 to 10 words) that match nothing on the city's list, like a real person might type. Pinball at the 50th, then coverage at the 80th (target about 80%):

| City | City's own text | Typed, 4 to 10 words | Question skipped |
|---|---|---|---|
| Chicago | 10.89, 79% | 11.21, **72%** | 11.17, 78% |
| San Francisco | 16.09, 77% | 16.22, **71%** | 16.23, 76% |
| Austin | 33.84, 81% | 34.26, 83% | 34.23, 80% |

In Chicago and San Francisco the typed text made the slow-case dates too early. City descriptions there are long (Chicago's median is 22 words), so a short one looks like a small job. Skipping the question scores about the same and keeps coverage close to normal, so the website only asks in Miami, where people pick from a list. The practice test showed the same thing (80th coverage was 74% in both cities when typed, and 79% in Chicago and 78% in San Francisco when skipped).

**In plain English:** asking people to describe the job in their own words made the dates in those two cities less reliable, and it didn't help Austin, so I stopped asking.

This is about the model reading typed text. The website's Describe your job box is different: the typed text goes to an AI that fills in the form, and the model still only gets a description in Miami. See section 11.

</details>

## 11. Describe your job (AI)

The website has an optional text box. Someone types their job, an AI (Claude Haiku) picks the permit type and work category from the site's own lists, and they check its picks. The model still makes the forecast. The AI only fills in the form.

To grade it, I made an exam with an answer key (`evals/`):

- **51 homeowner questions**, typed the way a normal person would ("new roof on my house after the storm"). I checked each answer against how the city filed real permits with the same words (`evals/answer_check.md`).
- **200 city questions**, taken from the cities' own permit descriptions, issued before the test months. These are full of permit jargon.

Four guessers took the exam. Each one only sees the description and the city's list of choices, never the answers. % right on permit type / work category, run on 2026-12-15:

| Guesser | Homeowner questions | City questions |
|---|---|---|
| Most common answer for the city | 43% / 18% | 58% / 39% |
| Keyword search over older permits | 59% / 29% | **78% / 64%** |
| Claude Haiku | 92% / 88% | 44% / 28% |
| **Claude Haiku + RAG** (5 similar older permits in the prompt) | **98% / 90%** | 76% / 57% |

**In plain English:** on questions typed like a real person, the AI with RAG gets the permit type right 98% of the time, and keyword search only gets 59%. On the cities' own jargon, plain Claude did badly (44%) and said "not sure" on 48% of them. Showing it 5 similar real permits first (RAG) brought it up to 76%.

- Keyword search still wins on city text, because that text uses the exact words older permits used. Homeowner questions are the ones that match how people use the site, and there RAG wins by a lot.
- When the AI isn't sure, it leaves the answer blank, and the site asks that question with the normal buttons. Homeowner questions got "not sure" 4% of the time.
- Every answer is checked against the site's list. With RAG, 14 category answers were off the list and counted as wrong (37 without RAG). Permit type was never off the list.
- The similar-permit search takes about 0.1 to 0.25 seconds per question.

## 12. Known limits

- Common descriptions only help where people type the same words. The top 60 match 58% of Miami permits but only 17% of Austin, 13% of San Francisco and 6% of Chicago over all years. In the Aug to Oct test it's 57%, 12%, 0.3% and 3%. San Francisco fell from about 11% in early 2026 to under 1% because most roofing permits drop out of the data in July 2026 (about 370 a month before, 127 in July, 73 in September). I don't know yet if the city moved them to another system.
- The typed-description test used fake answers I made. No real users were tested.
- Most of the 51 homeowner questions were written with Claude's help, and I checked each one against real permits. They're still not real users. The AI exam is small, so a few questions can move a score by several points.
- Miami is less sure when someone's job isn't on the list: 54.47 instead of 45.38 at the 50th.
- Some kinds of permit are rare. San Francisco "new building (not wood frame)" with no category has only 56 past permits, so its dates are far apart. The website shows a note when there are fewer than 100.
- Chicago permits for tearing down a building come out low (about 42 days typical for a $15,000 to $50,000 job, but the real median since August is 62).
- Only 10% of Austin permits have a cost, so Austin guesses rely on permit type and work category.
- Orlando has no descriptions, and its same-day permits are mixed into big general types, so Orlando guesses are less sure.
- The "permit types under 50 become OTHER" rule in the SQL view still counts all months, including the test months. It touches 50 rows.
- The test date stays at 2026-08-01 so scores can be compared over time. The website uses a model trained on every permit through 2026-10-26 (`train.py --live`), which can't be graded until newer permits come in. It was saved before the row order fix, and it has to be retrained as time passes.
- The spot check in section 9 was run on an earlier model (2026-11-18).

## How to reproduce

```
.venv\Scripts\python ml\baseline.py
.venv\Scripts\python ml\train.py
```

Both need the `permits` database with the `clean_permits` view (`sql/migrations/`). `train.py` only grades the model. To save what the website uses, run these two in this order:

```
.venv\Scripts\python ml\train.py --live
.venv\Scripts\python ml\choices.py
```
