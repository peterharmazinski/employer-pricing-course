# Employer pricing course

A phone-friendly course on how employer health plan rates are built, from claims data to a finished quote: 13 units, 82 short lessons, practice with spaced review, drills, a look-up and a capstone.

Every group, claim and factor in it is invented. Methods are common industry practice, not any one carrier's. It is teaching material, not actuarial or legal advice.

## Run it

Plain HTML, CSS and JavaScript with no build step. Open `docs/index.html` in a browser, or serve the `docs` folder.

## GitHub Pages

The site is the `docs` folder. In the repository's Settings, open Pages, choose "Deploy from a branch", then `main` and `/docs`.

## Saved progress

Progress is kept in the browser's local storage, on that device only. Nothing is sent anywhere. "Back up, move or erase your progress" at the foot of the Learn page copies it as one line of text that can be pasted into another browser.

## Runnable SQL

Twelve lessons have a query you can run, edit and break. `docs/lab.js` holds the made-up rows, `docs/lab-out.js` the example outputs, and [sql.js](https://github.com/sql-js/sql.js) 1.17.0 (SQLite, MIT license) runs them in the browser. It loads the first time someone presses Run.

## Tests

```
npm install --no-save jsdom
node tests/full.js
node tests/full.js drills
node tests/save.js
node tests/device.js       # goes on from another device; shown answers are accepted
node tests/lint.js
node tests/lab.js          # checks the example outputs; add "write" to store new ones
```

For layout in a real browser, copy `tests/phone.html` beside `index.html`, serve the folder and open `phone.html?w=360`.

`tests/to-docs.py SOURCE docs` copies changed files in and stamps their links.

`AUDIT-2026-12-24.md` and `AUDIT-2026-12-28.md` record what was checked for accuracy, what was wrong and what could not be verified.
