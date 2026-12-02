# Makes evals/answer_check.md: for each homeowner question, how the city really
# filed older permits that mention the same words. A fair check of the answer key,
# because the evidence comes from city records, not from an LLM.

import os

import pandas as pd
import psycopg
from dotenv import load_dotenv

load_dotenv()

# words to search for each question (all must appear in the description)
keywords = {
    ("austin", "swapping out my water heater for a new one"): ["water heater"],
    ("austin", "replacing the AC unit at my house"): ["hvac", "replace"],
    ("austin", "adding a bedroom onto the back of my house, about $60k"): ["addition", "bedroom"],
    ("austin", "upgrading my electrical panel to 200 amps"): ["panel", "200"],
    ("austin", "building a new house on my empty lot"): ["new", "single family"],
    ("austin", "fixing a leaking pipe under my slab"): ["leak"],
    ("austin", "pouring a new driveway"): ["driveway"],
    ("austin", "installing a sprinkler system in my yard"): ["irrigation"],
    ("austin", "tearing down my old garage"): ["demo", "garage"],
    ("austin", "redoing my kitchen, about $40k"): ["kitchen", "remodel"],
    ("chicago", "redoing my kitchen"): ["kitchen"],
    ("chicago", "replacing the roof on my house"): ["roof"],
    ("chicago", "swapping my old furnace for a new one"): ["furnace"],
    ("chicago", "fixing my back porch"): ["porch"],
    ("chicago", "gut rehab of my two flat, about $150k"): ["gut rehab"],
    ("chicago", "building a new single family home"): ["erect", "single family"],
    ("chicago", "tearing down my garage"): ["wreck", "garage"],
    ("chicago", "hanging a sign over my coffee shop"): ["sign"],
    ("chicago", "putting in a wheelchair lift at my building"): ["lift"],
    ("chicago", "finishing my basement into a rec room"): ["basement"],
    ("miami", "replacing my old AC at my house, about $8k"): ["a/c"],
    ("miami", "new roof on my house after the storm"): ["roof"],
    ("miami", "fixing some stuff in my bathroom"): ["bathroom"],
    ("miami", "redoing the floors and walls at my restaurant, about $25k"): ["floor"],
    ("miami", "adding a second floor to my house"): ["addition"],
    ("miami", "rewiring my whole house"): ["wiring"],
    ("miami", "putting a sign up for my shop"): ["sign"],
    ("miami", "cutting down a big tree in my front yard"): ["tree"],
    ("miami", "hooking up a gas line for a new stove in my house"): ["gas"],
    ("miami", "kitchen remodel with new outlets in my condo"): ["kitchen"],
    ("san_francisco", "remodeling the bathroom in my house"): ["bathroom", "remodel"],
    ("san_francisco", "replacing the windows in my apartment building"): ["window"],
    ("san_francisco", "adding a bedroom and bath to my house, about $200k"): ["addition", "bedroom"],
    ("san_francisco", "building a new house on my lot"): ["erect", "single family"],
    ("san_francisco", "hanging a sign for my restaurant"): ["sign"],
    ("san_francisco", "tearing down my house"): ["demolish"],
    ("san_francisco", "remodeling the kitchen in my two-unit building"): ["kitchen", "remodel"],
    ("san_francisco", "fixing up my hair salon"): ["salon"],
    ("san_francisco", "redoing the office space we rent downtown"): ["office"],
    ("san_francisco", "fixing dry rot on my back stairs"): ["dry rot"],
}

questions = pd.read_csv("evals/homeowner_questions.csv", keep_default_na=False)
connection = psycopg.connect(os.getenv("DATABASE_URL"))

lines = [
    "# Answer key check",
    "",
    "For each homeowner question: my answer, then how the city filed older permits",
    "(issued before 2026-08-01) whose description has the same words.",
    "Mark each row ✅ (real permits agree) or ❌ + the right answer.",
    "Orlando has no descriptions: check those on the City of Orlando permit pages.",
    "",
]

for city, city_questions in questions.groupby("city", sort=False):
    lines += [f"## {city}", "", "| ✅/❌ | question | my answer | real older permits (top 3) |", "|---|---|---|---|"]

    for description, rows in city_questions.groupby("description", sort=False):
        mine = "<br>".join(f"{r.permit_type} / {r.work_category or '(blank)'}" for r in rows.itertuples())
        words = keywords.get((city, description))

        if words is None:
            evidence = "no descriptions in Orlando: check the city website"
        else:
            where = " AND ".join("LOWER(description) LIKE %s" for _ in words)
            query = f"""
                SELECT permit_type, COALESCE(work_category, ''), COUNT(*)
                FROM clean_permits
                WHERE city = %s AND issued_date < '2026-08-01' AND {where}
                GROUP BY 1, 2 ORDER BY 3 DESC
            """
            found = connection.execute(query, [city] + [f"%{w}%" for w in words]).fetchall()
            total = sum(n for _, _, n in found)
            top = [f"{t} / {c or '(none)'}: {n} ({n / total:.0%})" for t, c, n in found[:3]]
            evidence = f"search `{' + '.join(words)}`, {total} permits<br>" + "<br>".join(top) if found else f"search `{' + '.join(words)}`: no permits found"

        lines.append(f"|  | {description} | {mine} | {evidence} |")

    lines.append("")

connection.close()

with open("evals/answer_check.md", "w", encoding="utf-8") as file:
    file.write("\n".join(lines))

print("wrote evals/answer_check.md")
