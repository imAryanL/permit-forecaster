# Model: learns to forecast permit waits from older permits.
# It's tested on the same newer permits as baseline.py, and it has to
# beat the baseline's scores to be worth using.
#
# python ml/train.py         grades the model on the newer permits (saves nothing)
# python ml/train.py --live  learns from every permit and saves it for the website

import os
import sys

import joblib
import pandas as pd
import psycopg
from dotenv import load_dotenv
from sklearn.ensemble import HistGradientBoostingRegressor

# read DATABASE_URL from the .env file
load_dotenv()
database_url = os.getenv("DATABASE_URL")

def pinball_loss(real, forecast, percentile):
    too_low = (real - forecast).clip(lower=0)
    too_high = (forecast - real).clip(lower=0)
    return (percentile * too_low + (1 - percentile) * too_high).mean()

# the same row order every time, so the scores repeat
query = """
    SELECT city, permit_type, work_category, description, cost, applied_date, issued_date, wait_days
    FROM clean_permits
    ORDER BY id
"""

connection = psycopg.connect(database_url)
rows = connection.execute(query).fetchall()
connection.close()

# turn the rows into a pandas table
columns = ["city", "permit_type", "work_category", "description", "cost", "applied_date", "issued_date", "wait_days"]
permits = pd.DataFrame(rows, columns=columns)
permits["issued_date"] = pd.to_datetime(permits["issued_date"])
permits["applied_date"] = pd.to_datetime(permits["applied_date"])

# split date: learn from permits issued before it, test on the ones after.
# The live model has nothing to test, so it learns from all of them.
live = "--live" in sys.argv
if live:
    cutoff = permits["issued_date"].max() + pd.Timedelta(days=1)
else:
    cutoff = pd.Timestamp("2026-08-01")
is_train = permits["issued_date"] < cutoff

# ---- clues, all known on the day someone applies ----

# work category: the kind of work picked on the application
# (Chicago: express or standard review, Miami: commercial or residential).
# Same rule as permit types: under 50 permits in a city becomes OTHER,
# counted on training permits only so the test months can't sneak in.
permits["work_category"] = permits["work_category"].str.strip().replace("", None)

# 1. count each city's categories, training permits only
category_counts = permits[is_train].groupby(["city", "work_category"]).size()

# 2. the city + category pairs with 50 or more permits
common_pairs = category_counts[category_counts >= 50].index

# 3. for every permit: is its pair common? does it have a category at all?
is_common = permits.set_index(["city", "work_category"]).index.isin(common_pairs)
has_category = permits["work_category"].notna()

# 4. rare = has a category but it isn't common (~ means "not").
#    A missing category stays missing, same as before.
is_rare = has_category & ~is_common
permits.loc[is_rare, "work_category"] = "OTHER"

# description words: a longer description usually means a bigger job.
# Orlando has no descriptions, so those stay blank instead of 0.
permits["description_words"] = permits["description"].str.split().str.len()
permits.loc[permits["description_words"] == 0, "description_words"] = None

# common description: each city's 60 most common descriptions; the rest are OTHER
permits["common_description"] = permits["description"].str.strip().str.upper()
top_60 = permits[is_train].groupby("city")["common_description"].value_counts().groupby("city").head(60)
# turning the panda table into a plain python dictionary: one list per city to save and look things up
top_60_lists = {}
for city, description in top_60.index:
    if city not in top_60_lists:
        top_60_lists[city] = []
    top_60_lists[city].append(description)

# each city's permit types, saved so /forecast and the dropdowns use the same choices
permit_type_lists = {}
for city, permit_type in permits[["city", "permit_type"]].drop_duplicates().values:
    if city not in permit_type_lists:
        permit_type_lists[city] = []
    permit_type_lists[city].append(permit_type)

# each city's work categories, same idea
work_category_lists = {}
for city, work_category in permits[["city", "work_category"]].drop_duplicates().values:
    if city not in work_category_lists:
        work_category_lists[city] = []
    work_category_lists[city].append(work_category)

in_top_60 = permits.set_index(["city", "common_description"]).index.isin(top_60.index)
permits.loc[~in_top_60, "common_description"] = "OTHER"

# the model needs cost as a plain number, and the text clues marked as categories
permits["cost"] = permits["cost"].astype(float)
for column in ["city", "permit_type", "work_category", "common_description"]:
    permits[column] = permits[column].astype("category")

# same split as the baseline, so the scores compare fairly
train = permits[permits["issued_date"] < cutoff].copy()
test = permits[permits["issued_date"] >= cutoff]

# practice for skipped questions: hide some descriptions and costs, so the
# model learns what to guess when someone on the website leaves them out
hide_description = train.sample(frac=0.15, random_state=1).index
train.loc[hide_description, "description_words"] = None
train.loc[hide_description, "common_description"] = "OTHER"
hide_cost = train.sample(frac=0.15, random_state=2).index
train.loc[hide_cost, "cost"] = None

# newer permits count more, because offices change over time:
# a permit from 180 days ago counts half as much as one from today
age = (cutoff - train["issued_date"]).dt.days
weight = 0.5 ** (age / 180)

# save the lists /forecast needs to build the same clues for a new permit
if live:
    os.makedirs("models", exist_ok=True)
    joblib.dump(top_60_lists, "models/top_60_descriptions.joblib")
    joblib.dump(permit_type_lists, "models/permit_types.joblib")
    joblib.dump(work_category_lists, "models/work_categories.joblib")

# the columns the model learns from, all known on the day someone applies
features = ["city", "permit_type", "work_category", "cost", "description_words", "common_description"]

# train one model per percentile, then grade each on the newer permits
for percentile in [0.5, 0.8, 0.9]:
    model = HistGradientBoostingRegressor(loss="quantile", quantile=percentile, random_state=0)
    model.fit(train[features], train["wait_days"], sample_weight=weight)

    # the live model is saved, not graded
    if live:
        joblib.dump(model, f"models/model_{int(percentile * 100)}.joblib")
        continue

    predictions = model.predict(test[features])

    # put each permit's guess next to its real wait
    scored = test.copy()
    scored["forecast"] = predictions

    # grade each city on its own
    for city in scored["city"].unique():
        one_city = scored[scored["city"] == city]
        print(city, pinball_loss(one_city["wait_days"], one_city["forecast"], percentile))

    # share of real waits that came in at or under the guess
    covered = (test["wait_days"] <= predictions).mean()

    print(percentile)
    print(covered)
    print(pinball_loss(test["wait_days"], predictions, percentile))

