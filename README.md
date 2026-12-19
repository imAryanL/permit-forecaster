<p align="center">
  <img src="web/app/icon.svg" width="80" height="80" alt="brickpermit logo" />
</p>

<h1 align="center">brickpermit</h1>

<p align="center"><em>See how long your building permit will take to be approved.</em></p>

<p align="center"><strong>Live:</strong> <a href="https://brickpermit.vercel.app">brickpermit.vercel.app</a></p>

brickpermit forecasts how many days a building permit will take to get approved in Austin, Chicago, Miami, Orlando and San Francisco. You pick a city, the type of work and its cost, or just describe the job in your own words, and it gives a typical, slower and slow wait with the dates. It's trained on about 654,000 real permits from each city's public records, so homeowners and contractors can plan around the wait instead of guessing.

## Screenshots

<p align="center">
  <img src="docs/screenshots/describe.png" width="420" alt="Describe your job" />
  <img src="docs/screenshots/result.png" width="420" alt="Forecast result" />
</p>

## How it works

1. **Data:** about 664,000 building permits pulled from the open-data portals of Austin, Chicago, Miami, Orlando and San Francisco into PostgreSQL.
2. **Cleaning:** a SQL view drops bad rows (negative waits, records that aren't permits, waits over 4 years), leaving 654,574 permits.
3. **Model:** gradient boosting predicts the typical, slower and slow wait (50th, 80th and 90th percentile). It's tested on the newest 3 months of permits, which it never saw, and compared against a simple baseline.
4. **API:** FastAPI serves the forecast to the Next.js website.
5. **Describe your job (optional):** Claude reads what you type, looks at 5 similar past permits (RAG), and fills in the form. Every answer is checked against the site's real choices. The model, not the AI, predicts the days.

## Results

- The model beats the simple baseline by **19%** on the typical wait and **25 to 27%** on the slow cases.
- On 51 homeowner-style test questions, the AI picks the right permit type **98%** of the time, vs 59% for keyword search.
- Adding RAG raised Claude from 92% to 98% on homeowner questions, and from **44% to 76%** on the cities' own permit text.

Every number is in [RESULTS.md](RESULTS.md), and the reason behind every choice is in [DECISIONS.md](DECISIONS.md).

## Tech stack

| Layer | Technology |
|-------|------------|
| Data | Python, requests, city open-data APIs (Socrata and ArcGIS) |
| Database | PostgreSQL, hand-written SQL (tables, cleaning view) |
| Machine learning | scikit-learn (gradient boosting, quantile loss), pandas |
| API | FastAPI, Pydantic |
| AI | Claude API (Haiku), structured output, RAG over past permits |
| AI testing | Custom evals: 200+ test questions, an answer key and a grader |
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS 4 |
| Testing | pytest, GitHub Actions CI |
| Hosting | Vercel (website), Render (API) |

## Run it locally

You need Python 3.12, Node.js, PostgreSQL with the `permits` database (`sql/migrations/`), and an Anthropic API key for Describe your job.

```
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
```

Fill in `.env`, then load the permits, train the model and save the website's choices:

```
python ingest\orlando.py
python ml\train.py --live
python ml\choices.py
```

Run the other cities' files in `ingest\` the same way. Then start the API and the website:

```
uvicorn api.main:app --port 8000
npm --prefix web install
npm --prefix web run dev
```

The site opens at http://localhost:3000. Run the tests with `pytest`.
