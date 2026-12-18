# API: the web page calls this to get forecasts and the choices for its questions.

import os
from contextlib import asynccontextmanager

import joblib
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from ml.forecast import forecast, permit_type_lists
from pydantic import BaseModel, Field
from evals.llm import guess
from evals import rag

# the choices the web page offers (made by ml/choices.py)
choices = joblib.load("models/choices.joblib")
# Miami's description pick lists (the other cities have none)
descriptions = joblib.load("models/descriptions.joblib")

# runs once when the server starts, before it takes any requests:
# load RAG's 134k notes now, so the first "Describe your job" isn't slow
@asynccontextmanager
async def lifespan(app):
    rag.older_permits = rag.load_notes()
    yield  # the server runs while it's paused here


# the server itself
app = FastAPI(lifespan=lifespan)

# lets the website (a different address) call this server from the browser.
# On the host, ALLOWED_ORIGINS is the live site's address, like https://brickpermit.vercel.app
# (several can be given, split by commas). On our own computer it's the local site.
allowed_origins = os.getenv("ALLOWED_ORIGINS", "http://localhost:3000").split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in allowed_origins],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],  # so the browser can send JSON to /describe
)


# quick check that the server is up
@app.get("/")
def hello():
    return {"message": "permit forecaster is running"}


# reasons this forecast is rougher than usual, shown under the result
def get_notes(city, permit_type, work_category, cost, description):
    notes = []
    # how many past permits match, and how expensive they get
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


# the main one: the ML model predicts the wait (typical, slow, very slow) from the answers
@app.get("/forecast")
def get_forecast(
    city: str,
    permit_type: str,
    cost: float | None = Query(default=None, gt=0),  # optional, must be above 0
    work_category: str | None = None,
    description: str | None = None,
):
    city = city.lower()
    if city not in permit_type_lists:
        raise HTTPException(status_code=400, detail=f"Unknown city: {city}")
    result = forecast(city, permit_type, work_category, cost, description)
    result["notes"] = get_notes(city, permit_type, work_category, cost, description)
    return result


# the permit type buttons for a city
@app.get("/permit-types")
def get_permit_types(city: str):
    city = city.lower()
    if city not in choices:
        raise HTTPException(status_code=400, detail=f"Unknown city: {city}")
    return list(choices[city])


# the work category buttons for a permit type
@app.get("/work-categories")
def get_work_categories(city: str, permit_type: str):
    city = city.lower()
    if city not in choices:
        raise HTTPException(status_code=400, detail=f"Unknown city: {city}")
    if permit_type not in choices[city]:
        raise HTTPException(status_code=400, detail=f"Unknown permit type: {permit_type}")
    # an empty category means the city left it blank, so it isn't a choice
    return [category for category in choices[city][permit_type] if category != ""]


# the description pick list for a permit type
@app.get("/descriptions")
def get_descriptions(city: str, permit_type: str):
    # only Miami has a list, every other city gets an empty one
    return descriptions.get(city.lower(), {}).get(permit_type, [])


# what the website sends when someone types out their job
class DescribeRequest(BaseModel):
    city: str
    text: str = Field(min_length=3, max_length=200)  # short jobs only, keeps each LLM call cheap


# "Describe your job": the LLM (with RAG) turns typed text into the site's answers.
# It only picks from the site's choices; it never predicts days.
@app.post("/describe")
def describe(request: DescribeRequest):
    city = request.city.lower()
    if city not in choices:
        raise HTTPException(status_code=400, detail=f"Unknown city: {city}")
    # returns permit_type, work_category, cost ("" or null means "ask the normal question")
    try:
        return guess(city, request.text)
    except Exception as error:
        # LLM down or broken: answer "not sure" on everything, so the site shows the normal questions
        print(f"describe failed: {error}")
        return {"permit_type": "", "work_category": None, "cost": None}
