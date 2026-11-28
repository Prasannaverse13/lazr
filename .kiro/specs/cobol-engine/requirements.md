# Requirements: COBOL engine

## Introduction
Lazr must read a useful subset of COBOL, run it exactly, and emit readable TypeScript that keeps every rule.

## Requirement 1: Parse the program
**User story:** As an engineer, I want Lazr to understand my COBOL file, so that agents can port it.

#### Acceptance criteria
1. WHEN a program has `WORKING-STORAGE` items with `PIC 9`, `S9`, `V9` or `X` clauses THEN the parser SHALL record name, size, decimals, sign and `VALUE`.
2. WHEN the procedure division contains ACCEPT, MOVE, ADD, SUBTRACT, MULTIPLY, DIVIDE, COMPUTE, IF ELSE END-IF, DISPLAY, PERFORM (plain, TIMES, UNTIL) or STOP RUN THEN the parser SHALL build an AST node with its source line.
3. IF a field or paragraph name is unknown THEN the parser SHALL fail with a message that names the line.
4. WHEN a line starts with `*` THEN the parser SHALL treat it as a comment.

## Requirement 2: Run it like a mainframe
**User story:** As a reviewer, I want a reference run of the old program, so that I can trust the comparison.

#### Acceptance criteria
1. WHEN a value is stored THEN the system SHALL truncate decimals and high digits per PIC and drop the sign on unsigned fields.
2. WHEN paragraphs end without STOP RUN THEN execution SHALL fall through to the next paragraph.
3. IF a loop runs more than 10 000 times THEN the run SHALL stop with `LOOP_LIMIT`.
4. IF a division by zero happens THEN the run SHALL stop with `SIZE_ERROR`.

## Requirement 3: Emit TypeScript
**User story:** As a maintainer, I want typed TypeScript I can read, so that I can own the code after the port.

#### Acceptance criteria
1. The generator SHALL emit one function per paragraph and a typed input interface from ACCEPT fields.
2. Every emitted statement SHALL end with a `// L<n>` link to its COBOL line.
3. Names SHALL be camelCase and never collide with JavaScript reserved words.
4. Generated code SHALL import the same `runtime.ts` the interpreter uses.
