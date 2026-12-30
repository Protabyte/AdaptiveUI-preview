Feature: A view requests, the server decides

  @UI-R090 @UI-R006 @case:UI-94
  Scenario: A layout cannot carry an action
    When a section carries the action "delete"
    Then the layout is refused as "malformed-section" at position 0
