export interface SampleProgram {
  file: string
  title: string
  era: string
  source: string
}

export const SAMPLES: SampleProgram[] = [
  {
    file: 'PAYROLL.cbl',
    title: 'Weekly payroll',
    era: 'Mainframe batch, 1987',
    source: `      * WEEKLY PAYROLL. OVERTIME AT TIME AND A HALF.
       IDENTIFICATION DIVISION.
       PROGRAM-ID. PAYROLL.
       DATA DIVISION.
       WORKING-STORAGE SECTION.
       01 HOURS-WORKED   PIC 9(3).
       01 HOURLY-RATE    PIC 9(3)V99.
       01 GROSS-PAY      PIC 9(6)V99 VALUE 0.
       01 BONUS          PIC 9(4)V99 VALUE 0.
       01 TAX            PIC 9(5)V99 VALUE 0.
       01 NET-PAY        PIC 9(6)V99 VALUE 0.
       PROCEDURE DIVISION.
       MAIN-PARA.
           ACCEPT HOURS-WORKED.
           ACCEPT HOURLY-RATE.
           IF HOURS-WORKED > 40
               COMPUTE GROSS-PAY = 40 * HOURLY-RATE
                   + (HOURS-WORKED - 40) * HOURLY-RATE * 1.5
           ELSE
               COMPUTE GROSS-PAY = HOURS-WORKED * HOURLY-RATE
           END-IF.
           IF GROSS-PAY > 2000
               MOVE 75 TO BONUS
           END-IF.
           ADD BONUS TO GROSS-PAY.
           PERFORM TAX-PARA.
           DISPLAY "GROSS " GROSS-PAY.
           DISPLAY "TAX   " TAX.
           DISPLAY "NET   " NET-PAY.
           STOP RUN.
       TAX-PARA.
           IF GROSS-PAY > 1500
               COMPUTE TAX = GROSS-PAY * 0.22
           ELSE
               COMPUTE TAX = GROSS-PAY * 0.12
           END-IF.
           COMPUTE NET-PAY = GROSS-PAY - TAX.
`,
  },
  {
    file: 'INTEREST.cbl',
    title: 'Loan interest',
    era: 'Savings bank core, 1979',
    source: `      * MONTHLY COMPOUND INTEREST ON A LOAN BALANCE.
       IDENTIFICATION DIVISION.
       PROGRAM-ID. INTEREST.
       DATA DIVISION.
       WORKING-STORAGE SECTION.
       01 PRINCIPAL      PIC 9(7)V99.
       01 ANNUAL-RATE    PIC 9(2)V99.
       01 MONTHS         PIC 9(3).
       01 MONTH-NO       PIC 9(3) VALUE 0.
       01 MONTHLY-INT    PIC 9(7)V99 VALUE 0.
       01 BALANCE        PIC 9(9)V99 VALUE 0.
       PROCEDURE DIVISION.
       START-PARA.
           ACCEPT PRINCIPAL.
           ACCEPT ANNUAL-RATE.
           ACCEPT MONTHS.
           IF MONTHS > 360
               MOVE 360 TO MONTHS
           END-IF.
           MOVE PRINCIPAL TO BALANCE.
           PERFORM ACCRUE-PARA UNTIL MONTH-NO >= MONTHS.
           DISPLAY "MONTHS  " MONTH-NO.
           DISPLAY "BALANCE " BALANCE.
           STOP RUN.
       ACCRUE-PARA.
           COMPUTE MONTHLY-INT = BALANCE * ANNUAL-RATE / 1200.
           ADD MONTHLY-INT TO BALANCE.
           ADD 1 TO MONTH-NO.
`,
  },
  {
    file: 'INVOICE.cbl',
    title: 'Invoice with discounts',
    era: 'Wholesale ledger, 1992',
    source: `      * INVOICE TOTAL WITH VOLUME DISCOUNT AND SHIPPING.
       IDENTIFICATION DIVISION.
       PROGRAM-ID. INVOICE.
       DATA DIVISION.
       WORKING-STORAGE SECTION.
       01 QTY            PIC 9(5).
       01 UNIT-PRICE     PIC 9(4)V99.
       01 REGION         PIC X(2).
       01 SUBTOTAL       PIC 9(9)V99 VALUE 0.
       01 DISCOUNT       PIC 9(7)V99 VALUE 0.
       01 SHIPPING       PIC 9(4)V99 VALUE 0.
       01 TOTAL          PIC 9(9)V99 VALUE 0.
       PROCEDURE DIVISION.
       MAIN-PARA.
           ACCEPT QTY.
           ACCEPT UNIT-PRICE.
           ACCEPT REGION.
           COMPUTE SUBTOTAL = QTY * UNIT-PRICE.
           IF QTY >= 1000
               COMPUTE DISCOUNT = SUBTOTAL * 0.10
           ELSE
               IF QTY >= 100 AND SUBTOTAL > 500
                   COMPUTE DISCOUNT = SUBTOTAL * 0.05
               END-IF
           END-IF.
           IF REGION = "EU" OR REGION = "AP"
               MOVE 45 TO SHIPPING
           ELSE
               MOVE 15 TO SHIPPING
           END-IF.
           COMPUTE TOTAL = SUBTOTAL - DISCOUNT + SHIPPING.
           DISPLAY "SUBTOTAL " SUBTOTAL.
           DISPLAY "DISCOUNT " DISCOUNT.
           DISPLAY "TOTAL    " TOTAL.
           STOP RUN.
`,
  },
  {
    file: 'GRADER.cbl',
    title: 'Grade classifier',
    era: 'University registrar, 1988',
    source: `      * CLASSIFY A NUMERIC SCORE INTO A LETTER GRADE.
      * USES EVALUATE TRUE FOR RANGE MATCHING AND GO TO FOR EARLY EXIT.
       IDENTIFICATION DIVISION.
       PROGRAM-ID. GRADER.
       DATA DIVISION.
       WORKING-STORAGE SECTION.
       01 SCORE          PIC 9(3).
       01 GRADE          PIC X(2) VALUE SPACES.
       01 POINTS         PIC 9V99 VALUE 0.
       PROCEDURE DIVISION.
       MAIN-PARA.
           ACCEPT SCORE.
           IF SCORE > 100
               MOVE 100 TO SCORE
           END-IF.
           EVALUATE TRUE
               WHEN SCORE >= 90
                   MOVE "A" TO GRADE
                   COMPUTE POINTS = 4.00
               WHEN SCORE >= 80
                   MOVE "B" TO GRADE
                   COMPUTE POINTS = 3.00
               WHEN SCORE >= 70
                   MOVE "C" TO GRADE
                   COMPUTE POINTS = 2.00
               WHEN SCORE >= 60
                   MOVE "D" TO GRADE
                   COMPUTE POINTS = 1.00
               WHEN OTHER
                   MOVE "F" TO GRADE
                   COMPUTE POINTS = 0.00
           END-EVALUATE.
           GO TO PRINT-PARA.
       PRINT-PARA.
           DISPLAY "GRADE  " GRADE.
           DISPLAY "POINTS " POINTS.
           STOP RUN.
`,
  },
]
