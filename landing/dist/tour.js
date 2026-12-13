// Branches are local examples. Nothing in this walkthrough invokes a shell.
const lessons = [
  {
    title: "Deploy previews",
    choices: ["Every PR", "Only on request"],
    steps: [
      [
        "scope",
        "Add preview URLs to pull requests",
        "Start with /scope when a request leaves a product decision open.",
        "Mary-Beth",
        "Should every pull request get its own preview, or should developers opt in to save build minutes?",
      ],
      [
        "case",
        ".camp/scope.md",
        "Use /case to turn your decision into small tasks with clear tests.",
        "Lenny",
        [
          "Build each PR, post its URL, then remove the preview when the PR closes.",
          "Listen for the preview label, post a URL, then clean up when the label is removed.",
        ],
      ],
      [
        "pull",
        ["Create a preview on PR open", "Build only PRs labeled preview"],
        "Use /pull for the first task. A passing example should prove the rule you chose.",
        "Morgan",
        [
          "Opened PR #42. The build posted a working URL. Pushing again updated the same preview.",
          "An unlabeled PR ran zero builds. Adding the preview label triggered one build.",
        ],
      ],
      [
        "clean",
        "Check the preview lifecycle",
        "Use /clean to verify the original promise, including the cleanup path.",
        "Charles",
        [
          "The PR closed, but its URL still works. The cleanup job only runs on merge.",
          "Removing the label stops future builds, but the existing preview is still online.",
        ],
      ],
      [
        "pull",
        ["Clean up closed PRs", "Clean up removed previews"],
        "A failed check sends you back to /pull. Fix the specific case before signing off.",
        "Morgan",
        [
          "Added a test for closing without merging. Both close and merge now remove the URL.",
          "Added a label-removal test. The URL now expires as soon as the preview label is removed.",
        ],
      ],
      [
        "clean",
        "Recheck preview creation and cleanup",
        "Run /clean again to check the whole feature against the approved scope.",
        "Charles",
        [
          "Verified automatic previews, branch updates and cleanup on close. Ready for review.",
          "Verified opt-in builds and cleanup. Unlabeled PRs use no preview minutes. Ready for review.",
        ],
      ],
    ],
  },
  {
    title: "Stale search results",
    choices: ["Slow the first reply", "Disable the cache"],
    steps: [
      [
        "track",
        "Search shows results for the last query",
        "Start with /track when you know the symptom but need evidence for the cause.",
        "Hosea",
        "Type “cat”, then “cats”. The list jumps back to “cat”. Which experiment should we try first?",
      ],
      [
        "track",
        ["Reverse the response order", "Repeat with caching disabled"],
        "Change one variable at a time so you can tell which explanation fits.",
        "Hosea",
        [
          "The older reply arrived last and replaced the new one. The regression test now fails on demand.",
          "Still broken with an empty cache. The trace shows “cat” arriving last. Reversing the replies reproduces it.",
        ],
      ],
      [
        "pull",
        "Ignore replies from older queries",
        "The cause is clear. Use /pull to fix it and run the failing test again.",
        "Morgan",
        "The UI now checks the request ID before rendering. Both response orders pass the test.",
      ],
      [
        "qa",
        "Type quickly on a slow connection",
        "Use /qa to check the real interaction in a browser with Playwright.",
        "Tilly",
        "Typed and cleared several queries while requests were in flight. The results always matched the input.",
      ],
    ],
  },
  {
    title: "A stalled CSV import",
    choices: ["Replay the failing file", "Check recent changes"],
    steps: [
      [
        "break",
        "import-timeout",
        "Start with /break when someone left an unfinished investigation in .camp/.",
        "Morgan",
        "The previous session ruled out file size. A 4 KB CSV still hangs. Where should we pick up?",
      ],
      [
        "track",
        ["Replay the 4 KB sample", "Compare the last working parser"],
        "Use /track to test the remaining hypothesis against the current code.",
        "Hosea",
        [
          "Row 18 contains a quoted newline. Removing it makes the import finish. A two-line fixture reproduces the hang.",
          "The last change split rows before parsing quotes. The old parser handles the same multiline field.",
        ],
      ],
      [
        "pull",
        "Parse quoted fields before splitting rows",
        "Use /pull to fix the parser and keep a small regression test.",
        "Lenny",
        "The failing file now imports all 24 rows. The quoted newline stays inside a single field.",
      ],
      [
        "camp",
        "",
        "Use /camp before handing off. Record the evidence and the next unchecked case.",
        "Morgan",
        "Saved the fix and test results. The next session can start by checking a large import on staging.",
      ],
    ],
  },
];
const missionButtons = [...document.querySelectorAll("#missions button")];
const tour = $("#process");
let mission = lessons[0],
  positionInTour = 0,
  branch = null;
