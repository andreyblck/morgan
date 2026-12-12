---
name: sketch
description: "Morgan workflow. Turn a recording — a meeting from a recorder MCP or a local video — into a three-sentence summary and a task table with timecodes and frames."
---

# $morgan:sketch

Draw what you saw, write down when you saw it.

---

## Intent

A call or a screen recording holds work that nobody wrote down. A transcript keeps the words but loses the screen: "move this over here" means nothing without the frame it was said over. `$morgan:sketch` reads the speech, finds the moments where someone asked for something, promised something, complained or pointed at the screen, looks at the frames at those moments, and writes a table a person can act on. Every row stands on a quote or a frame. Nothing goes to a tracker; what happens to the tasks is the user's call.

---

## Load skill

Before you do anything else, in this order:

1. Read [Morgan](../morgan/SKILL.md) in workflow mode. Resolve all references/ and templates/ paths below from that file’s directory.

That's all this command loads. Its method is the process below, and it runs on its own: an earlier command's reading in this session doesn't change what this one does.

---

## Start

Use the user's request after the skill name as input. Expected input is `[meeting id or URL | path to a video file]`.

If no source was given, STOP and ask the user: "What should I sketch — a meeting (id or link) or a video file (path)?"

---

## Pre-flight

### 1. Identify the source

- **A meeting.** A recorder id, or a link to a recorder's meeting page (for Fireflies, `app.fireflies.ai/view/<id>` — the id is the last path segment). Needs that recorder's MCP tools. If none is connected, say so once and ask for a local file instead.
- **A local file.** Run `ffprobe -v error -show_entries format=duration:stream=codec_type,width,height -of compact "<path>"`. A missing file, or no video stream, is a one-line error and the end of the run — no report.

### 2. Set up the working directory

- Slug: the meeting title or the file's base name, lowercase, hyphenated, plus the date (`audit-studio-review-2026-11-02`).
- Directory: `.camp/sketch-<slug>/` with `frames/` and `.media/`. Confirm `.camp/` is gitignored; if it isn't, add it before writing anything — frames carry whatever was on someone's screen.
- `.media/` holds the downloaded video and extracted audio. It's deleted when the report is written.

### 3. Get the transcript and the video

**Meeting:**
- Transcript with timestamps and speakers: `fireflies_get_transcript` (lines arrive as `[mm:ss - mm:ss] Speaker: text`). Meeting metadata and the video link: `fireflies_fetch` → `Video Url`.
- Download the video with `curl -sSL -o .camp/sketch-<slug>/.media/video.mp4 '<Video Url>'`. The link is signed and carries a credential: never print it in your reply, never write it to the report or any file. If it has expired, fetch the meeting again for a fresh one.
- No `Video Url`, or the download fails → **no-frames mode**: the table is built from the transcript alone and the frame column reads "—".

**Local file:**
- A subtitle file beside it with the same base name (`.srt`, `.vtt`) is the transcript.
- Otherwise transcribe with whisper.cpp:
  1. `command -v whisper-cli`. Model: `$MORGAN_WHISPER_MODEL` if set, else the first `ggml-*.bin` under `~/.cache/whisper-cpp/`, `~/.cache/whisper/` or `$(brew --prefix 2>/dev/null)/share/whisper-cpp/`. Look, don't assume.
  2. `ffmpeg -v error -i "<path>" -ac 1 -ar 16000 .media/audio.wav`
  3. `nice -n 15 whisper-cli -m <model> -f .media/audio.wav -l auto -osrt -of .camp/sketch-<slug>/transcript` — it runs for minutes on a long recording; give the call a long timeout rather than killing it. Keep `transcript.srt`: a second run reads it instead of paying again.
- No subtitles and no whisper-cli or model → **no-speech mode**. Tell the user once how to enable speech (`brew install whisper-cpp`, plus a `ggml-large-v3-turbo-q5_0.bin` model from the whisper.cpp model list into `~/.cache/whisper-cpp/`), then continue on frames.
- Local transcripts carry no speakers: the *who* column reads "—".

---

## The process

### 1. Find the moments

Read the whole transcript. Mark each line that is one of these, with its start and end:

