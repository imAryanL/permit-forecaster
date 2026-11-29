# API: the web page calls this to get forecasts and the choices for its questions.

import joblib
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from ml.forecast import forecast, permit_type_lists

# the choices the web page offers (made by ml/choices.py)
choices = joblib.load("models/choices.joblib")
descriptions = joblib.load("models/descriptions.joblib")

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_methods=["GET"],
)

@app.get("/")
def hello():
    return {"message": "permit forecaster is running"}


# reasons this forecast is rougher than usual, shown under the result
def get_notes(city, permit_type, work_category, cost, description):
    notes = []
    facts = choices[city].get(permit_type, {}).get(work_category or "")

    if facts and facts["permits"] < 100:
        notes.append(f"There are only {facts['permits']} past permits like this one.")
    if facts and cost and cost > facts["high_cost"]:
        notes.append("Your job costs more than 99 out of 100 permits like this one.")
    # almost no Austin permits have a cost, so skipping it there is normal
    if cost is None and city != "austin":
        notes.append("You skipped the cost.")
    if not description and permit_type in descriptions.get(city, {}):
        notes.append("You didn't pick a description.")
    return notes


@app.get("/forecast")
def get_forecast(
    city: str,
    permit_type: str,
    cost: float | None = Query(default=None, gt=0),
    work_category: str | None = None,
    description: str | None = None,
):
    city = city.lower()
    if city not in permit_type_lists:
        raise HTTPException(status_code=400, detail=f"Unknown city: {city}")
    result = forecast(city, permit_type, work_category, cost, description)
    result["notes"] = get_notes(city, permit_type, work_category, cost, description)
    return result


@app.get("/permit-types")
def get_permit_types(city: str):
    city = city.lower()
    if city not in choices:
        raise HTTPException(status_code=400, detail=f"Unknown city: {city}")
    return list(choices[city])


@app.get("/work-categories")
def get_work_categories(city: str, permit_type: str):
    city = city.lower()
    if city not in choices:
        raise HTTPException(status_code=400, detail=f"Unknown city: {city}")
    if permit_type not in choices[city]:
        raise HTTPException(status_code=400, detail=f"Unknown permit type: {permit_type}")
    # an empty category means the city left it blank, so it isn't a choice
    return [category for category in choices[city][permit_type] if category != ""]


@app.get("/descriptions")
def get_descriptions(city: str, permit_type: str):
    # only Miami has a list, every other city gets an empty one
    return descriptions.get(city.lower(), {}).get(permit_type, [])
