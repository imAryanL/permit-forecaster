# Tests for ml/forecast.py: the clues it builds and the rules on the three forecasts.

import pandas as pd

from ml.forecast import build_clues, forecast


# ---- the three forecasts ----

def test_good_forecasts_are_only_rounded(set_models):
    set_models(10.4, 20.6, 30.2)
    assert forecast("miami", "ROOFING", "Residential", 15000, "reroof") == {"50": 10, "80": 21, "90": 30}


def test_forecasts_are_never_negative(set_models):
    # this really happened: an Orlando 90th came out at -36 days
    set_models(-5, -20, -36)
    assert forecast("orlando", "Demolition Permit", None, 15000, None) == {"50": 0, "80": 0, "90": 0}


def test_slower_forecasts_never_go_down(set_models):
    set_models(60, 40, 50)
    assert forecast("miami", "ROOFING", "Residential", 15000, "reroof") == {"50": 60, "80": 60, "90": 60}


# ---- the clues ----

def test_common_description_is_kept_after_trim_and_uppercase():
    clues = build_clues("miami", "ROOFING", "Residential", 15000, "  flat roof ")
    assert clues["common_description"][0] == "FLAT ROOF"
    assert clues["description_words"][0] == 2


def test_unknown_description_becomes_other():
    clues = build_clues("miami", "ROOFING", "Residential", 15000, "fix my leaky roof please")
    assert clues["common_description"][0] == "OTHER"
    assert clues["description_words"][0] == 5


def test_missing_description_has_no_word_count():
    # the model trained on a missing count, not 0
    for description in [None, "", "   "]:
        clues = build_clues("miami", "ROOFING", "Residential", 15000, description)
        assert pd.isna(clues["description_words"][0])
        assert clues["common_description"][0] == "OTHER"


def test_description_in_a_city_with_no_list():
    # this used to crash the API in Orlando
    clues = build_clues("orlando", "Demolition Permit", None, 15000, "tear down shed")
    assert clues["common_description"][0] == "OTHER"


def test_unknown_type_and_category_become_other():
    clues = build_clues("miami", "SPACESHIP", "Moon base", 15000, None)
    assert clues["permit_type"][0] == "OTHER"
    assert clues["work_category"][0] == "OTHER"


def test_missing_category_and_cost_stay_missing():
    clues = build_clues("miami", "ROOFING", None, None, None)
    assert pd.isna(clues["work_category"][0])
    assert pd.isna(clues["cost"][0])