| Kind | What it sounds like |
|---|---|
| **Request** | someone asks for something to be done, changed, sent, removed |
| **Commitment** | "I'll…", "let me…", "I'll send you…" — someone takes something on |
| **Complaint** | something is noise, confusing, broken, slow, unused |
| **Decision** | "let's do Wednesday", "we keep X, drop Y" |
| **Pointing** | "this", "here", "look at", "this one" while a screen is shared — the words are empty without the frame |

Then find screen changes: `ffmpeg -i .media/video.mp4 -vf "select='gt(scene,0.2)',showinfo" -an -f null - 2>&1 | grep -o 'pts_time:[0-9.]*'`. Scene detection misses scrolling inside one page, so it never replaces the transcript as the source of moments — use it to find what was shown with nobody speaking, and to anchor a pointing line to the screen it landed on.

Skip small talk, setup chatter ("can you hear me", "can I share files"), and jokes. A thing someone explicitly puts off for later stays in, marked deferred.

Write every moment to `.media/moments.tsv`, one per line — `<id> <start-seconds> <end-seconds> <kind>` — before extracting a single frame. The whole list goes through ffmpeg in one call below; a call per moment is where a run's turns, and its bill, go.

### 2. Look at the frames

People say "this" and then switch the window, so the frame at the first word is often the screen before. Measured on a real call: +2 s landed on the right screen 6 times in 6, the phrase start 4 in 6. So:

- a **pointing** moment gets its own contact sheet — phrase start, +2 s, +4 s, phrase end — because which of the four shows the thing is the question;
- every other moment needs one frame at +2 s, and those go four to a sheet, in `moments.tsv` order, left to right, top to bottom.

