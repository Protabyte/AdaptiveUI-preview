Feature: Accepting or refusing a layout
  A layout chooses which approved sections appear and in which order. Anything else is refused whole.

  Background:
    Given the stock screen catalog:
      | component | bindings                                  |
      | metric    | stock-on-hand, reorder-point, café-stock  |
      | table     | stock-movements                           |
      | chart     | stock-trend                               |
      | note      | supplier-note                             |
      | evidence  | count-records                             |
      | draft     | draft-count                               |
    And a layout is useful only with a metric, a table or a chart

  @UI-R001 @UI-R011 @case:UI-08
  Scenario: Supplied order is kept
    When a version 1 layout lists chart "stock-trend", evidence "count-records" and note "supplier-note"
    Then it is accepted
    And the accepted layout lists exactly those three pairs in that order

  @UI-R005 @UI-R011 @case:UI-31
  Scenario: One required section is enough
    When a layout holds only metric "stock-on-hand"
    Then it is accepted

  @UI-R005 @UI-R001 @case:UI-03
  Scenario: Twelve sections are inside the limit
    Given a catalog with metrics "m01" to "m13"
    When a layout lists metrics "m01" to "m12"
    Then it is accepted with all twelve

  @UI-R005 @case:UI-09
  Scenario: Thirteen sections are refused
    Given a catalog with metrics "m01" to "m13"
    When a layout lists metrics "m01" to "m13"
    Then it is refused as "too-many-sections" with no position

  @UI-R005 @UI-R010 @case:UI-27
  Scenario: Size is judged before any section
    Given a catalog with metrics "m01" to "m13"
    When a layout of 13 sections also names an unknown component first
    Then it is refused as "too-many-sections" with no position

  @UI-R005 @case:UI-10
  Scenario: An empty layout is refused
    When a version 1 layout has no sections
    Then it is refused as "no-sections"

  @UI-R007 @UI-R012 @UI-R013 @case:UI-01
  Scenario: One unknown component refuses the whole layout without echoing it
    When a layout lists metric "stock-on-hand" and then component "script"
    Then it is refused as "unknown-component" at position 1
    And the answer holds nothing but the reason and the position
    And no section is kept

  @UI-R007 @case:UI-19
  Scenario: A name every object has is not a component
    When a layout names component "toString"
    Then it is refused as "unknown-component" at position 0

  @UI-R007 @case:UI-20
  Scenario: A prototype name is not a component
    When a layout names component "__proto__"
    Then it is refused as "unknown-component" at position 0

  @UI-R008 @case:UI-21
  Scenario: A binding belongs to its own component
    When a layout pairs component "metric" with binding "stock-trend"
    Then it is refused as "unknown-binding" at position 0

  @UI-R009 @case:UI-02
  Scenario: A binding cannot appear twice
    When a layout lists metric "stock-on-hand" twice
    Then it is refused as "repeated-binding" at position 1

  @UI-R009 @case:UI-25
  Scenario: A binding cannot repeat under another component
    Given a catalog listing "stock-trend" under both chart and table
    When a layout uses it once as a chart and once as a table
    Then it is refused as "repeated-binding" at position 1

  @UI-R010 @case:UI-24
  Scenario: The first faulty section decides
    When section 0 has an unknown binding and section 1 an unknown component
    Then it is refused as "unknown-binding" at position 0

  @UI-R010 @UI-R011 @case:UI-26
  Scenario: A missing required section is reported only after every section passes
    When a layout lists note "supplier-note" and then component "script"
    Then it is refused as "unknown-component" at position 1

  @UI-R011 @case:UI-05
  Scenario: Notes and evidence alone are not a useful layout
    When a layout lists note "supplier-note" and evidence "count-records"
    Then it is refused as "required-section-missing"

  @UI-R002 @case:UI-04
  Scenario: A newer version is reported before anything else
    When a layout has version 2 and a member "groups" instead of sections
    Then it is refused as "unsupported-version"

  @UI-R002 @case:UI-32
  Scenario: Version 0 is unsupported
    When a layout has version 0
    Then it is refused as "unsupported-version"

  @UI-R002 @UI-R003 @case:UI-15
  Scenario: A version written as text is not version 1
    When a layout has the version text "1"
    Then it is refused as "unsupported-version"

  @UI-R003 @case:UI-16
  Scenario: A version written 1.0 is version 1
    When the layout text writes the version as 1.0
    Then it is accepted

  @UI-R002 @case:UI-11
  Scenario: Text is not a layout
    When the value offered is the text "version 1"
    Then it is refused as "malformed-layout"

  @UI-R002 @case:UI-33
  Scenario: A list is not a layout
    When the value offered is a list of sections
    Then it is refused as "malformed-layout"

  @UI-R002 @case:UI-12
  Scenario: A layout without a version is refused
    When a layout has sections but no version
    Then it is refused as "malformed-layout"

  @UI-R004 @case:UI-13
  Scenario: An extra member refuses a version 1 layout
    When a version 1 layout also has a heading
    Then it is refused as "malformed-layout"

  @UI-R004 @case:UI-14
  Scenario: Sections must be a list
    When a version 1 layout has sections keyed "0" in an object
    Then it is refused as "malformed-layout"

  @UI-R002 @UI-R004 @UI-R014 @case:UI-28
  Scenario: Member names are written exactly
    When a layout uses members "Version", "Sections", "Component" and "Binding"
    Then it is refused as "malformed-layout"

  @UI-R006 @case:UI-17
  Scenario: A section must be an object
    When the second section is null
    Then it is refused as "malformed-section" at position 1

  @UI-R006 @UI-R090 @case:UI-18
  Scenario: A layout cannot smuggle a figure
    When a section also carries the amount "1200"
    Then it is refused as "malformed-section" at position 0

  @UI-R014 @UI-R007 @case:UI-22
  Scenario: Names are case-sensitive
    When a layout names component "Metric"
    Then it is refused as "unknown-component" at position 0

  @UI-R014 @UI-R008 @case:UI-23
  Scenario: Names are not Unicode-normalized
    When a layout writes binding "café-stock" with a combining accent
    Then it is refused as "unknown-binding" at position 0

  @UI-R015 @case:UI-29
  Scenario: A repeated member in the layout text is refused
    When the layout text holds "sections" twice
    Then it is refused as "malformed-layout"
    And neither list is used

  @UI-R015 @case:UI-30
  Scenario: A repeated member in a section is refused
    When a section in the layout text holds "component" twice
    Then it is refused as "malformed-section" at position 0
