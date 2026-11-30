# Test setup: small pretend models and lists, because the real ones aren't on GitHub.
# The tests check our own rules (inputs, order, errors), not how accurate the model is.

import joblib
import pytest


# a pretend model that always answers the same number of days
class FakeModel:
    def __init__(self, days):
        self.days = days

    def predict(self, clues):
        return [self.days]


fake_files = {
    "models/model_50.joblib": FakeModel(10),
    "models/model_80.joblib": FakeModel(20),
    "models/model_90.joblib": FakeModel(30),
    "models/top_60_descriptions.joblib": {"miami": ["REROOF", "FLAT ROOF"]},
    "models/permit_types.joblib": {"miami": ["ROOFING", "OTHER"], "orlando": ["Demolition Permit"]},
    "models/work_categories.joblib": {"miami": ["Residential", "OTHER"], "orlando": [None]},
    "models/choices.joblib": {
        "miami": {"ROOFING": {"Residential": {"permits": 500, "high_cost": 90000}}},
        "orlando": {"Demolition Permit": {"": {"permits": 40, "high_cost": 50000}}},
    },
    "models/descriptions.joblib": {"miami": {"ROOFING": ["REROOF", "FLAT ROOF"]}},
}

# forecast.py and main.py load their files when they're imported,
# so hand them the pretend ones while importing, then put the real load back
real_load = joblib.load
joblib.load = lambda path: fake_files[path]
from api import main
from ml import forecast as forecast_file
joblib.load = real_load


# lets a test pick the three numbers the models answer with
@pytest.fixture
def set_models(monkeypatch):
    def use(fifty, eighty, ninety):
        fakes = {50: FakeModel(fifty), 80: FakeModel(eighty), 90: FakeModel(ninety)}
        monkeypatch.setattr(forecast_file, "models", fakes)

    return use
