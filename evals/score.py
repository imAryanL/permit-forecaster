# Grades a guesser on both question sets.
# A guesser gets (city, description) and returns a permit type and a work category.
# The category can be None, which means "not sure" (the site then asks the user).

import json

import joblib
import pandas as pd

choices = joblib.load("models/choices.joblib")


def load_questions():
    # city questions: one per description, with every answer the city gave it
    with open("evals/test_questions.json") as file:
        city_questions = json.load(file)

    # homeowner questions: rows with the same city + description are one question
    rows = pd.read_csv("evals/homeowner_questions.csv", keep_default_na=False)
    homeowner_questions = []
    for (city, description), group in rows.groupby(["city", "description"]):
        answers = group[["permit_type", "work_category"]].to_dict("records")
        homeowner_questions.append({"city": city, "description": description, "answers": answers})

    # an empty category means "no category" in both sets
    for question in city_questions + homeowner_questions:
        for answer in question["answers"]:
            answer["work_category"] = answer["work_category"] or None

    return {"city": city_questions, "homeowner": homeowner_questions}


def grade(question, permit_type, work_category):
    answers = question["answers"]
    type_right = any(answer["permit_type"] == permit_type for answer in answers)

    # the category only counts with the right type
    pair_right = any(
        answer["permit_type"] == permit_type and answer["work_category"] == work_category
        for answer in answers
    )
    if pair_right:
        category = "right"
    elif work_category is None:
        category = "not sure"
    else:
        category = "wrong"

    return {"type_right": type_right, "category": category}


def score(guesser, name):
    print(f"\n=== {name} ===")
    for set_name, questions in load_questions().items():
        results = []
        for question in questions:
            permit_type, work_category = guesser(question["city"], question["description"])
            result = grade(question, permit_type, work_category)
            result["city"] = question["city"]
            results.append(result)

        results = pd.DataFrame(results)
        results["category_right"] = results["category"] == "right"
        results["not_sure"] = results["category"] == "not sure"

        by_city = results.groupby("city")[["type_right", "category_right", "not_sure"]].mean()
        by_city.loc["ALL"] = results[["type_right", "category_right", "not_sure"]].mean()
        print(f"\n{set_name} questions ({len(results)})")
        print((by_city * 100).round(0).astype(int).to_string())


# Guess 1: always the city's most common type and its most common category.
# choices.joblib lists them most common first.
def most_common(city, description):
    permit_type = next(iter(choices[city]))
    work_category = next(iter(choices[city][permit_type])) or None
    return permit_type, work_category


# Guess 2: keyword search. Each word in the description votes for the answers
# it went with on older permits (issued before the test months, so no peeking).
def load_word_votes():
    import os

    import psycopg
    from dotenv import load_dotenv

    load_dotenv()
    query = """
        SELECT city, permit_type, COALESCE(work_category, ''), LOWER(description)
        FROM clean_permits
        WHERE issued_date >= '2025-08-01'
          AND issued_date < '2026-08-01'
          AND TRIM(description) <> ''
    """
    connection = psycopg.connect(os.getenv("DATABASE_URL"))
    rows = connection.execute(query).fetchall()
    connection.close()

    permits = pd.DataFrame(rows, columns=["city", "permit_type", "work_category", "text"])
    permits["work_category"] = permits["work_category"].str.strip()

    # one row per word, words of 3+ letters only
    permits["word"] = permits["text"].str.findall(r"[a-z]{3,}")
    words = permits.explode("word").drop_duplicates()
    words = words.dropna(subset=["word"])

    # for each city + word: what share of its permits went to each answer
    counts = words.groupby(["city", "word", "permit_type", "work_category"]).size()
    shares = counts / counts.groupby(["city", "word"]).transform("sum")
    return shares


word_votes = None


def keyword_search(city, description):
    global word_votes
    if word_votes is None:
        word_votes = load_word_votes()

    words = set(pd.Series(description.lower()).str.findall(r"[a-z]{3,}")[0])
    if city not in word_votes.index.get_level_values("city"):
        return most_common(city, description)  # Orlando has no descriptions

    city_votes = word_votes.loc[city]
    known = [word for word in words if word in city_votes.index.get_level_values("word")]
    if not known:
        return most_common(city, description)

    # add up the votes, and keep only answers the site offers
    totals = city_votes.loc[known].groupby(["permit_type", "work_category"]).sum()
    for (permit_type, work_category), _ in totals.sort_values(ascending=False).items():
        if permit_type in choices[city] and work_category in choices[city][permit_type]:
            return permit_type, work_category or None

    return most_common(city, description)


# Guess 3: the LLM (evals/llm.py). It sees the description and the city's choices, never the answers.
def llm(city, description):
    from evals.llm import guess

    try:
        answer = guess(city, description, use_notes=False)
    except Exception as error:  # an API error counts as a miss, but say so
        print(f"LLM error on {city}: {error}")
        return None, None
    return answer.permit_type, answer.work_category



# Guess 4: the LLM plus notes (evals/rag.py): the 5 most similar older permits go in the prompt.
def llm_rag(city, description):
    from evals.llm import guess

    try:
        answer = guess(city, description, use_notes=True)
    except Exception as error:
        print(f"LLM + RAG error on {city}: {error}")
        return None, None
    return answer.permit_type, answer.work_category




if __name__ == "__main__":
    from evals.llm import off_list

    score(most_common, "most common answer")
    score(keyword_search, "keyword search")

    score(llm, "LLM (Claude Haiku)")
    print(f"\nLLM answers off the site's list: {off_list}")

    off_list["type"] = 0
    off_list["category"] = 0
    score(llm_rag, "LLM + RAG (Claude Haiku + 5 similar permits)")
    print(f"\nLLM + RAG answers off the site's list: {off_list}")
