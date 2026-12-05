"""Unit tests for the business rules in rules.py."""

from datetime import date, timedelta

import pytest

from backend.app import rules

TODAY = date(2026, 12, 3)


def change(to_stage, **kwargs):
    args = {
        "to_stage": to_stage,
        "furthest_stage": "new",
        "probability": 10,
        "probability_set_by_hand": False,
        "close_date": None,
        "close_date_set_by_hand": False,
        "today": TODAY,
    }
    args.update(kwargs)
    return rules.apply_stage_change(**args)


# R6, R7: probability on a stage change


@pytest.mark.parametrize(
    ("stage", "probability"),
    [
        ("new", 10),
        ("qualified", 20),
        ("proposal", 40),
        ("negotiation", 60),
        ("won", 100),
        ("lost", 0),
    ],
)
def test_r6_usual_probability_on_stage_change(stage, probability):
    assert change(stage, probability=33).probability == probability


def test_r7_concern9_hand_set_probability_in_same_save_wins():
    assert change("proposal", probability=55, probability_set_by_hand=True).probability == 55


# R7: close date on Won or Lost


@pytest.mark.parametrize("stage", ["won", "lost"])
def test_r7_close_date_set_to_today_on_won_or_lost(stage):
    outcome = change(stage, close_date=date(2027, 3, 1))
    assert outcome.close_date == TODAY


def test_r7_close_date_set_to_today_when_there_was_none():
    assert change("won").close_date == TODAY


def test_r7_close_date_set_by_hand_in_same_save_is_kept():
    outcome = change("won", close_date=date(2026, 11, 28), close_date_set_by_hand=True)
    assert outcome.close_date == date(2026, 11, 28)


def test_r7_close_date_left_alone_on_move_back_to_open_stage():
    outcome = change("negotiation", furthest_stage="won", close_date=date(2026, 11, 2))
    assert outcome.close_date == date(2026, 11, 2)
    assert outcome.probability == 60


# R5a: furthest stage never goes backwards


def test_r5a_furthest_stage_moves_forward():
    assert rules.advance_furthest_stage("new", "proposal") == "proposal"
    assert rules.advance_furthest_stage("proposal", "won") == "won"


def test_r5a_furthest_stage_never_goes_backwards():
    assert rules.advance_furthest_stage("negotiation", "qualified") == "negotiation"
    assert rules.advance_furthest_stage("won", "new") == "won"


def test_r5a_lost_keeps_furthest_open_stage():
    assert rules.advance_furthest_stage("proposal", "lost") == "proposal"
    assert rules.advance_furthest_stage(None, "lost") == "new"
    assert change("lost", furthest_stage="negotiation").furthest_stage == "negotiation"


def test_r5_stage_change_wording():
    assert rules.stage_change_description(None, "new") == "Created at New"
    assert (
        rules.stage_change_description("proposal", "negotiation")
        == "Moved from Proposal to Negotiation"
    )


# R8: late deals


def test_r8_late_only_for_open_deals_with_past_close_date():
    yesterday = TODAY - timedelta(days=1)
    assert rules.is_late("proposal", yesterday, TODAY)
    assert not rules.is_late("proposal", TODAY, TODAY)
    assert not rules.is_late("proposal", TODAY + timedelta(days=1), TODAY)
    assert not rules.is_late("won", yesterday, TODAY)
    assert not rules.is_late("lost", yesterday, TODAY)


def test_r8_never_late_without_close_date():
    assert not rules.is_late("new", None, TODAY)


# R10: follow-up groups at the edges


@pytest.mark.parametrize(
    ("offset", "done", "group"),
    [
        (-30, False, "overdue"),
        (-1, False, "overdue"),
        (0, False, "coming_up"),
        (7, False, "coming_up"),
        (8, False, None),
        (-1, True, None),
        (0, True, None),
    ],
)
def test_r10_follow_up_groups(offset, done, group):
    assert rules.follow_up_group(TODAY + timedelta(days=offset), done, TODAY) == group


def test_r10_no_follow_up_date_is_no_group():
    assert rules.follow_up_group(None, False, TODAY) is None


# R18: position renumbering


def test_r18_move_to_top_middle_and_bottom_between_columns():
    column = [11, 12, 13]
    assert rules.place_in_column(column, 99, 0) == [99, 11, 12, 13]
    assert rules.place_in_column(column, 99, 2) == [11, 12, 99, 13]
    assert rules.place_in_column(column, 99, 3) == [11, 12, 13, 99]
    assert rules.place_in_column(column, 99, 50) == [11, 12, 13, 99]
    assert rules.place_in_column([], 99, 0) == [99]
    assert rules.remove_from_column([1, 99, 2], 99) == [1, 2]


def test_r18_move_within_a_column():
    column = [1, 2, 3, 4]
    assert rules.place_in_column(column, 1, 3) == [2, 3, 4, 1]  # top to bottom
    assert rules.place_in_column(column, 4, 0) == [4, 1, 2, 3]  # bottom to top
    assert rules.place_in_column(column, 2, 2) == [1, 3, 2, 4]  # down one
    assert rules.place_in_column(column, 3, 1) == [1, 3, 2, 4]  # up one
    assert rules.place_in_column(column, 2, 1) == [1, 2, 3, 4]  # stays put


# R9: expected revenue, matching frontend/src/lib/pipeline.test.ts


def test_r9_pipeline_by_stage():
    deals = [
        ("new", 1_800_000, 10),
        ("new", 950_000, 10),
        ("qualified", 3_600_000, 20),
        ("proposal", 7_400_000, 40),
        ("negotiation", 9_600_000, 60),
        ("negotiation", 4_100_000, 75),
        ("won", 5_000_000, 100),
        ("lost", 2_500_000, 0),
    ]
    totals = {t.stage: t for t in rules.pipeline_by_stage(deals)}
    assert list(totals) == ["new", "qualified", "proposal", "negotiation"]
    assert (totals["new"].count, totals["new"].value_cents, totals["new"].expected_cents) == (
        2,
        2_750_000,
        275_000,
    )
    assert totals["negotiation"].expected_cents == 5_760_000 + 3_075_000
    total_value = sum(t.value_cents for t in totals.values())
    total_expected = sum(t.expected_cents for t in totals.values())
    assert total_value == 27_450_000  # $274,500
    assert total_expected == 12_790_000  # $127,900


# Concern 3: the funnel


def test_concern3_funnel_counts_each_deal_up_to_its_furthest_stage():
    deals = [
        ("new", 1_000_000),  # open at New
        ("qualified", 2_000_000),  # open at Qualified
        ("negotiation", 3_000_000),  # open at Negotiation
        ("won", 4_000_000),  # won
        ("proposal", 5_000_000),  # lost after reaching Proposal
    ]
    steps = rules.funnel(deals)
    assert [s.stage for s in steps] == ["new", "qualified", "proposal", "negotiation", "won"]
    assert [s.count for s in steps] == [5, 4, 3, 2, 1]
    assert [s.value_cents for s in steps] == [
        15_000_000,
        14_000_000,
        12_000_000,
        7_000_000,
        4_000_000,
    ]


def test_month_starts_ends_with_this_month():
    months = rules.month_starts(date(2026, 2, 15))
    assert len(months) == 12
    assert months[0] == date(2025, 3, 1)
    assert months[-1] == date(2026, 2, 1)
