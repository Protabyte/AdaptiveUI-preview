Feature: A figure, or the reason there is none

  Background:
    Given a figure calculated by "Ratio of visits to members" version "2" on 2026-12-08 with the limit "One site reported late."

  @UI-R060 @UI-R061 @case:UI-65
  Scenario: A difference cannot fill a share
    Given a binding declared in "percent"
    When the host supplies 2 "percentage-point"
    Then "Unavailable" is shown and no figure
    And the host is told "unit-mismatch"

  @UI-R061 @case:UI-66
  Scenario: Supplied digits are kept
    Given a binding declared in "percent"
    When the host supplies "6.50" "percent"
    Then "6.50" is shown with the unit percent

  @UI-R060 @case:UI-67
  Scenario: A ratio is not turned into a percent
    Given a binding declared in "percent"
    When the host supplies "0.06" "ratio"
    Then no figure is shown
