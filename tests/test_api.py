# Tests for api/main.py: what each address answers, for good and bad inputs.

from fastapi.testclient import TestClient

from api.main import app

client = TestClient(app)


def get_notes(**answers):
    return client.get("/forecast", params=answers).json()["notes"]


def test_forecast_answers_with_three_waits_and_no_notes():
    answers = {"city": "miami", "permit_type": "ROOFING", "work_category": "Residential",
               "cost": 15000, "description": "REROOF"}
    response = client.get("/forecast", params=answers)
    assert response.status_code == 200
    assert response.json() == {"50": 10, "80": 20, "90": 30, "notes": []}


def test_city_capitals_do_not_matter():
    response = client.get("/forecast", params={"city": "MIAMI", "permit_type": "ROOFING"})
    assert response.status_code == 200


def test_unknown_city_is_400_everywhere():
    answers = {"city": "narnia", "permit_type": "ROOFING"}
    assert client.get("/forecast", params=answers).status_code == 400
    assert client.get("/permit-types", params=answers).status_code == 400
    assert client.get("/work-categories", params=answers).status_code == 400


def test_bad_cost_is_rejected():
    for cost in [0, -5, "free"]:
        response = client.get("/forecast", params={"city": "miami", "permit_type": "ROOFING", "cost": cost})
        assert response.status_code == 422


def test_blank_category_is_not_a_choice():
    answers = {"city": "orlando", "permit_type": "Demolition Permit"}
    assert client.get("/work-categories", params=answers).json() == []


def test_unknown_permit_type_has_no_categories():
    answers = {"city": "miami", "permit_type": "SPACESHIP"}
    assert client.get("/work-categories", params=answers).status_code == 400


def test_only_miami_has_descriptions():
    miami = client.get("/descriptions", params={"city": "miami", "permit_type": "ROOFING"})
    orlando = client.get("/descriptions", params={"city": "orlando", "permit_type": "Demolition Permit"})
    assert miami.json() == ["REROOF", "FLAT ROOF"]
    assert orlando.json() == []


def test_notes_say_why_a_forecast_is_rough():
    skipped = get_notes(city="miami", permit_type="ROOFING", work_category="Residential")
    assert skipped == ["You skipped the cost.", "You didn't pick a description."]

    rare = get_notes(city="orlando", permit_type="Demolition Permit", cost=1000)
    assert rare == ["There are only 40 past permits like this one."]

    expensive = get_notes(city="miami", permit_type="ROOFING", work_category="Residential",
                          cost=100000, description="REROOF")
    assert expensive == ["Your job costs more than 99 out of 100 permits like this one."]
