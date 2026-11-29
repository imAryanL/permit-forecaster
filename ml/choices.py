# Choices: saves what the web page offers: permit types, work categories and
# Miami's descriptions. Only ones used at least 5 times in the last year,
# most common first. Run it after "python ml/train.py --live".

import os

import joblib
import pandas as pd
import psycopg
from dotenv import load_dotenv

load_dotenv()
database_url = os.getenv("DATABASE_URL")

query = """
    SELECT city, permit_type, work_category, UPPER(TRIM(description)), cost, issued_date
    FROM clean_permits
"""

connection = psycopg.connect(database_url)
rows = connection.execute(query).fetchall()
connection.close()

columns = ["city", "permit_type", "work_category", "description", "cost", "issued_date"]
permits = pd.DataFrame(rows, columns=columns)
permits["cost"] = permits["cost"].astype(float)
permits["issued_date"] = pd.to_datetime(permits["issued_date"])

# a permit without a work category gets an empty one
permits["work_category"] = permits["work_category"].fillna("").str.strip()

# same rule as the model: a category the city rarely uses becomes OTHER
work_category_lists = joblib.load("models/work_categories.joblib")
for city in permits["city"].unique():
    is_rare = (
        (permits["city"] == city)
        & (permits["work_category"] != "")
        & ~permits["work_category"].isin(work_category_lists[city])
    )
    permits.loc[is_rare, "work_category"] = "OTHER"

# how many permits from the last year each choice has
is_recent = permits["issued_date"] >= permits["issued_date"].max() - pd.Timedelta(days=365)
keys = ["city", "permit_type", "work_category"]
recent_counts = permits[is_recent].groupby(keys).size().sort_values(ascending=False, kind="stable")

# city -> permit type -> work category -> facts about it, used for the notes on the result
choices = {}
groups = permits.groupby(keys)
for city, permit_type, work_category in recent_counts[recent_counts >= 5].index:
    group = groups.get_group((city, permit_type, work_category))
    if city not in choices:
        choices[city] = {}
    if permit_type not in choices[city]:
        choices[city][permit_type] = {}
    choices[city][permit_type][work_category] = {
        "permits": len(group),
        # 99 out of 100 permits like this cost less
        "high_cost": group["cost"].quantile(0.99),
    }

# Miami descriptions are standard phrases, so the page shows them as a list.
# Only the ones the model knows: permit type -> descriptions
top_60_lists = joblib.load("models/top_60_descriptions.joblib")
miami = permits[is_recent & (permits["city"] == "miami") & permits["description"].isin(top_60_lists["miami"])]
description_counts = miami.groupby(["permit_type", "description"]).size().sort_values(ascending=False, kind="stable")

descriptions = {"miami": {}}
for permit_type, description in description_counts[description_counts >= 5].index:
    if permit_type not in descriptions["miami"]:
        descriptions["miami"][permit_type] = []
    descriptions["miami"][permit_type].append(description)

joblib.dump(choices, "models/choices.joblib")
joblib.dump(descriptions, "models/descriptions.joblib")
print(choices)
print(descriptions)
