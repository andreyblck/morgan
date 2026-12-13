const $ = (s) => document.querySelector(s);
function select(b) {
  for (const x of b.parentNode.children) x.setAttribute("aria-pressed", x === b);
}
const dialog = $("#setup");
$("#install").onclick = () => dialog.showModal();
document.querySelectorAll("dialog").forEach((el) => {
  el.querySelector(".close").onclick = () => el.close();
  el.onclick = (e) => {
    if (e.target === el) el.close();
  };
});
document.querySelectorAll("#setup .tabs button").forEach((b, i) => {
  b.onclick = () => {
    select(b);
    $("pre").textContent =
      i === 0
        ? "claude plugin marketplace add andreyblck/morgan\nclaude plugin install morgan@morgan"
        : 'git clone https://github.com/andreyblck/morgan.git\ncd morgan\ncodex plugin marketplace add "$PWD"\ncodex plugin add morgan@morgan';
    $("#next").textContent =
      i === 0
        ? "Restart Claude Code and run /morgan:morgan."
        : "Start a new Codex session and run $morgan:morgan.";
    $("#clip").textContent = "Copy commands";
  };
  if (!i) b.click();
});
$("#clip").onclick = async () => {
  try {
    await navigator.clipboard.writeText($("pre").textContent);
    $("#clip").textContent = "Copied";
  } catch {
    window.getSelection().selectAllChildren($("pre"));
    $("#clip").textContent = "Copy selected text";
  }
};

// The examples are illustrative, like the billing walkthrough on the home page.
const commands = [
  [
    "scope",
    "Agree on what to build and how to tell when it works.",
    "Add deploy previews to pull requests",
    "Every open PR gets a preview URL. Closing the PR removes the environment.",
  ],
  [
    "case",
    "Split an approved scope into tasks with a test for each one.",
    ".camp/scope.md",
    "Three tasks for preview environments: build the branch, post a URL and clean up after merge.",
  ],
  [
    "pull",
    "Implement the next task and run its tests.",
    "Keep the latest search results",
    "Reversed the response order in a test. Only the newest query now updates the list.",
  ],
  [
    "clean",
    "Review the changes against the original acceptance criteria.",
    "Verify the API migration",
    "The web client uses v2, but the nightly importer still calls the retired endpoint.",
  ],
  [
    "camp",
    "Record what changed and where the next session should start.",
    "",
    "Next session: run the mobile layout checks. The desktop sidebar already passed.",
  ],
  [
    "scout",
    "Research a specific question and compare the trade-offs.",
    "Compare polling and streaming for build logs",
    "Build logs only flow one way. Try server-sent events and measure reconnects on long builds.",
  ],
  [
    "track",
    "Reproduce a failure and test competing explanations.",
    "Why does search show stale results?",
    "The response for “cat” arrived after “cats” and overwrote it. Reversing the response order reproduces the bug.",
  ],
  [
    "aftermath",
    "Review an incident and save a lesson for future sessions.",
    "Review yesterday’s outage",
    "The deploy passed its health check before the index was ready. Add a readiness check for search.",
  ],
  [
    "pivot",
    "Change an agreed plan and record why it changed.",
    "Ship read-only mode before live editing",
    "The release now covers viewing shared documents. Editing moves to the next milestone.",
  ],
  [
    "qa",
    "Check a user flow in the browser with Playwright.",
    "Try the settings page on mobile",
    "At 360px the keyboard covers Save. The form needs room to scroll while the keyboard is open.",
  ],
  [
    "break",
    "Resume an interrupted investigation from the working log.",
    "import-timeout",
    "The last session ruled out file size. Next, replay a CSV with a quoted newline.",
  ],
  [
    "board",
    "Compare tracker status with what actually shipped.",
    "Audit the mobile release",
    "The fix is merged but absent from the latest mobile build. Leave the issue open.",
  ],
  [
    "haul",
    "Work through a queue of tasks that need no product decisions.",
    "Handle ready docs issues",
    "Updated two outdated setup guides. The change to supported versions needs a maintainer’s decision.",
  ],
  [
    "sketch",
    "Turn a recording into tasks with timestamps and supporting frames.",
    "onboarding-review.mp4",
    "03:12 · Show the workspace name before joining. The recording shows two invitations with identical labels.",
  ],
];
const commandTitles = {
  scope: "Define the goal",
  case: "Plan the work",
  pull: "Implement",
  clean: "Verify",
  camp: "Hand off",
  scout: "Research",
  track: "Debugging",
  aftermath: "Incident review",
  pivot: "Change direction",
  qa: "Browser testing",
  break: "Resume work",
  board: "Audit the tracker",
  haul: "Batch work",
  sketch: "From video",
};
const groups = ["Core workflow", "More workflows"];
const selectors = [...document.querySelectorAll("#catalog .tabs button")];
const commandButtons = [];
let currentCommand,
  toolIndex = 0;