One call builds all of them (it runs under `bash` explicitly — the agent's shell may be zsh, whose arrays count from 1):

```bash
cd .camp/sketch-<slug> && mkdir -p .media/t && bash <<'SH'
sheet() { ffmpeg -v error -y -i "$1" -i "$2" -i "$3" -i "$4" \
  -filter_complex "[0][1]hstack[a];[2][3]hstack[b];[a][b]vstack" "$5"; }
grab() { ffmpeg -v error -y -ss "$1" -i .media/video.mp4 -frames:v 1 -vf scale=640:-2 "$2"; }
rest=()
while read -r id s e kind; do
  if [ "$kind" = pointing ]; then
    for off in 0 2 4; do grab "$(awk "BEGIN{print $s+$off}")" .media/t/$id-$off.jpg; done
    grab "$e" .media/t/$id-e.jpg
    sheet .media/t/$id-0.jpg .media/t/$id-2.jpg .media/t/$id-4.jpg .media/t/$id-e.jpg .media/sheet-$id.jpg
  else
    grab "$(awk "BEGIN{print $s+2}")" .media/t/$id.jpg; rest+=(.media/t/$id.jpg)
  fi
done < .media/moments.tsv
for ((i=0; i<${#rest[@]}; i+=4)); do
  g=("${rest[@]:i:4}"); while [ ${#g[@]} -lt 4 ]; do g+=("${g[${#g[@]}-1]}"); done
  sheet "${g[@]}" .media/group-$((i/4+1)).jpg
done
ls .media/sheet-*.jpg .media/group-*.jpg 2>/dev/null
SH
```

Read the sheets. For each moment write down what is on screen in plain words — the page or app, the section heading, the element pointed at, a selection or the cursor if visible — and the **exact second** of the tile you're describing.

**Budget: 30 sheets per run.** A sheet costs about as much as one screenshot. Look at every moment while the budget lasts — a moment left unseen is a row whose "this" stays unresolved. Only if there are more, look at requests and commitments first, then complaints, then pointing-only lines, and say in the report how many went unseen.

### 3. Keep the frames, and check them

Extract each chosen frame at full resolution, at the exact second of the tile you described — not at the phrase start, not rounded — in one call: `ffmpeg -v error -y -ss <second> -i .media/video.mp4 -frames:v 1 frames/<mmss>.jpg` per row. Then read every saved frame. This is the check that the file shows what the row will say: a description written from one tile and a file cut at another second is a row that lies with a picture attached. If the saved frame doesn't show it, re-cut or fix the description.

While each frame is open, decide whether one element on it is what the moment was about — a selected block, the button under the cursor, the section named in the speech. If so, note its box in the frame's pixels (`x y w h`, 1280-wide frames run 0–1280 across). Then draw all boxes in one call:

```bash
ffmpeg -v error -y -i frames/<mmss>.jpg -vf "drawbox=x=<x>:y=<y>:w=<w>:h=<h>:color=red:t=4" frames/<mmss>.tmp.jpg && mv frames/<mmss>.tmp.jpg frames/<mmss>.jpg
```

No box when you aren't sure which element was meant. A wrong box is worse than none: it tells the reader to look at the wrong thing.

**No-speech mode:** moments come from scene changes plus one frame a minute where nothing changes. Run `tesseract <frame> - 2>/dev/null` on each chosen frame for the text on screen. Every row in this mode is Inferred.

### 4. Write the rows

One row per task, in time order. A task is something someone asked for, took on or complained about. One that was finished during the recording itself — the files got sent while everyone watched — still gets a row, with "done on the call" as its expected result: a table that silently drops it reads as if it was never asked.

- **Timecode** — `mm:ss` of the phrase start. For a meeting, a link to that moment: `[mm:ss](https://app.fireflies.ai/view/<id>?t=<seconds>)`.
- **Task** — imperative, naming the thing. "Remove the bill calculator from the reliability page", not "Improve the page". Name what the frame shows when the speech only said "this".
- **Expected result** — how someone would know it's done, in one line.
- **Frame + where** — `![](frames/<mmss>.jpg)` and what was on screen at that moment. "—" when no frame applies.
- **Who** — who asked, and of whom when it's clear (`Andrey → Devon`). A local transcript has no speakers, but a call's window usually names the presenter ("Anna — presenting"); when the speech plainly comes from the person presenting — one voice, or "I'll…" while they drive the screen — use that name and mark it (from frame). Otherwise "—".
- **Confidence** — **Asked** when the words directly request or promise it; **Inferred** when it comes from a complaint, a suggestion with no owner, or a frame alone.
- **Basis** — a short quote, under fifteen words, in its original language. A row with neither a quote nor a frame doesn't go in the table.

Merge only the same ask said again. Two asks about the same screen or topic are two rows if someone could do one without the other. The row's timecode is the earliest; every later moment it absorbed goes into the Basis cell with its own timecode (`15:31 "let's do Wednesday"`), so a reader looking for the later moment still finds it. Don't split one request into its steps.

### 5. Write the summary

At most three sentences: what the recording was, what was decided, what happens next. No list, no headings.

### 6. Clean up

Delete `.media/`, and any file in `frames/` the report doesn't link — a frame nobody cites is a screenshot kept for no reason. Check that no file under `.camp/sketch-<slug>/` contains the signed link (`grep -rl 'Signature=' .camp/sketch-<slug>/` returns nothing).

---

## Output

Write the report in the user's language. Headings, column names and the Asked / Inferred labels translate; quotes stay as spoken.

```markdown
# Sketch: <title>

<source> · <duration> · mode: full | no frames | no speech · <N> frames looked at[, <M> moments unseen]

<summary, ≤3 sentences>

| Time | Task | Expected result | Frame + where | Who | Confidence | Basis |
|---|---|---|---|---|---|---|
| [01:28](…?t=88) | … | … | ![](frames/0128.jpg) Audit Studio, case summary | Devon | Asked | "This is my new auditing studio" |

## Unclear — yours to decide
- <tension, missing owner, conflicting asks>
```

Leave the *Unclear* section out entirely when there's nothing in it.

---

## Persist

The report is `.camp/sketch-<slug>/report.md`, frames beside it. If the user wants it somewhere permanent, ask where — and remind them that the frames show whatever was on screen.

---

## Anti-patterns

- A row with no quote and no frame — that's a guess dressed as a task.
- Marking a complaint as Asked. Someone said it's noise; nobody asked for it to go.
- Taking the frame at the first word of "look at this" — the screen hasn't changed yet.
- Frames every few seconds across the whole video: the cost of a run is the number of images read, and identical frames buy nothing.
- Pretending to have heard a recording in no-speech mode. The header says no speech and every row is Inferred.
- Writing tasks into a tracker, or the recording's content into the vault. The table is the output.
- Leaving the signed video link in any file, or the media in the working directory.

---

## Next

A task that needs defining → `$morgan:scope` it. A pile of small, decision-free ones → put them on the tracker and `$morgan:haul`. Something on the call was reported broken → `$morgan:track`. The table's yours to act on; nothing has been sent anywhere.
