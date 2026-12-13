# SPOILER

**Spoil the next hit.** Fans test what is not out yet: a hook, a teaser, a poster, two ads, a line-up. They play it, mark the moment that grabs them, choose one, tap whether the other fans will choose it too, and say why in three taps. The company sees, live, what to invest in, what to rework and what to drop, and for which fans. An assistant explains the numbers and prepares the next test. Built at HACKSTAGE 2026, challenge: Fans & Audience.

Fans pay nothing, spend nothing on an answer and cannot lose anything. No names, e-mails or phone numbers are collected. The site opens in English; `RO` switches to Romanian.

Live: https://dauspoiler.pages.dev

Presentation, 20 pages: [English](https://github.com/LoadedBonmeal/spoiler/blob/main/presentation/SPOILER-presentation-EN.pdf), [Romanian](https://github.com/LoadedBonmeal/spoiler/blob/main/presentation/SPOILER-presentation-RO.pdf). Film, 93 seconds, both languages: [release page](https://github.com/LoadedBonmeal/spoiler/releases/latest). How we worked with AI, shortened and in Latin: [AI-CONVERSATION.md](https://github.com/LoadedBonmeal/spoiler/blob/main/AI-CONVERSATION.md).

## Rooms

| Address | What it is |
|---|---|
| `/` | Home. Five partner rooms, each behind its logo, and the way into each admin panel. |
| `/beachplease`, `/global`, `/nibiru`, `/vidra`, `/wbt` | Partner rooms with their real songs, films, posters, ads and acts. Each opens with its own hook question and 60 simulated fans; the votes line says it wherever votes are counted ("64 fans voted, 60 simulated"). One button in the panel clears them. |
| `/hall` (also `/play`) | Real plays only. Simulated fans are refused here. |
| `/stage` | Clean room for the pitch. Simulation allowed. |
| `/<room>/admin` | Admin panel, behind the host PIN: what to decide now, the company's board, tests, every question with its decision, the menu, the assistant. |
| `/<room>/admin/screen` | Big screen for a projector. Anyone can watch. |

In `/stage` and `/hall` all songs, films, acts and brands are invented. In the partner rooms the material is real and the fans' reactions are simulated until the host starts with real people.

**Real material.** Videos are sections of public videos in YouTube's own player. Nothing is downloaded or hosted here. Photos come from the partners' sites and Wikimedia Commons, are turned into pixels by our code, and are credited in the room under "Photos: credits" (`public/art/real/credits.json`). No picture of a real person is made or changed with AI. The five logos are shown with the partners' permission. `REAL_ROOMS = false` in `worker/rooms.ts` puts invented material back into all five rooms; reset each room afterwards.

**Privacy.** A room that shows a YouTube video loads it from `youtube-nocookie.com`, and its still from `i.ytimg.com`. Google then sees the visitor's IP address. `/stage` and `/hall` load nothing from Google.

Keys in the admin panel and on the big screen: `←` `→` scene (Result, Why, Who, the company's own, Next; before a question is open: Decide, the company's board, Tests), `↑` `↓` question, `1`-`9` one question, `V` other view of the scene, `A` the screens play by themselves (also after 45 seconds without a touch; the first touch brings you back), `N` the night in 20 seconds, `Q` the code, `Space` hear or see the second (Why), `/` ask AI, `X` explain the chart, `B` AI plans the next test, `P` print the report, `F` big screen, `R` the menu, `Esc` back, `Shift+D` a simulated crowd joins. The big screen is open to everybody at `/<room>/admin/screen` and has no tools: `/`, `X` and the AI plan are in the panel only.

Codes at the door of `/hall` and `/stage` change every 15 seconds and let one phone in each. Fans invite friends with their own code, which also works once.

## For fans

- **One question per screen.** Listen or watch, tap the second that grabs you, choose, tap "Will the other fans choose it too?" (a few, about half, almost everyone), say why, take the receipt. All answers are ready-made tags. There is no free text, so nothing to moderate.
- **One number, Pulse.** It is earned by taking part (test 20, feedback 50, daily challenge 75, an invited friend who really listens 200) and opens small rewards. Being right never earns Pulse. It earns a badge: "You knew first" or "You called it".
- **Quality Score.** 0 to 100 from how much was played, whether a moment was marked, and full feedback. It falls for answering faster than the material lasts, for always giving the same answer and for choosing every option. Reputation has four levels: Explorer, Trend Hunter, Tastemaker, Golden Ears.
- **Golden Ears.** When a question closes, every fan gets a Brier score: the squared distance between what they expected and the result, 0 best, 2 worst. The rank uses `100 * sum(outcome - crowd probability when you first called it) / (n + 3)`, so being right early is worth more.

## For the company

- **What to decide now.** The first screen after the PIN: one test that is ready for a decision, with its verdict and the reason. The arrows go through the others, the most solid first.
- **The decision in one line.** Under every scene of a question: the verdict, the votes of the fans, and one button that closes the question and announces the winner on every phone, after one more question.
- **A board for each trade.** Global Records: release order, where to send a song, a cut of 5, 7 or 10 seconds. Beach, Please!: build a night act by act and see how many fans it reaches. Nibiru: the evening from sunset to sunrise, what each age wants. Vidra: scenes as film strips, where the eye goes on a poster, who would see the film. WBT: a media plan that re-sorts for a chosen audience, any two ads side by side. A night nobody voted on is shown as a range, never as one invented number.
- **Two measures.** "Fans chose it" is the share of fans. "Fans' guess" is what they expect the others to choose: the tap moves a logarithmic market scoring rule (LMSR), from `p` to `1 - (1 - p) * e^(-S/b)`, with `S` = 50, 150 or 300.
- **Trusted fans.** Test results are shown twice: over everybody, and over the fans whose Quality Score is 60 or more (40 to 59 count half). The guess itself is never weighted.
- **Verdict.** Invest, rework, drop or too early, by fixed rules in `shared/pulse.ts`: at least 20 trusted fans, a lead larger than the margin of chance, and enough fans who would act. No model decides it. The screen also says how many more fans it would take to overturn it.
- **Moments.** Which second of a hook or teaser, or which of twelve zones of a poster, made fans tap. For pieces made by the app it also says what comes in at that second.
- **Groups.** Age band and how fans follow music, only if they say so, only from 10 fans.
- **Line-up reach.** The share of fans who find at least one act they want (TURF). Every set of three is tried, because the three most wanted acts are rarely the best three.
- **Patient Zero.** Invites form a tree; up to three people above a fan share the credit. "Friends each fan brings" is the fans who came through a friend, divided by all fans. The host desk, the dossier and the AI show the same number; some call it K-factor.
- **The assistant prepares work.** 25 tasks, nine for every room and the others for one trade or more: close and announce, a rematch, the seconds to cut, a night with more reach, a pitch for playlists, a poster brief, a media brief. It writes a draft, a person edits it and confirms; nothing changes before that. Texts and calls come from `shared/tasks.ts`; a model only words them.
- **Ask the room.** Questions in English or Romanian. The answer starts with a live chart and a first sentence written by our code, at once; a model goes on from there: Claude Opus 5.5 when its key is set, otherwise a free open-weight one. The app writes every figure of the room into a fact sheet, differences included, so the model never calculates. It can place a chart by name, never draw one or give it a number. A sentence with a number that is not on the sheet, the wrong leader or another verdict is left out. Touch any mark of a chart to have that point explained. If no model answers, the app writes the answer itself and says so.
- **What to do now.** Three lines from the rules: the decision, the change, whom to show it to first. On request a model adds one idea for the next test, marked AI.
- **Run the room.** New tests with uploads (sound, video, picture) or YouTube links, the daily challenge, rewards and their codes, fans and their quality, a report to print. Wrong PINs are limited per address.

## Stack

Cloudflare only. A Pages site serves the static files at the public address and passes API calls to one Worker; the live feed connects to the Worker directly, because Pages slowed it down. Each room is one Durable Object that holds the rules, the open connections and its own SQLite database, so answers in a room are counted one at a time and none is lost. React on the front. The browser only ever talks to the API.

The AI has three layers, and each one takes over when the one above it fails or is too slow:

1. **Claude Opus 5.5**, only if the secret `ANTHROPIC_API_KEY` is set. Medium effort for answers, high effort for the next-test idea. It runs in fast mode, costs about 10 US cents per question and stops after 100 answers a day for all rooms together (`worker/claude.ts`). The answer is tagged "Claude".
2. **Open-weight models on Workers AI**, free, roughly 80 typed questions a day.
3. **The app's own text.** Explaining a chart always uses this one.

To switch Claude on, run `zsh scripts/claude-key.sh` and paste your key: it checks the key and stores it on this laptop (`.dev.vars`) and online (Worker secret). To switch it off: `npx wrangler secret delete ANTHROPIC_API_KEY`.

Joining runs a Turnstile bot check. To switch it off in a hurry: `npx wrangler secret delete TURNSTILE_SECRET`.

## Run it

Needs Node 24+. No accounts and no other services, except that the AI needs a Cloudflare login.

```bash
npm install
echo "ADMIN_PIN=$(openssl rand -hex 4)" > .dev.vars   # the host PIN: keep it to yourself
npm run dev        # http://localhost:5173/stage and /stage/admin
npm test           # maths, verdict rules, AI checks
npm run test:live  # plays a full game against the running server
npm run licenses   # rebuilds THIRD_PARTY_LICENSES.md
npm run deploy     # needs the secrets ADMIN_PIN and TURNSTILE_SECRET in Cloudflare
```

## If the venue Wi-Fi fails

`npm run dev:offline` serves the whole product from a laptop to phones on its hotspot, with no internet. The AI pattern is off and the plain text stays. Open the projector at the laptop's hotspot address, for example `http://172.20.10.2:5173/stage/admin`, not at `localhost`: the QR code copies the address you opened.

## What was made with AI, and by whom

- Code, texts and design were written with Claude (Fable 5.2 for design and review, Opus 5.5 for engineering) under the team's direction during the event. GPT 6.2 Astra reviewed the server code and gave ideas for the new design.
- In the app, Claude Opus 5.5 (if its key is set), else `gpt-oss-120b` or `mistral-small-3.1-24b-instruct`, writes the assistant's answers after their first sentence and the idea under the brief. All are marked on screen.
- The pictures in the tests (teasers, ads, posters, acts, covers) and the crowd on the start page and around the code (`public/art`) were generated with GPT Image. Every person and place in them is invented, and none is made after a real person. Code turns them into pixels, light and motion (`src/stage.ts`), and every page that shows them marks them "AI". The stills of the questions with nothing to play (`public/art/q-*.webp`) were made the same way. In the partner rooms only two such questions still use them, marked "AI". The other questions there show real pictures: stills of the partner's own public videos, loaded from YouTube and not stored, pictures from the partner's website, and photographs with a free licence from Wikimedia Commons. Authors and licences are in `public/art/real/credits.json` and under "Photos: credits".
- No AI-made voices or music: every sound is synthesised by code (`src/synth.ts`). The two blind samples in the Global Records room are our own songs, made by that code. The crowd, the sky and the logo textures are drawn by code. The pixel portraits at the sign-in are photos reduced by code, not by AI (`public/owners/credits.json`).
- Motion studied from public sites; no code, font, text or picture of theirs is used.
