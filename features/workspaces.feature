Feature: Two example workspaces

  @UI-R001 @UI-R011 @case:UI-110
  Scenario: A to-do workspace
    Given a to-do catalog of open tasks, next priority, completion rate, task events and task sources
    And a useful layout includes the open tasks
    When a layout lists all five
    Then it is accepted in that order

  @UI-R001 @UI-R011 @case:UI-111
  Scenario: A membership workspace
    Given a membership catalog of renewal rate, renewal trend, renewals due, import records and a follow-up question
    And a useful layout includes a metric, chart or table
    When a layout lists all five
    Then it is accepted in that order
