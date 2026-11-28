# Requirements: Agent crew you can watch

## Introduction
The magic of Lazr is seeing many agents work together on the same files, like teammates in a pairing session.

## Requirement 1: Visible cursors
**User story:** As a viewer, I want each agent to have a named, colored cursor, so that I can tell who is doing what.

#### Acceptance criteria
1. WHEN an agent works on a line THEN its cursor SHALL move to the exact character it is reading or writing.
2. WHEN an agent is idle THEN its cursor SHALL fade but stay visible.
3. WHEN a cursor nears the right edge THEN its name tag SHALL flip to the left.

## Requirement 2: Real parallel work
**User story:** As a viewer, I want agents to work at the same time, so that it feels like a crew and not a script.

#### Acceptance criteria
1. Digger SHALL read the legacy file line by line.
2. A Scribe SHALL start a paragraph only after Digger has read it, and up to four Scribes SHALL write in parallel.
3. Keeper SHALL review a line only after it is written.
4. Seer SHALL explain a paragraph only after Digger has read all of it.
5. Warden SHALL draft the test early and run it only after every line exists.

## Requirement 3: Control
**User story:** As a presenter, I want to pause, scrub and speed up, so that I can demo it live.

#### Acceptance criteria
1. A bottom bar SHALL show agent faces, agent count, lines written, a scrubber, play, Tour, speed and sound.
2. Space, R, 1, 2 and 4 SHALL work as shortcuts.
3. A guided Tour SHALL highlight each region in order.