const motionOK = matchMedia("(prefers-reduced-motion: no-preference)");
function reveal(panel) {
  if (!motionOK.matches || !panel.closest("dialog[open]")) return;
  for (const part of panel.children) {
    part.animate(
      [
        { opacity: 0.25, transform: "translateY(5px)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 240, easing: "ease-out" }
    );
  }
}
function showExample() {
  const [name, , task] = currentCommand;
  $("#exampleText").textContent =
    (toolIndex === 0 ? "/" : "$") + "morgan:" + name + (task ? " " + task : "");
  $("#copyExample").textContent = "Copy";
}
function chooseCommand(i) {
  currentCommand = commands[i];
  const [name, description, , result] = currentCommand;
  commandButtons.forEach((b, j) => b.setAttribute("aria-pressed", i === j));
  $("#commandGroup").textContent = commandTitles[name];
  $("#commandName").textContent = "/" + name;
  $("#purpose").textContent = description;
  $("#result").textContent = result;
  showExample();
  reveal($("#commandPreview"));
}
commands.forEach(([name], i) => {
  if (i === 0 || i === 5) {
    const heading = document.createElement("div");
    heading.className = "micro";
    heading.textContent = groups[Number(i >= 5)];
    $("#commandList").append(heading);
  }
  const button = document.createElement("button");
  button.textContent = "/" + name;
  button.onclick = () => chooseCommand(i);
  commandButtons.push(button);
  $("#commandList").append(button);
});
selectors.forEach(
  (b, i) =>
    (b.onclick = () => {
      select(b);
      toolIndex = i;
      showExample();
    })
);
chooseCommand(6);
selectors[0].click();
$("#copyExample").onclick = async () => {
  const example = $("#exampleText");
  try {
    await navigator.clipboard.writeText(example.textContent);
    $("#copyExample").textContent = "Copied";
  } catch {
    window.getSelection().selectAllChildren(example);
    $("#copyExample").textContent = "Selected";
  }
};
$("#commands").onclick = () => $("#catalog").showModal();
if (!navigator.platform.includes("Mac")) $("kbd").textContent = "Ctrl K";
document.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k" && !$("dialog:not(#catalog)[open]")) {
    e.preventDefault();
    if ($("#catalog").open) $("#catalog").close();
    else $("#commands").click();
  }
});

