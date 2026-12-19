# City waits: saves how long permits really took in each city over the last year,
# for the website's city pages. These are past waits, not the model's forecasts.
# Run it after a fresh ingest: python ml/city_waits.py

import json
import os

import psycopg
from dotenv import load_dotenv

load_dotenv()

# the last year of each city's permits, grouped by permit type.
# GROUPING SETS gives a row for every permit type, plus one row for the whole city (type is null)
query = """
    WITH newest AS (
        SELECT city, MAX(issued_date) AS last_day
        FROM clean_permits
        GROUP BY city
    )
    SELECT
        p.city,
        p.permit_type,
        COUNT(*),
        PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY p.wait_days),
        PERCENTILE_CONT(0.8) WITHIN GROUP (ORDER BY p.wait_days),
        PERCENTILE_CONT(0.9) WITHIN GROUP (ORDER BY p.wait_days),
        MAX(n.last_day)
    FROM clean_permits p
    JOIN newest n ON n.city = p.city
    WHERE p.issued_date > n.last_day - INTERVAL '1 year'
    GROUP BY GROUPING SETS ((p.city, p.permit_type), (p.city))
    HAVING COUNT(*) >= 50
    ORDER BY p.city, COUNT(*) DESC
"""

connection = psycopg.connect(os.getenv("DATABASE_URL"))
rows = connection.execute(query).fetchall()
connection.close()

cities = {}
for city, permit_type, permits, half, most, nearly_all, last_day in rows:
    # OTHER is a mix of rare types, so its wait doesn't mean anything to a reader
    if permit_type == "OTHER":
        continue
    if city not in cities:
        cities[city] = {"types": []}

    waits = {"permits": permits, "50": round(half), "80": round(most), "90": round(nearly_all)}
    if permit_type is None:
        cities[city]["all"] = waits
        cities[city]["lastDay"] = str(last_day)
    else:
        cities[city]["types"].append({"type": permit_type, **waits})

with open("web/lib/cityWaits.json", "w", encoding="utf-8") as file:
    json.dump(cities, file, indent=2)
    file.write("\n")

for city in cities:
    print(city, cities[city]["all"], len(cities[city]["types"]), "permit types")
