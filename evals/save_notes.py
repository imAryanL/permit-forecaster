# Saves RAG's notes (the older permits) to a file, so the live API doesn't need the database.
# Run it once after a fresh ingest: python -m evals.save_notes

import joblib

from evals.rag import load_older_permits

permits = load_older_permits()
joblib.dump(permits, "models/older_permits.joblib", compress=3)
print(len(permits), "permits saved to models/older_permits.joblib")
