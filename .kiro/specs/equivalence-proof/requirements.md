# Requirements: Equivalence proof

## Introduction
A port is only safe if the new code behaves the same. Warden proves it with property based testing.

## Requirement 1: Random comparison
**User story:** As a risk owner, I want both programs run on many random inputs, so that I trust the port.

#### Acceptance criteria
1. WHEN Warden runs THEN the system SHALL generate inputs from each ACCEPT field's PIC: mostly in range, plus edges and out of range values.
2. The system SHALL compare printed lines and runtime error codes.
3. WHEN all runs match THEN the UI SHALL show runs, time and seed.
4. IF any run differs THEN the UI SHALL show the shrunk smallest failing input with both outputs side by side.

## Requirement 2: Tests that catch bugs
**User story:** As a maintainer, I want proof that the proof works.

#### Acceptance criteria
1. A mutation test SHALL change the generated code and the property SHALL fail.
2. Runaway loops SHALL be reported the same way by both sides.

## Requirement 3: Take it home
1. The user SHALL be able to download the generated `.ts` and a ready `fast-check` test.
2. The user SHALL be able to type their own input and run both programs.
