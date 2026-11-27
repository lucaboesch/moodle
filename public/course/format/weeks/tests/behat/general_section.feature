@format @format_weeks
Feature: General section breadcrumb when it is empty
  In order to keep the breadcrumb accurate on the general section page
  As a user
  I need the general section to be the breadcrumb end even when it has no activities

  Background:
    Given the following "courses" exist:
      | fullname | shortname | format | coursedisplay | numsections | startdate     |
      | Course 1 | C1        | weeks  | 0             | 5           | ##yesterday## |
    And the following "activities" exist:
      | activity | name            | course | idnumber | section |
      | forum    | Test forum name | C1     | forum1   | 1       |
    And I am on the "C1" "Course" page logged in as "admin"

  Scenario: The general section is shown as the breadcrumb end on its section page when it is empty
    When I am on the "Course 1 > General" "course > section" page
    Then "General" "text" should exist in the ".breadcrumb" "css_element"

