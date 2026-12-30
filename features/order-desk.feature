Feature: The order desk demo
  These scenarios describe the example application. They are not conformance cases for the library.

  Scenario: One proposal gives the same screen in every host
    Given a recorded proposal
    When the console, the web page and React show it
    Then the sections appear in the proposed order
    And each figure shows the same words

  Scenario: A proposal with one invented section is refused whole
    Given a proposal with the late orders metric and a "script" section
    When the desk opens it
    Then the usual screen appears
    And the application learns "unknown-component" at index 1

  Scenario: A day without a file is not a zero
    Given Wednesday's shipping file has not arrived
    When the desk shows orders shipped by day
    Then Wednesday reads "Missing"
    And Wednesday has no bar

  Scenario: A figure in another unit is not shown
    Given the fill rate arrives as a ratio
    When the desk shows the week
    Then the fill rate reads "Unavailable"
    And "0.935" appears nowhere
    And the other figures stay
    And the application learns "unit-mismatch"

  Scenario: The application receives what both checks answered
    Given a proposal for the week
    When the desk opens it
    Then the application receives the accepted layout
    And one answer of the figure check for each figure, unchanged and in the order of the screen
    And the answer for the withheld margin holds its reason and no value

  Scenario: A figure that may be out of date says so
    Given stock was recounted after the back orders were counted
    When the desk shows the week
    Then back orders reads "0 orders"
    And "Out of date" and the reason stand beside it

  Scenario: A section that fails leaves the others standing
    Given the shift note can't be read
    When the desk shows the handover
    Then a notice replaces the note
    And the other sections stay
    And the error's text appears nowhere

  Scenario: A visible button is not permission
    Given the reader may not request refunds
    And the refund panel is on the screen
    When the reader presses "Request refund"
    Then the server refuses
    And nothing changes