const team = [
  [
    "Charles",
    "Research & review",
    "Checks the code against the request and follows dependencies to find the other places a change will affect.",
    "The app uses v2, but the nightly importer still reads v1. Retiring the endpoint tonight would break tomorrow’s sync.",
    "#ffaf51",
    ["0010100", "0111110", "1101011", "1111111", "0100010", "0111110", "0100010"],
    "API migration",
  ],
  [
    "Hosea",
    "Debugging",
    "Reproduces a failure, tests competing explanations and identifies the evidence that would disprove each one.",
    "I slowed down the first request. Now “cat” arrives after “cats” and replaces the newer results every time.",
    "#a9c6ff",
    ["0011100", "0111110", "1100011", "1011101", "1100011", "0111110", "0011100"],
    "Search race",
  ],
  [
    "Sadie",
    "Security & operations",
    "Reviews permissions, failure handling and what the team can recover if a release goes wrong.",
    "The previous app version still reads this column. Keep it until we know the new release can stay up.",
    "#f48a81",
    ["1000001", "1100011", "1111111", "1001001", "1111111", "0101010", "1000001"],
    "Release recovery",
  ],
  [
    "Dutch",
    "Strategy & risk",
    "Compares options, trade-offs and longer-term costs. You make the final decision.",
    "Build logs only travel one way. Try a stream first. A two-way connection makes sense if users need to send input.",
    "#c4adff",
    ["0001000", "0011100", "0111110", "1101011", "1111111", "1011101", "0010100"],
    "Real-time logs",
  ],
  [
    "Lenny",
    "Architecture",
    "Traces module boundaries and finds where a new behavior belongs in the existing code.",
    "The browser and desktop app resolve conflicts differently. Put the merge rules in the shared document model.",
    "#80d6bd",
    ["1010101", "1111111", "1000001", "1010101", "1111111", "0111110", "1100011"],
    "Offline editing",
  ],
  [
    "Mary-Beth",
    "Product & clarity",
    "Challenges assumptions about who needs the feature and checks whether the interface communicates its consequences.",
    "Both buttons say Join. Show the workspace name so someone with two invitations knows which team they’re joining.",
    "#ffcb87",
    ["0100010", "1110111", "0111110", "1101011", "1111111", "0111110", "1010101"],
    "Team invitations",
  ],
  [
    "Tilly",
    "Visual QA",
    "Uses Playwright when connected to check interactions, layout and keyboard access in the browser.",
    "At 360px the keyboard covers Save. I can type a display name, but I can’t submit it without hiding the keyboard.",
    "#99cafa",
    ["0001000", "0111110", "1111111", "1000001", "1011101", "1111111", "0110110"],
    "Mobile layout",
  ],
];
const glyph = (color, rows) =>
  '<svg aria-hidden="true" viewBox="0 0 7 7" fill="' +
  color +
  '" shape-rendering="crispEdges">' +
  rows
    .map((row, y) =>
      [...row]
        .map((v, x) =>
          v === "1" ? '<rect x="' + x + '" y="' + y + '" width="1" height="1"/>' : ""
        )
        .join("")
    )
    .join("") +
  "</svg>";
// Reuse the pixel artwork without running another animation loop.
document.documentElement.style.setProperty("--sky", "url(" + sky.toDataURL() + ")");
drawFace("idle", 0);
$("#mini").getContext("2d").drawImage(computer, 0, 0);
$("#guideBot").getContext("2d").drawImage(computer, 0, 0);
const relatedCommands = [
  ["clean", "scout"],
  ["track", "break"],
  ["clean", "aftermath"],
  ["pivot", "scope"],
  ["case", "pull"],
  ["scope", "sketch"],
  ["qa", "clean"],
];
team.forEach(([name, role, brief, finding, color, rows, topic], i) => {
  const icon = glyph(color, rows);
  $("#portraits").insertAdjacentHTML("beforeend", icon);
  const b = document.createElement("button");
  b.innerHTML = icon + "<span>" + name + "<small>" + role + "</small></span>";
  $("#names").append(b);
  b.onclick = () => {
    select(b);
    $("#people").style.setProperty("--tint", color);
    $("#serial").textContent = "Agent 0" + (i + 1) + " / 07";
    $("#portrait").innerHTML = icon;
    $("#related").replaceChildren(
      ...relatedCommands[i].map((command) => {
        const button = document.createElement("button");
        button.textContent = "/" + command + " ↗";
        button.onclick = () => {
          $("#people").close();
          chooseCommand(commands.findIndex(([key]) => key === command));
          $("#catalog").showModal();
          commandButtons[commands.indexOf(currentCommand)].focus({ preventScroll: true });
        };
        return button;
      })
    );
    reveal($("#profile"));
    $("#person").textContent = name;
    $("#job").textContent = role;
    $("#brief").textContent = brief;
    $("#reviewTopic").textContent = "Example · " + topic;
    $("#finding").textContent = "“" + finding + "”";
  };
  if (!i) b.click();
});
$("#agents").onclick = $("#team").onclick = () => $("#people").showModal();
$("#all").onclick = () => $("#commands").click();
$("#memory").onclick = () => $("#storage").showModal();

