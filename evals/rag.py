# RAG for "Describe your job": look up similar past permits, then ask the LLM.
# Like an open-book exam: the LLM gets notes before it answers.
#
#   1. load_older_permits: the notes = permits issued BEFORE the test months (no peeking)
#   2. get_words: turn a description into its words
#   3. similar_permits: find the 5 older permits that share the most words
#   4. notes_text: turn the 5 permits into lines of text the LLM can read
# llm.py puts the notes in the prompt, and score.py grades LLM vs LLM + RAG.

import os

import pandas as pd
import psycopg
from dotenv import load_dotenv
import re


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


def similar_permits(city, description, how_many=5):
    global older_permits
    if older_permits is None:
        older_permits = load_older_permits()  # only the first call loads
    permits = older_permits

    # only this city's permits
    city_permits = permits[permits["city"] == city].copy()
    # the user's words
    user_words = get_words(description)

    # for each permit: how many words it shares with the user
    shared_counts = []
    for permit_description in city_permits["description"]:
        permit_words = get_words(permit_description)
        shared = permit_words & user_words  # & keeps only words in BOTH sets
        shared_counts.append(len(shared))
    city_permits["shared"] = shared_counts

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