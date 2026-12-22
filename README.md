# CodeAlpha_Calculator

Scientific calculator built with HTML, CSS and JavaScript for the CodeAlpha Frontend Development Internship (Task 2).

## Features
- Basic operations: addition, subtraction, multiplication, division, percent, sign change
- Scientific functions: sin, cos, tan and inverses, sinh/cosh/tanh, ln, log, square root, cube root, powers (x^2, x^3, x^y, e^x, 10^x), 1/x, |x|, factorial, mod, pi, e, EXP
- Brackets, implicit multiplication (2pi, 3(4+5)) and correct operator precedence
- 2nd key for inverse functions, DEG/RAD switch
- Live result preview while typing, Ans (previous answer)
- Memory keys: MC, MR, M+, M-, MS
- History tab in the side bar (click an item to reuse it), saved in the browser
- Clear, backspace, error messages (divide by zero, math error, syntax error)
- Full keyboard support, click the screen to copy the result
- Three separate interfaces, switched from the top bar: Simple (basic keys), Scientific (full scientific keypad + basic keys) and Expression (type full expressions)
- Expression mode: one expression per line with live results, variables (x = 5), Ans (previous line), ** or ^ for power, quick-insert buttons, copy results, saved to history automatically (on Enter and when you leave the box)
- History panel (delete one calculation with its bin icon, or "Clear all") (opens between the screen and keys on phones, beside the calculator on computers)
- Dark black and golden yellow theme with a background image, responsive layout

## How to run
Open `index.html` in any browser.

## Technologies
HTML5, CSS3, JavaScript (ES6). Expressions are evaluated by a custom parser (no eval).

## Background
`background.jpg` is the page background. To use your own picture, replace this file (keep the same name) or change `url("background.jpg")` at the end of `style.css`.

## History rules
Only correct, finished calculations are saved (no syntax or math errors, no unfinished brackets, no plain numbers). Each calculation is saved once, and a deleted item is not saved again automatically.