// Illustrative sequences. No calls to a model or access to the visitor's repo.
const artifacts = {
  "track-billing.md": [
    "Incident · Duplicate charges",
    [
      "Impact",
      "12 orders have two successful charges of $49 each. The excess is $588. Refunds have not been issued.",
    ],
    [
      "Order #8412",
      "02:14:03 · The gateway captured $49. The reply timed out. At 02:14:33 the retry worker sent a new key and the gateway captured another $49.",
    ],
    [
      "Reproduction",
      "Drop the response after a successful capture. Replay the same payment from the worker. Two captures occur even with a single checkout request.",
    ],
  ],
  "scope.md": [
    "What counts as fixed",
    [
      "Same payment",
      "A timeout, worker restart or simultaneous retry must never create a second capture for the same payment.",
    ],
    [
      "Different payment",
      "A new payment after a confirmed decline must still work. Keep the pending state visible until the gateway confirms the outcome.",
    ],
    [
      "Separate follow-up",
      "Reconcile the 12 affected orders with the gateway. Billing owns refund approval. No automatic refunds in this patch.",
    ],
  ],
  "case.md": [
    "Billing · Shift handoff",
    [
      "01 · Reproduce",
      "Run the lost-response test before editing. The previous shift paused automatic retries.",
    ],
    [
      "02 · Fix both callers",
      "Checkout and the retry worker must use the same persisted payment ID as the gateway key. Do not reuse the order ID for a new payment.",
    ],
    [
      "03 · Prove it",
      "Replay concurrent retries, restart the worker and try a new payment after a decline. Check the pending screen in a browser.",
    ],
  ],
  "clean-billing.md": [
    "Release review · Billing",
    [
      "Staging · Passed",
      "100 concurrent retries against one payment resulted in one capture. A worker restart reused the key. A fresh payment after a decline succeeded.",
    ],
    [
      "Browser · Passed",
      "While confirmation was pending, the checkout showed a single pending payment. After confirmation it showed one receipt.",
    ],
    [
      "Production · Pending",
      "The patch has not been deployed. Review the 12 duplicate charges separately. Billing still needs to authorize $588 in refunds.",
    ],
  ],
};
const stories = [
  {
    method: "track",
    prompt: "12 customers charged twice. Why?",
    lines: [
      ["Morgan", "One order. Two $49 charges. Start with #8412."],
      ["clip", "02:14:03", "Gateway captured $49 · key A17"],
      ["clip", "02:14:08", "Checkout timed out waiting for the reply."],
      ["clip", "02:14:33", "Gateway captured $49 again · key B92"],
      ["Charles", "One checkout request. No second click."],
      ["Hosea", "Thirty seconds apart. What runs on that interval?"],
      ["cmd", "rg", "retryDelay billing/"],
      ["clip", "worker.ts", "retryDelay = 30_000"],
      ["Hosea", "Drop the reply after capture. Let the worker retry."],
      ["fail", "timeout.test.ts", "1 payment → 2 captures"],
      ["Lenny", "The worker generates a new key on every attempt."],
      ["You", "I’ve paused automatic retries. How many orders?"],
      ["Charles", "12 matching pairs. $588 in excess charges."],
      ["file", "track-billing.md", "Timeline · replay test · 12 orders"],
      [
        "summary",
        "Cause confirmed",
        "A retry created a second charge.",
        "Fix the retry path. Review $588.",
      ],
    ],
    without: [
      ["Assistant", "I’ll trace order #8412 through checkout."],
      ["clip", "02:14:03", "Gateway captured $49 · key A17"],
      ["clip", "02:14:08", "Checkout timed out waiting for the reply."],
      ["clip", "02:14:33", "Gateway captured $49 again · key B92"],
      ["Assistant", "The keys differ. Were there two submissions?"],
      ["You", "Only one request in the checkout logs."],
      ["Assistant", "I’ll check the retry worker."],
      ["clip", "worker.ts", "retryDelay = 30_000"],
      ["Assistant", "I’ll simulate a timeout after capture."],
      ["fail", "timeout.test.ts", "1 payment → 2 captures"],
      ["Assistant", "The worker sends a fresh key."],
      ["You", "I’ve paused retries. Did this affect all 12?"],
      ["Assistant", "Yes. The same pattern on 12 orders."],
      ["You", "Keep that in mind for the next shift."],
      [
        "summary",
        "Bug reproduced",
        "The retry used a fresh key.",
        "Pass the trace to the next shift.",
      ],
    ],
  },
  {
    method: "scope",
    prompt: "Stop duplicate charges.",
    lines: [
      ["file", "track-billing.md", "12 orders · retries paused"],
      ["You", "Can we just use the order ID as the key?"],
      ["Dutch", "What if a card is declined and I switch cards?"],
      ["Hosea", "Same order. New payment. That key could block it."],
      ["Mary-Beth", "What should buyers see during a timeout?"],
      ["You", "Payment pending. Don’t ask them to pay again."],
      ["Lenny", "Use the payment ID. It survives worker restarts."],
      ["Sadie", "Who approves refunds for the existing duplicates?"],
      ["You", "Billing will review them. Keep refunds out of this fix."],
      ["file", "scope.md", "One capture per payment · new cards still work"],
      ["cmd", "/case", "Split the fix into testable changes."],
      ["Charles", "Checkout and the worker both call the gateway."],
      ["Morgan", "Next shift starts with the failing replay test."],
      ["file", "case.md", "Reproduce → patch both callers → verify"],
      [
        "summary",
        "Handoff saved",
        "One key per payment, across retries.",
        "Next shift starts with a failing test.",
      ],
    ],
    without: [
      ["Assistant", "We can reuse the order ID for retries."],
      ["You", "Would that affect a second card?"],
      ["Assistant", "Yes, if the first card was declined."],
      ["You", "We already persist a payment ID."],
      ["Assistant", "That would work as the key."],
      ["You", "Show pending while the gateway confirms."],
      ["Assistant", "I’ll include a pending state."],
      ["You", "Leave refunds to Billing."],
      ["Assistant", "Understood. No refund changes."],
      ["You", "Which parts of the code need changes?"],
      ["Assistant", "Checkout and the retry worker."],
      ["You", "What should the next shift test?"],
      ["Assistant", "Replay the timeout and try a new card."],
      ["You", "I’ll paste that into the shift notes."],
      [
        "summary",
        "Approach agreed",
        "Use the payment ID for retries.",
        "Carry the decisions into the next chat.",
      ],
    ],
  },
  {
    method: "pull",
    prompt: "Resume the billing fix.",
    lines: [
      ["file", "case.md", "Next shift · replay a lost gateway response"],
      ["Morgan", "Retries are paused. Refunds stay with Billing."],
      ["cmd", "npm test", "-- timeout.test.ts"],
      ["fail", "Lost response", "Expected 1 capture · got 2"],
      ["diff", "billing/worker.ts", "key: randomUUID(),", "key: payment.id,"],
      ["fail", "Lost response", "Still 2 captures"],
      ["Hosea", "Compare the keys on the first request and the retry."],
      ["clip", "Gateway", "first: A17   retry: pay_8412"],
      ["Charles", "Checkout still generates the first key."],
      ["diff", "billing/checkout.ts", "key: randomUUID(),", "key: payment.id,"],
      ["pass", "Lost response", "2 attempts · 1 capture"],
      ["diff", "checkout/status.ts", "timeout: 'Try again',", "timeout: 'Payment pending',"],
      ["Sadie", "A single retry passed. What if two workers race?"],
      ["Morgan", "Queue a concurrent replay on staging."],
      [
        "summary",
        "Both callers fixed",
        "Lost reply replayed. One charge.",
        "Stress-test simultaneous retries.",
      ],
    ],
    without: [
      ["Assistant", "Which billing issue are we picking up?"],
      ["You", "Double charges after a gateway timeout."],
      ["Assistant", "I’ll check the worker for a retry key."],
      ["fail", "Lost response", "Expected 1 capture · got 2"],
      ["diff", "billing/worker.ts", "key: randomUUID(),", "key: payment.id,"],
      ["fail", "Lost response", "Still 2 captures"],
      ["Assistant", "The original request uses another key."],
      ["clip", "Gateway", "first: A17   retry: pay_8412"],
      ["You", "Checkout needs the same change."],
      ["diff", "billing/checkout.ts", "key: randomUUID(),", "key: payment.id,"],
      ["pass", "Lost response", "2 attempts · 1 capture"],
      ["You", "We also agreed to show payment pending."],
      ["diff", "checkout/status.ts", "timeout: 'Try again',", "timeout: 'Payment pending',"],
      ["Assistant", "The timeout regression test passes."],
      [
        "summary",
        "Timeout fixed",
        "One retry produced one charge.",
        "Choose the remaining release checks.",
      ],
    ],
  },
  {
    method: "clean",
    prompt: "Can we ship the billing fix?",
    lines: [
      ["file", "scope.md", "Checking the patch against the original criteria."],
      ["Morgan", "A passing timeout test covers one path. Run the rest."],
      ["cmd", "Staging", "Replay one payment from 100 workers."],
      ["pass", "Concurrency", "100 retries · 1 capture"],
      ["Hosea", "Restart the worker between capture and retry."],
      ["pass", "Restart", "Same key · no second charge"],
      ["Dutch", "Now decline card one and pay with card two."],
      ["pass", "New card", "Same order · new payment · 1 capture"],
      ["cmd", "/qa", "Check the timeout screen in a browser."],
      ["Tilly", "Pending stayed visible. One receipt after reload."],
      ["You", "Good. Can we close the incident?"],
      ["Sadie", "No. Those 12 extra charges are still on the books."],
      ["Morgan", "Patch ready for review. Billing still owns the refunds."],
      ["file", "clean-billing.md", "Staging evidence and open follow-up"],
      [
        "summary",
        "Staging passed",
        "100 retries. One charge. No deploy yet.",
        "Billing review open · $588 in refunds.",
      ],
    ],
    without: [
      ["Assistant", "I’ll run the billing suite."],
      ["cmd", "npm test", "-- billing"],
      ["pass", "Billing", "42 tests passed"],
      ["You", "Does that cover simultaneous retries?"],
      ["Assistant", "The suite only retries once."],
      ["You", "Replay the same payment from 100 workers."],
      ["pass", "Concurrency", "100 retries · 1 capture"],
      ["You", "Try a second card after a decline."],
      ["pass", "New card", "Payment succeeded"],
      ["Assistant", "The additional checks passed."],
      ["You", "What about the pending screen?"],
      ["Assistant", "I haven’t checked it in a browser."],
      ["You", "And the original 12 orders?"],
      ["Assistant", "The patch only affects future payments."],
      [
        "summary",
        "Checks still open",
        "Concurrency and new cards passed.",
        "Check restart, UI and past charges.",
      ],
    ],
  },
];
let withMorgan = true;
const modes = [...document.querySelectorAll("#modes button")];
const transcript = () => (withMorgan ? stories[index].lines : stories[index].without);
const terminal = $("#terminal");
const play = $("#play");
const timeline = $("#progress");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const tabs = [...document.querySelectorAll("#examples button")];
let index = 0,
  step = 0,
  timer,
  paused = reduced.matches,
  closing = false;
