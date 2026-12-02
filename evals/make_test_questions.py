# Makes the test questions for "Describe your job":
# real permits where the description is the question and the type and category are the answers.

import os

import joblib
import pandas as pd
import psycopg
from dotenv import load_dotenv

load_dotenv()
database_url = os.getenv("DATABASE_URL")

query = """
    SELECT id, city, permit_type, work_category, description
    FROM clean_permits
    WHERE issued_date >= '2026-08-01'
      AND TRIM(description) <> ''
    ORDER BY id
"""

connection = psycopg.connect(database_url)
rows = connection.execute(query).fetchall()
connection.close()

columns = ["id", "city", "permit_type", "work_category", "description"]
permits = pd.DataFrame(rows, columns=columns)

# descriptions that start like this are paperwork on an old permit, not a new job
paperwork = (
    "FOR PERMIT",
    "REVIS",
    "REV ",
    "RENEW",
    "TO OBTAIN",
    "RECOMMENCEMENT",
    "RECCOMENCEMENT",  # misspelled in the city data
    "ADDRESSING PERMIT",
)

permits["text"] = permits["description"].str.strip().str.upper()
is_paperwork = permits["text"].str.startswith(paperwork)
permits = permits[~is_paperwork]

# words that name the answer, like SPR for Standard Plan Review
hints = r"\b(SPR|DDS|SC|SELF.CERT\w*|STANDARD PLAN REVIEW|DIRECT DEVELOPER SERVICES)\b"
is_chicago = permits["city"] == "chicago"
permits.loc[is_chicago, "text"] = permits.loc[is_chicago, "text"].str.replace(hints, "", regex=True).str.strip()

# each description becomes one question, with every answer the city gave it
permits["work_category"] = permits["work_category"].fillna("").str.strip()

# what the website offers in each city (made by ml/choices.py)
choices = joblib.load("models/choices.joblib")


def is_on_site(city, permit_type, work_category):
    city_choices = choices[city]
    return permit_type in city_choices and work_category in city_choices[permit_type]


questions = []
for (city, text), group in permits.groupby(["city", "text"]):
    answers = group[["permit_type", "work_category"]].drop_duplicates()

    # keep only answers a user could pick on the site
    on_site = [
        is_on_site(city, row.permit_type, row.work_category)
        for row in answers.itertuples()
    ]
    answers = answers[on_site]

    # no answer left means the question can't be scored
    if answers.empty:
        continue

    questions.append({
        "city": city,
        "description": text,
        "answers": answers.to_dict("records"),
    })

questions = pd.DataFrame(questions)

# 50 questions from each city, and the same 50 every run
picked = questions.groupby("city").sample(50, random_state=0)
picked.to_json("evals/test_questions.json", orient="records", indent=2)

print(picked["city"].value_counts())