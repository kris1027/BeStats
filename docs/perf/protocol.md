# Phone measurement protocol

How you time the baseline screens on a real iPhone, so every run is done the same way and two runs can be compared (spec [0037](../specs/0037-performance-baseline-targets/index.md), AC-12 and AC-14). One full run takes about an hour.

These are recommended steps. Skip one only if you write down in the report that you skipped it.

## What you need

- A real iPhone on home Wi-Fi. Never the simulator, and never a dev build, for a number that goes into a report.
- A release build of the app: the EAS `preview` build, or a personal Release build from Xcode (Product, Scheme, Edit Scheme, Run, Build Configuration: Release). Instruments can attach only to the personal Release build, and it stops opening after 7 days.
- The measure account signed in, seeded with `pnpm perf:seed` (it writes nothing when the account is already seeded).
- Screen recording at 60 fps: Settings, Control Center, add Screen Recording. iOS records at the display's rate, capped at 60 fps for recordings.
- A video player that steps one frame at a time. QuickTime Player on the Mac works: open the recording, pause, then press the left and right arrow keys to step frame by frame. The time code reads to the frame when you open Window, Show Movie Inspector.

## Before each run

1. Charge the phone above 50 percent and turn Low Power Mode off, since it slows the CPU.
2. Close every other app.
3. Turn on Wi-Fi, stay on the same home network for the whole run, and write its name in the report.
4. Write down the app version (Account, About), the build profile (`preview` or personal Release) and the commit.

## How to time a screen

Each screen is timed 5 times. For each time:

1. Start a screen recording.
2. Do the start action.
3. Wait until the end frame, then 2 more seconds, and stop the recording.
4. In QuickTime, find the **start frame** and the **end frame** defined below, and write the difference in milliseconds (frames times 16.7 at 60 fps).

The report gives the median of the 5 times. A frame is about 17 ms, so a difference under 34 ms (two frames) is noise.

"Cold" means the app was killed first: swipe it away in the app switcher, wait 5 seconds, then open it. "Warm" means the screen was already open once in this session.

## The screens

### 1. Cold start to an interactive Home

- **Start action:** kill the app, then tap its icon.
- **Start frame:** the first frame where the icon tap shows (the icon darkens).
- **End frame:** the first frame where the Home tab shows real posters in its first row (not placeholders) and the launch animation has finished.
- Record 5 cold starts.

### 2. Home carousels

- **Start action:** on a cold start, after screen 1's end frame, scroll down Home to the last row.
- **Start frame:** the frame where the scroll starts.
- **End frame:** the first frame where every row on screen has real posters, the last row included.
- Also run the Instruments hitch check below while scrolling the rows side to side.

### 3. A show page with seasons

- **Start action:** search for and open Grey's Anatomy (TMDB 1416), the long sample show. Repeat with Breaking Bad (1396).
- **Start frame:** the frame where the tap on the card shows.
- **End frame:** the first frame where the show's title, poster and season list are all shown with no placeholder.
- Then open season 1: **start frame** the tap on the season, **end frame** the first frame where the episode list shows with your marks.
- Record each cold (first open after a cold start) once, then 5 warm.

### 4. Marking an episode watched

- **Start action:** on season 1 of Grey's Anatomy, tap the watched mark of the first unmarked episode. Then tap it again to unmark it, so the account ends as it started.
- **Start frame:** the frame where the tap shows.
- **End frame:** the first frame where the mark shows as set and the progress updates (not only the optimistic tap highlight).
- Record 5 marks. Unmark each one before the next.

### 5. The library pages

- **Start action:** open the Library tab, then each page in turn: Up next, Upcoming, Watched (shows), Watchlist and Watched (movies), Want to play (games).
- **Start frame:** the frame where the tap on the tab or page shows.
- **End frame:** the first frame where the first screen of cards shows with real posters and progress.
- Record each page cold once, then 5 warm. On the longest page, also run the hitch check while scrolling to the end.

### 6. Search

- **Start action:** open Search, choose TV, type `office`. Then Movies with `star` and the Science Fiction genre, then Games with `zelda` and the Nintendo Switch platform.
- **Start frame:** the frame where the last typed letter (or the filter tap) shows.
- **End frame:** the first frame where the first results show with posters.
- Record each query 5 times. Clear the field between runs.

## Frame smoothness (Instruments)

Run this on the personal Release build, with the phone connected by cable.

1. In Xcode, open Instruments (Xcode, Open Developer Tool, Instruments) and choose the **Animation Hitches** template.
2. Choose the phone and the BeStats process, then press record.
3. Do one gesture for about 10 seconds:
   - Home: scroll every carousel side to side, then the page down and up.
   - The longest library page: scroll to the end and back.
   - Season 1 of Grey's Anatomy: scroll the episode list to the end and back.
4. Stop. In the Hitches track, read the **hitch time ratio** (ms per s) for the gesture's time range and write it in the report. Under 5 ms per s feels smooth; over 10 ms per s is visible.
5. Do each gesture 3 times and report the median.

## Calls per normal session (development build)

This is the one step that uses a development build, because the request log exists only there (`[perf] METHOD route` lines, AC-14). It counts calls, never times, so the build type does not change the number.

1. Start Metro with `pnpm --filter @bestats/mobile start`, open the development build on the phone, and sign in as the measure account.
2. Clear the Metro console, then use the app for 5 minutes as a normal session: Home (scroll the rows), open a show, open season 1, mark one episode and unmark it, open Library and each of its pages, then Search for one title.
3. Copy the whole Metro console into a file, for example `~/perf-session.log`.
4. Run `pnpm perf:session ~/perf-session.log`. It prints the calls per route and saves `docs/perf/raw/<date>-session.json`.

## Android

Android is recorded as `not measured` unless an emulator is already set up. Never estimate an Android number from the iPhone.

## After the run

Type every median into `docs/perf/baseline-<date>.md`, next to the raw script output in `docs/perf/raw/`, and note anything unusual (a slow Wi-Fi moment, a run you threw away and why).