const suspended = () => paused || document.hidden || terminal.hidden || Boolean($("dialog[open]"));
function draw() {
  const story = stories[index];
  const finished = step === transcript().length - 1;
  const active = transcript()[step][0];
  const agents = team.flatMap(([name], i) =>
    transcript()
      .slice(0, step + 1)
      .some((row) => row[0] === name)
      ? [i]
      : []
  );
  const focus = team.findIndex(([name]) => name === active);
  const mood = closing
    ? "sleep"
    : withMorgan && finished && index !== 0
      ? "done"
      : focus >= 0
        ? "working"
        : "idle";
  setScene({ agents, focus, mood }, !suspended() && !reduced.matches);
  document
    .querySelectorAll("#portraits svg")
    .forEach((icon, i) => icon.classList.toggle("lit", i === focus));
  terminal.classList.toggle("closing", closing);
  const count = stories.length * 2 * transcript().length;
  const position = (index * 2 + Number(!withMorgan)) * transcript().length + step + 1;
  timeline.max = count;
  timeline.value = position;
  timeline.setAttribute(
    "aria-valuetext",
    [
      tabs[index].textContent,
      modes[Number(!withMorgan)].textContent.trim(),
      position + " of " + count,
      transcript()[step][0],
    ].join(" · ")
  );
  timeline.style.setProperty("--done", ((position - 1) * 100) / (count - 1) + "%");
  terminal.classList.toggle("plain", !withMorgan);
  terminal.classList.toggle("complete", finished);
  terminal.classList.toggle("still", suspended());
  play.textContent = paused ? "▶ Play" : "Ⅱ Pause";
  const nextStage = tabs[(index + 1) % tabs.length].textContent;
  $("#skip").textContent = withMorgan
    ? "Without Morgan →"
    : index === stories.length - 1
      ? "Replay ↻"
      : nextStage + " →";
  $("#shutter").textContent = withMorgan
    ? tabs[index].textContent + " · Without Morgan"
    : nextStage + " · With Morgan";
  tabs.forEach((b, i) => b.setAttribute("aria-pressed", index === i));
  $("#task").textContent = story.prompt;
  $("#chapter").textContent = ["12 orders", "Shift 1", "Shift 2", "Staging"][index];
  $("#method").textContent = withMorgan ? "/" + story.method + " " : "";
  finishTyping();
  for (const [i, row] of [...$("#transcript").children].entries()) {
    row.classList.toggle("current", i === step);
    row.classList.toggle("waiting", i > step);
    if (i === step && !suspended() && !reduced.matches && !closing && !row.dataset.typed) {
      row.dataset.typed = "yes";
      if (row.classList.contains("speech")) typeLine(row.lastChild);
    }
  }
  if (!suspended() || !readingHistory) followLine();
}
function followLine() {
  const log = $("#transcript");
  const current = log.children[step];
  if (!current || document.hidden) return;
  const bounds = log.getBoundingClientRect();
  const row = current.getBoundingClientRect();
  if (step === 0) log.scrollTop = 0;
  else if (row.bottom > bounds.bottom) log.scrollTop += row.bottom - bounds.bottom + 4;
  else if (row.top < bounds.top) log.scrollTop -= bounds.top - row.top + 4;
}
let readingHistory = false;
const logPanel = $("#transcript");
function pauseForReading(event) {
  if (logPanel.scrollHeight <= logPanel.clientHeight || closing) return;
  if (event.type === "keydown" && !["PageUp", "Home", "ArrowUp"].includes(event.key)) return;
  if (event.type === "wheel" && event.deltaY >= 0) return;
  readingHistory = true;
  paused = true;
  schedule();
}
for (const event of ["wheel", "touchmove", "keydown"]) {
  logPanel.addEventListener(event, pauseForReading, { passive: true });
}
new ResizeObserver(() => {
  if (!readingHistory) followLine();
}).observe(logPanel);
let finishTyping = () => {};
const typingMs = 34;
function typeLine(node) {
  const full = node.textContent;
  const typed = document.createTextNode("");
  const rest = document.createElement("span");
  rest.className = "reserve";
  rest.textContent = full;
  node.replaceChildren(typed, rest);
  const start = performance.now();
  let frame;
  finishTyping = () => {
    cancelAnimationFrame(frame);
    node.textContent = full;
    finishTyping = () => {};
  };
  function advance(now) {
    const length = Math.floor((now - start) / typingMs);
    if (length >= full.length) {
      finishTyping();
      return;
    }
    typed.data = full.slice(0, length);
    rest.textContent = full.slice(length);
    frame = requestAnimationFrame(advance);
  }
  frame = requestAnimationFrame(advance);
}
function schedule() {
  clearTimeout(timer);
  if (suspended()) closing = false;
  draw();
  if (suspended()) return;
  if (closing) timer = setTimeout(next, 1400);
  else if (step < transcript().length - 1) {
    const [kind, ...parts] = transcript()[step];
    const speech = logPanel.children[step].classList.contains("speech");
    const chars = parts.join(" ").length;
    const typing = speech && !reduced.matches ? chars * typingMs : 0;
    const reading = Math.max(2200, 950 + chars * 31);
    const wait = typing + (kind === "diff" ? Math.max(4500, reading) : reading);
    timer = setTimeout(() => {
      step++;
      schedule();
    }, wait);
  } else
    timer = setTimeout(() => {
      if (reduced.matches) return next();
      closing = true;
      schedule();
    }, 8500);
}
function next() {
  show(withMorgan ? index : (index + 1) % stories.length, false, !withMorgan);
}
const outputLabels = { fail: "FAIL", pass: "PASS", diff: "±", saved: "✓", pending: "!" };
function renderEntry(name, text, detail, addition) {
  const row = document.createElement("div");
  const add = (label, cls) => {
    const el = document.createElement("span");
    el.className = cls;
    el.textContent = label;
    row.append(el);
    return el;
  };
  if (name === "summary") {
    row.className = "summary";
    add((withMorgan ? "Morgan" : "Session") + " · " + text, "verdict");
    add(detail, "result");
    add("→ " + addition, "next");
    return row;
  }
  if (name === "clip" || name === "cmd") {
    row.className = "event " + name;
    add(text, "marker");
    add(detail, "value");
    return row;
  }
  if (name === "file") {
    row.className = "event file";
    const link = document.createElement("button");
    link.textContent = ".camp/" + text + " ↗";
    link.setAttribute("aria-haspopup", "dialog");
    link.onclick = () => {
      const [title, ...sections] = artifacts[text];
      $("#fileTitle").textContent = title;
      $("#filePath").textContent = ".camp/" + text;
      $("#fileContents").replaceChildren();
      for (const [heading, body] of sections) {
        const h = document.createElement("h3");
        const p = document.createElement("p");
        h.textContent = heading;
        p.textContent = body;
        $("#fileContents").append(h, p);
      }
      $("#artifact").showModal();
    };
    row.append(link);
    add(detail, "detail");
    return row;
  }
  if (Object.hasOwn(outputLabels, name)) {
    row.className = "event " + name;
    add(outputLabels[name], "marker");
    add(text, "value");
    if (name === "diff") {
      add("−  " + detail, "removed");
      add("+  " + addition, "added");
    } else if (detail) add(detail, "detail");
    return row;
  }
  row.className = "speech";
  const id = team.findIndex((t) => t[0] === name);
  if (id >= 0) {
    const speaker = document.createElement("button");
    speaker.innerHTML = glyph(team[id][4], team[id][5]) + name;
    speaker.style.color = team[id][4];
    speaker.title = "View " + name + "’s role";
    speaker.onclick = () => {
      $("#names").children[id].click();
      $("#team").click();
    };
    row.append(speaker);
  } else add(name, "speaker");
  if (name === "You") row.classList.add("reply");
  add(text, "value");
  return row;
}
function show(i, keepStep = false, mode = withMorgan) {
  withMorgan = mode;
  const selected = modes[Number(!withMorgan)];
  for (const tab of modes) {
    tab.setAttribute("aria-selected", tab === selected);
    tab.tabIndex = tab === selected ? 0 : -1;
  }
  $("#demo").setAttribute("aria-labelledby", selected.id);
  if (modes.includes(document.activeElement)) selected.focus({ preventScroll: true });
  readingHistory = false;
  index = i;
  closing = false;
  if (!keepStep) step = paused ? transcript().length - 1 : 0;
  $("#transcript").replaceChildren();
  for (const entry of transcript()) $("#transcript").append(renderEntry(...entry));
  $("#transcript").scrollTop = 0;
  schedule();
}
modes.forEach((button, i) => {
  button.onclick = () => {
    if (button.getAttribute("aria-selected") === "true") return;
    show(index, true, i === 0);
  };
  button.onkeydown = (e) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const target = modes[e.key === "Home" ? 0 : e.key === "End" ? 1 : 1 - i];
    target.focus();
    target.click();
  };
});
tabs.forEach((b, i) => (b.onclick = () => show(i, false, true)));
play.onclick = () => {
  readingHistory = false;
  paused = !paused;
  schedule();
};
$("#skip").onclick = next;
timeline.oninput = () => {
  readingHistory = false;
  paused = true;
  const position = timeline.valueAsNumber - 1;
  const segment = Math.floor(position / transcript().length);
  const target = Math.floor(segment / 2);
  const mode = segment % 2 === 0;
  step = position % transcript().length;
  if (target !== index || mode !== withMorgan) show(target, true, mode);
  else schedule();
};
document.addEventListener("visibilitychange", schedule);
for (const d of document.querySelectorAll("dialog")) {
  new MutationObserver(schedule).observe(d, { attributes: true, attributeFilter: ["open"] });
}
reduced.addEventListener("change", () => {
  paused = reduced.matches;
  show(index);
});
show(0);

// Open a shared view directly on first load.
if (location.hash === "#agents") $("#agents").click();
if (location.hash === "#commands") $("#commands").click();
