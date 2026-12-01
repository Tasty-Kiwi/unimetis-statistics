# Unimetis Statistics

A Preact and Vite app for exploring university course grades. It reads Unimetis AllGrades exports locally and saves imported records, your grade selections, manually entered grades, and ECTS credits in browser storage.

[Open Unimetis Statistics on GitHub Pages](https://tasty-kiwi.github.io/unimetis-statistics/)

## Run locally

```sh
bun install
bun run dev
```

Open the address printed by Vite. Choose **Import files** and select one or more AllGrades exports, or drop them anywhere on any screen. **Try sample data** opens a temporary workspace with synthetic grades. Use the trash icon next to a course to remove it from the workspace and browser storage.

`bun run build` type-checks the app and writes the static build to `dist/`. Use `bun run preview` to serve that build locally.

## Compare my grades

**My grade overview** shows your average numeric final grade, assessment-weighted average, and average difference from peers. Each weight applies to its assessment item. A course’s weighted assessment grade divides the sum of its weighted numeric scores by their recorded weights. The overview gives each course with a weighted result equal weight. Add ECTS credits in the course table to calculate a separate credit-weighted average of your numeric final grades.

Open a course to see **My comparison**. The app looks for a unique `Me` or `- Me` marker in each export. You can also select your row and click **Mark as me**. If you have your grades and are unsure which row is yours, use **Enter grades**.

The comparison shows your final grade or result and how it compares with classmates' final grades and assessment scores. With an export row selected, peer statistics exclude your row. Numeric grades support averages, differences, percentiles, and tied class ranks. Percentile counts lower grades and half of tied grades. Pass/fail results use peer pass rates. With manually entered grades, the full export is the comparison group.

## How grades are counted

- The importer reads the Excel XML format used by Unimetis `.xls` exports and accepts the same format with an `.xml` extension.
- Class statistics count one record per student enrollment, so larger courses contribute more records to the class figures. Averages, medians, and distributions use numeric grades.
- A recorded final grade is a number from 0 to 10, including zero, or a recognized pass/fail result such as `Įskaita (Passed)`. Blanks, unrecognized text, and out-of-range values count as ungraded and stay visible in the student table.
- Numeric grades of 5 or higher pass. Pass rates include recorded pass/fail results and use the number of students with a recorded final grade or result as the denominator.
- Each assessment item has its own statistics and inherits the percentage printed over its column. The app uses the exported Final Grade as supplied.
- The workspace matches courses by the name in the filename and ignores download suffixes such as `(1)`. A changed export replaces that course if its file modification time is at least as recent. Identical grade data and older exports are skipped. The updated export’s unique Me marker identifies your row. If a previously selected row can’t be identified, choose it again.