function action(label, handler, primary = false) {
  const b = document.createElement("button");
  b.className = primary ? "btn primary" : "btn";
  b.textContent = label;
  b.onclick = handler;
  return b;
}
function goToStep(i) {
  positionInTour = i;
  if (i === 0) branch = null;
  renderLesson();
  const target = $("#lessonActions button");
  target.focus({ preventScroll: true });
  if (target.getBoundingClientRect().bottom > tour.getBoundingClientRect().bottom)
    target.scrollIntoView({ block: "nearest" });
}
function renderLesson() {
  const i = positionInTour;
  const [command, task, why, speaker, result] = mission.steps[i];
  const chosen = (value) => (Array.isArray(value) ? value[branch] : value);
  const final = i === mission.steps.length - 1;
  $("#missionName").textContent = mission.title;
  $("#lessonStep").textContent = "Step " + (i + 1) + " of " + mission.steps.length;
  $("#why").textContent = why;
  $("#lessonPrompt").textContent =
    (toolIndex === 0 ? "/" : "$") + "morgan:" + command + (task ? " " + chosen(task) : "");
  const agent = team.find((entry) => entry[0] === speaker);
  $("#coach").innerHTML = agent ? glyph(agent[4], agent[5]) + speaker : "◆ Morgan";
  $("#coach").style.color = agent ? agent[4] : "var(--a)";
  $("#lessonResult").textContent = chosen(result);
  $("#route").replaceChildren(
    ...mission.steps.map(([name], j) => {
      const row = document.createElement("li");
      const button = document.createElement("button");
      button.disabled = j >= i;
      if (i === j) button.setAttribute("aria-current", "step");
      button.innerHTML =
        "<span>" +
        (j < i ? "✓" : j + 1) +
        "</span><div><code>/" +
        name +
        "</code><small>" +
        commandTitles[name] +
        "</small></div>";
      button.onclick = () => goToStep(j);
      row.append(button);
      return row;
    })
  );
  const actions = $("#lessonActions");
  if (i === 0) {
    actions.replaceChildren(
      ...mission.choices.map((choice, j) =>
        action(
          choice,
          () => {
            branch = j;
            goToStep(1);
          },
          j === 0
        )
      )
    );
  } else if (final) {
    actions.replaceChildren(
      action("Try again", () => goToStep(0)),
      action(
        "Install Morgan",
        () => {
          tour.close();
          $("#install").click();
          document.querySelectorAll("#setup .tabs button")[toolIndex].click();
        },
        true
      )
    );
  } else {
    const next = mission.steps[i + 1][0];
    actions.replaceChildren(
      action("← Back", () => goToStep(i - 1)),
      action("Run /" + next + " →", () => goToStep(i + 1), true)
    );
  }
  reveal($("#lessonText"));
}
missionButtons.forEach(
  (button, i) =>
    (button.onclick = () => {
      select(button);
      mission = lessons[i];
      positionInTour = 0;
      branch = null;
      renderLesson();
    })
);
$("#workflow").onclick = $("#tryDemo").onclick = () => {
  $("#tourTool").selectedIndex = toolIndex;
  missionButtons[0].click();
  tour.showModal();
  tour.scrollTop = 0;
};
$("#tourTool").onchange = () => {
  selectors[$("#tourTool").selectedIndex].click();
  renderLesson();
};
if (location.hash === "#try") $("#tryDemo").click();
