# RAG for "Describe your job": look up similar past permits, then ask the LLM.
# Like an open-book exam: the LLM gets notes before it answers.
#
#   1. load_older_permits: the notes = permits issued BEFORE the test months (no peeking)
#   2. get_words: turn a description into its words
#   3. similar_permits: find the 5 older permits that share the most words
#   4. notes_text: turn the 5 permits into lines of text the LLM can read
# llm.py puts the notes in the prompt, and score.py grades LLM vs LLM + RAG.
# The live API has no database, so it reads the notes from a file (made by save_notes.py).

import os

import joblib
import pandas as pd
import psycopg
from dotenv import load_dotenv
import re

notes_file = "models/older_permits.joblib"


# Part 1: load the notes
def load_older_permits():
    load_dotenv()
    query = """
        SELECT city, permit_type, COALESCE(work_category, ''), description
        FROM clean_permits
        WHERE issued_date >= '2025-08-01'
          AND issued_date < '2026-08-01'
          AND TRIM(description) <> ''
    """
    connection = psycopg.connect(os.getenv("DATABASE_URL"))
    rows = connection.execute(query).fetchall()
    connection.close()

    permits = pd.DataFrame(rows, columns=["city", "permit_type", "work_category", "description"])
    return permits


# Part 2: turn a description into its words
def get_words(text):
    lowercase = text.lower()
    words = re.findall(r"[a-z]{3,}", lowercase)
    return set(words)


# Part 3: find the older permits that share the most words
older_permits = None  # empty until the first call


def load_notes():
    # the saved file if there is one (the live API), otherwise the database
    if os.path.exists(notes_file):
        permits = joblib.load(notes_file)
    else:
        permits = load_older_permits()
    # each permit's words, worked out once here instead of on every request
    permits["words"] = permits["description"].map(get_words)
    return permits


def similar_permits(city, description, how_many=5):
    global older_permits
    if older_permits is None:
        older_permits = load_notes()  # only the first call loads
    permits = older_permits

    # only this city's permits
    city_permits = permits[permits["city"] == city].copy()
    # the user's words
    user_words = get_words(description)

    # for each permit: how many words it shares with the user
    # (& keeps only words in BOTH sets)
    city_permits["shared"] = [len(permit_words & user_words) for permit_words in city_permits["words"]]

    # most shared first, keep the top ones
    best = city_permits.sort_values("shared", ascending=False).head(how_many)
    return best[["description", "permit_type", "work_category", "shared"]]


# Part 4: turn the similar permits into text the LLM can read
def notes_text(city, description):
    best = similar_permits(city, description)

    lines = []
    for permit in best.to_dict("records"):  # one dictionary per permit
        category = permit["work_category"] or "(no category)"
        lines.append(f'- "{permit["description"]}" → {permit["permit_type"]} / {category}')
    return "\n".join(lines)


# look at what it finds (only runs when this file is run directly)
if __name__ == "__main__":
    print(notes_text("chicago", "replacing the fence in my backyard"))