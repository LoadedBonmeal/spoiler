import { createContext, useContext } from 'react'
import type { Lang } from '../shared/game.ts'
import a from './i18n/a.ts'
import b from './i18n/b.ts'
import c from './i18n/c.ts'
import d from './i18n/d.ts'
import e from './i18n/e.ts'

const base = {
  headline: 'Spoil the next hit.',
  yourCall: 'Your spoiler',
  close: 'Close',
  guess: 'How much of the crowd picks this too?',
  copied: 'Link copied', copyThis: 'Copy this link',
  scanMe: 'Code for one friend',
  want_music: 'Would you play it again?', want_film: 'Would you watch it?',
  back: 'Back to questions',
  invitedPlain: '{h} invited you. Think you know better?',
  friends: 'Friends who joined through you: {n}',
  noFriends: 'Nobody has joined through you yet. A friend scans this code, listens and drops a spoiler: +200 Pulse for you.',
  open: 'Open',
  satOut: 'You sat this one out.',
  firsts: 'First to know',
  reconnecting: 'Reconnecting…', loading: 'Getting your name…',
  errNet: 'No answer. Tap again: it counts once.', errLimit: 'This room has reached its limit for today.',
  errClosed: 'This one just closed.', errFull: 'This room is full.', retry: 'Try again',
  newRound: 'New round.', startAgain: 'Start again',
  unknown: 'Nothing here. Scan the code again.', bot: 'Are you a person?', botSub: 'The check did not finish. Turn off ad blocking for this page, or open it in another browser.',
  // host
  scan: 'Scan. Spoil it.',
  k_fans: 'Fans', k_each: 'Friends each fan brings', k_wants: 'Would act on it', k_sleeper: 'Top sleeper',
  live: 'Live', joined: 'joined',
  backingRow: 'Fans chose it', sleeper: 'Sleeper',
  waiting: 'Waiting for the first spoiler.', treeEmpty: 'Nobody yet. Scan the code.', tree: 'Who brought whom', alone: 'Came alone', more: '+{n} more',
  patient: 'Patient zero', spreaders: 'Patient Zero', s_direct: 'Invited', s_reach: 'Reach', s_score: 'What friends did',
  noSpread: 'No invites yet.', ears: 'Golden Ears', e_off: 'Error (0 is best)', e_score: 'Score', earsLater: 'Appear when the first question closes.', bigQr: 'Full-screen code',
  brief: 'What to do now', b_again: 'Another idea', plain: 'Back to live text', polishing: 'Reading the crowd…',
  pin: 'PIN',
  run: 'Run a simulated crowd', runNote: '15 simulated fans join and call over 6 seconds.',
  addNote: 'Goes live on every phone at once.',
  reset: 'Reset this room', size: 'Room size',
  size_s: 'Table, up to 30', size_m: 'Hall, up to 100', size_l: 'Stage, 100+', failed: "That didn't work. Try again.",
  f_vertical: 'Type', f_question: 'Question', f_context: 'One line of context', f_criterion: 'Settled by', f_name: 'Option {l}', f_note: 'Short description',
  f_ro: 'Romanian (optional)', publish: 'Put it live',
  music: 'Music', film: 'Film', festival: 'Festival',
  // rooms, windows
  pickRoom: 'Pick a room.', allRooms: 'All rooms', openRoom: 'Open the {x} room',
  t_festival: 'Festival', t_label: 'Record label', t_studio: 'Film studio', t_talent: 'Talent agency',
  sealed: 'Sealed', spoiled: 'Spoiled', winner: 'Winner',
  liveLoading: 'Loading live numbers…', heads: 'Fans and their guesses',
  dossier: 'Dossier', printDossier: 'Print dossier', declassified: 'Declassified {d}',
  d_early: 'Who knew first', d_spread: 'Who brought the crowd',
  slip: 'Slip No. {n}', showAll: 'See the full result', showLess: 'Show less', firstAt: 'First called at',
  ticker: 'Right now', leads: 'Leads',
  // the door and the name
  codeOld: 'This code is gone.', codeOldSub: 'A new one is on the screen every 15 seconds. Scan it again.',
  codeUsed: 'Already used.', codeUsedSub: 'Every invite works once. Ask your friend for a new one.',
  needCode: 'Scan to get in.', needCodeSub: 'Point your camera at the code on the big screen.', pinForCode: 'Show the code',
  rename: 'Change name', save: 'Save', nameHint: 'A nickname, not your real name.',
  nameBad: 'That one does not work. 2 to 16 letters or digits.', nameTaken: 'Somebody here already has it.', nameWait: 'You changed it too often. Keep this one for now.',
  unname: 'Give a fan a preset name', unnameWho: 'Current name', noFan: 'Nobody here has that name.',
  // the host's chat
  askSend: 'Send', askStop: 'Stop',
  s_forecast: 'Who is winning, and how sure is the crowd?',
  s_how: 'How does this game work?', s_later: 'What will you be able to tell me?',
  askLive: "From this room's live numbers · {t}", askGame: 'How SPOILER works', askGeneral: 'General knowledge, not from this room', askPlain: 'Plain summary, no AI',
  askCopy: 'Copy', askCopied: 'Copied', askStopped: 'Stopped.', askLatest: 'Latest',
  askLost: 'The connection dropped. This is all that arrived.', askDown: 'The AI is not answering. The charts are still live.',
  askAnswering: 'Answering', askMore: 'Follow-up questions', askMoreN: '{n} follow-up questions',
  // tests, Pulse, levels, rewards
  p_pulse: 'Pulse', p_seg: 'Two taps about you.', p_skip: 'Skip', p_listen: 'Listen · {n} songs · {s} s', p_watch: 'Watch · {n} clips · {s} s',
  p_look: 'Look · {n} posters', p_acts: 'Pick your acts',
  p_locked: 'Opens at Trend Hunter.', p_unlock: 'Open for 100 Pulse', p_tapHook: 'Tap when it grabs you.', p_tapPoster: 'Tap what you see first.', p_mark: 'Mark this moment', p_pick: 'Pick', p_ai: 'Picture made with AI',
  p_marked: 'Marked at {x} seconds', p_pause: 'Pause', p_play: 'Play', p_heard: 'heard', p_earnAll: 'Hear all three to earn 20 Pulse', p_earnSee: 'See all of them to earn 20 Pulse',
  p_earned: '+{n} Pulse', p_noLoad: 'This one did not load.', p_gate: 'Who gets you through the gate?', p_three: 'Three at most.',
  p_lineups: 'See the line-ups', p_why: 'Why this one?', p_change: 'What would you change?', p_yes: 'Yes', p_no: 'No',
  p_youCrowd: 'You and the crowd', p_youAt: 'You: {a} s. The crowd: {b} s.', p_yourActs: 'Your acts are in {n} of the 3 line-ups.',
  p_nextDetail: 'Full feedback still needed for {x}: {n}.', p_nextDaily: 'Do today\'s challenge to reach {x}.',
  p_nextHit: 'Call one winner early to reach {x}.', p_top: 'You are at the top.', p_level: 'Level', p_quality: 'Quality',
  p_fSPEED: 'Too fast', p_fSKIP: 'Did not listen', p_fSAME: 'Same answer every time',
  p_fHEDGE: 'Backed every option', p_fODD: 'Suspicious pattern', p_fOUT: 'Left out by the host',
  p_daily: 'Today\'s challenge', p_dDone: 'Done today. +75 Pulse.', p_dDay: 'Day {n}',
  p_rewards: 'Rewards',
  p_from: 'From {x}', p_gone: 'Gone', p_show: 'Show this to the host.', p_received: '✓ Received', p_adult: 'I am 18 or older', p_notYet: 'Not yet',
  p_impact: 'Verdict: {v} {x}. You were one of {n} who said so.', p_impactNo: 'Verdict: {v} {x}. You said {y}.', p_v_invest: 'INVEST', p_v_rework: 'REWORK', p_v_drop: 'DROP',
  p_v_wait: 'TOO EARLY',
  p_vForecast: 'Forecast', p_vMoments: 'Moments', p_vAudience: 'Audience', p_vReach: 'Reach', p_trusted: 'Trusted fans', p_trustedN: '{a} of {b} trusted', p_allFans: 'All fans',
  p_jokers: 'Without the jokers: {x} {a}, {y} {b}.', p_segAge: 'Age', p_segType: 'How they follow', p_other: 'Other', p_differs: 'Differs', p_own: 'The crowd\'s own',
  p_makers: 'Tastemakers', p_thanks: 'Thank you', p_wMarks: 'Waiting for the first marks.', p_wGroups: 'Groups appear at 10 fans each.', p_wReach: 'Reach appears at 10 fans.',
  p_wMakers: 'Appears after the first full listen.', p_what: 'What is tested', p_k_plain: 'Question only', p_k_hook: 'Songs', p_k_teaser: 'Clips',
  p_k_poster: 'Posters', p_k_duel: 'Two versions', p_k_lineup: 'Line-up', brand: 'Brand', want_brand: 'Do you want to know more?', p_material: 'Material', p_upload: 'Upload a file…',
  p_mayUse: 'I may use this file', p_early: 'Only from Trend Hunter up', p_act: 'Act', p_tag: 'Tag', p_addAct: 'Add an act', p_code: 'Code', p_hand: 'Hand over',
  p_noCode: 'No such code.', p_noCodes: 'No codes yet.', p_cost: 'Cost in Pulse', p_fromLevel: 'From level', p_stock: 'Stock', p_18: '18+', p_addReward: 'Add a reward', p_dOn: 'On',
  p_dAuto: 'Changes by itself every day', p_dCount: 'Done today: {n}.', p_tests: 'Tests',
  p_leave: 'Leave out', p_count: 'Count again', p_noTakes: 'Nobody has taken a test yet.', p_s1: 'What should we do with this test?',
  p_s3: 'Which second grabs them?', p_s4: 'Who likes it most?', p_s5: 'Which line-up reaches the most fans?', e_LOCKED: 'Opens at Trend Hunter.',
  e_SHORT_PULSE: 'Not enough Pulse.', e_LOW_LEVEL: 'Not at this level yet.', e_SOLD_OUT: 'Gone.', e_LOW_QUALITY: 'Raise your quality first.', e_HAVE_IT: 'You already have it.',
  e_BIG_FILE: 'Too large. Audio 6 MB, images 3 MB, video 15 MB.', e_BAD_FILE: 'This file type does not work here.', e_NO_SPACE: 'This room\'s storage is full. Reset or remove a test.',
  e_NO_RIGHTS: 'Tick the box first.', e_PLAY: 'iPhones cannot play this file. Use MP3, M4A or MP4.',
  // living screens
  l_explain: 'Explain this chart', l_jump: 'Why this jump?',
  l_here: 'What happened here?',
  l_leftOut: 'Who was left out here?', l_second: 'What happens at this second?', l_group: 'Why does this group differ?', l_actAdds: 'What does this act add?',
  l_brought: 'Who did they bring?', l_gotHere: 'How did they get here?', l_lone: 'Lone call', l_early: 'Early', l_with: 'With the crowd', l_late: 'Late', l_first10: 'First ten',
  l_hold: 'Hold to save', l_isIn: '{x} is in',
  // player
  p_spot: 'Marked',
  // fan page
  fan_more: 'More tests', fan_won: '{x} won.', fan_see: 'See the crowd',
  fan_leads: '{x} leads.', fan_leadsYou: '{x} leads, as you said.', fan_leadsNot: '{x} leads. You said {y}.', fan_of: '{a} of {b}', fan_prev: 'Previous question', fan_next: 'Next question',
  fan_friends: '{a} of {b} fans came through a friend.', fan_brought: 'brought {n}',
  fan_endHear: 'Listen to the end and your answer counts more.', fan_endSee: 'Watch to the end and your answer counts more.', fan_endTime: 'Take your time and your answer counts more.',
  fan_makers: 'Who listens best', fan_makersSub: 'They hear everything to the end and say why.',
  // projector and host
  p_views: 'How to read it', h_three: 'Pick exactly three acts for every option, and no two options alike.', h_handed: 'Rewards handed over: {n}.', h_done: 'Already handed over.', h_saved: 'Saved.', h_remove: 'Remove',
  h_short: 'Too short. One second at least.', h_test: 'Test', h_file: 'File', h_act3: 'Three acts', h_name: 'Name', h_neither: 'Neither. Fans can always say that both need work.', h_all: 'Show all', h_choose: 'Choose…', h_noIdea: 'No idea this time. Ask again', h_verdict: 'Verdict', h_night: 'The night in 20 seconds',
  w_spot: 'Where do they look first?', w_acts: 'Which acts bring the most fans?', w_whoQ: 'Who likes it?', w_trustQ: 'Can we believe it?', w_spreadQ: 'Who brought whom?', w_earsQ: 'Who knew first?', w_nextQ: 'What do we do now?',
  w_now: 'Now', w_of: '{a} of {b}', w_before: 'Question before', w_after: 'Question after', w_chose: 'chose', w_ten: 'This fills in after the first 10 fans.', w_hear: 'Hear second {x}', w_see: 'See second {x}',
  w_plan: 'Let AI plan the next test',
  // chat
  askSpot: 'What do they see first?', askPlan: 'Sum up all the questions.', askLead: 'Who is winning?', askWon: 'Who won?', askTrust: 'Can we trust this result?', askDo: 'What should we do now?', askBring: 'Who brings the most friends?',
  askBig: 'Make it large', askSmall: 'Make it small', askMean: 'What this means for you:', askBut: 'Among fans who {w}, {a} leads, not {b}.', askSimple: 'Explain simpler', askClaude: 'Written by Claude, an AI',
  // real names and YouTube: the player
  y_press: 'Press play on the video.', y_tap: 'Tap here when it grabs you.', y_marked: 'Marked at {x} s', y_paused: 'Paused. Tap here to go on.', y_pick: 'Now pick one.', y_credit: 'Video: {x} · YouTube',
  y_noTube: 'YouTube will not play this one here.', y_openTube: 'Open it on YouTube',
  // acts and line-ups
  y_test: 'Not an announcement. A test of who fans want.', y_all: 'All', y_int: 'International', y_ro: 'Romanian', y_hear: 'Listen to {x}', y_picked: 'Picked ✓', y_four: 'Three at most. Tap one to let it go.',
  y_sets: 'See the line-ups · {n} of 3', y_here: '{n} of your {m} are here', y_here1: '1 of your {m} is here', y_hereOnly: 'Your pick is here',
  // cards, the fan's honest line, photos, home
  y_photos: 'Photos: credits', y_home: 'Fans tell you what works before you spend. Open a room.',
  // the wall: the honest line and the way to real people
  y_sim1: 'simulated fan', y_sims: 'simulated fans',
  y_empty: '0 fans. Scan to be the first.', y_scan: 'Scan. Play it on your phone.', y_own: 'Test your own video',
  // the wall: the second that grabs, and the verdict in rooms with real names
  y_replay: 'Play that second',
  // the host form with a link
  y_link: 'A YouTube link', y_paste: 'Paste the YouTube link', y_pasteNote: 'It plays from YouTube. Nothing is copied. Unlisted links work, private ones do not.', y_from: 'Starts at second', y_useNow: 'Use where the video is now',
  y_long: 'Length', y_playPart: 'Play the section', y_plays: '✓ Plays here. {a} to {b}.', y_notLink: 'That is not a YouTube video link.', y_noVideo: 'YouTube does not find this video, or it is private. Check the link.',
  y_refused: 'The owner does not allow this video to play outside YouTube. Try another one.', y_earlier: 'Choose an earlier start.', y_playFirst: 'Play every section once, then put it live.', y_change: 'Change the section',
  y_ownQ: 'Which video would you watch to the end?', y_ownC: 'Two videos. Fans mark the second that grabs them.', y_ownK: 'most picks in this room',
  // the report
  y_copy: 'Copy the summary', y_copied: 'Copied', y_sum: '{q} {x} leads with {p}%.', y_sumAt: 'Second {s} grabs most.',
}

const baseRo: typeof base = {
  headline: 'Dă spoiler la următorul hit.',
  yourCall: 'Spoilerul tău',
  close: 'Închide',
  guess: 'Cât la sută din public alege ca tine?',
  copied: 'Link copiat', copyThis: 'Copiază linkul',
  scanMe: 'Cod pentru un singur prieten',
  want_music: 'Ai asculta din nou?', want_film: 'Ai vrea să-l vezi?',
  back: 'Înapoi la întrebări',
  invitedPlain: '{h} te-a invitat. Crezi că știi mai bine?',
  friends: 'Prieteni aduși de tine: {n}',
  noFriends: 'Încă n-ai adus pe nimeni. Când un prieten scanează codul, ascultă și dă un spoiler, primești 200 Puls.',
  open: 'În joc',
  satOut: 'La asta n-ai participat.',
  firsts: 'Primii care au știut',
  reconnecting: 'Se reconectează…', loading: 'Îți alegem un nume…',
  errNet: 'Serverul nu răspunde. Apasă din nou, alegerea se trimite o singură dată.', errLimit: 'Camera a atins limita de azi. Revino mâine.',
  errClosed: 'Întrebarea tocmai s-a închis.', errFull: 'Camera e plină.', retry: 'Mai încearcă',
  newRound: 'Rundă nouă.', startAgain: 'Ia-o de la capăt',
  unknown: 'Nu e nimic aici. Scanează codul din nou.', bot: 'Ești om?', botSub: 'Verificarea nu s-a terminat. Dezactivează blocarea reclamelor pe pagina asta sau deschide-o în alt browser.',
  scan: 'Scanează. Dă spoiler.',
  k_fans: 'Fani', k_each: 'Prieteni aduși de un fan', k_wants: 'Vor mai mult', k_sleeper: 'Cea mai mare surpriză',
  live: 'Live', joined: 'a intrat',
  backingRow: 'Câți au ales', sleeper: 'Surpriza',
  waiting: 'Așteptăm primul spoiler.', treeEmpty: 'Încă nimeni. Scanează codul.', tree: 'Cine pe cine a adus', alone: 'Au venit singuri', more: 'încă {n}',
  patient: 'Campion la invitații', spreaders: 'Campioni la invitații', s_direct: 'Invitați', s_reach: 'Total', s_score: 'Cât au jucat prietenii',
  noSpread: 'Nicio invitație încă.', ears: 'Urechea de aur', e_off: 'Abatere (0 = perfect)', e_score: 'Scor', earsLater: 'Apare după ce se închide prima întrebare.', bigQr: 'Codul pe tot ecranul',
  brief: 'Ce faci acum', b_again: 'Altă idee', plain: 'Înapoi la textul live', polishing: 'Se citesc răspunsurile…',
  pin: 'PIN',
  run: 'Pornește un public simulat', runNote: '15 fani simulați intră și aleg în 6 secunde.',
  addNote: 'Apare imediat pe toate telefoanele.',
  reset: 'Resetează camera', size: 'Mărimea camerei',
  size_s: 'Masă, până la 30', size_m: 'Sală, până la 100', size_l: 'Scenă, peste 100', failed: 'N-a mers. Mai încearcă.',
  f_vertical: 'Domeniu', f_question: 'Întrebare', f_context: 'Contextul, într-o propoziție', f_criterion: 'După ce se decide', f_name: 'Varianta {l}', f_note: 'Descriere scurtă',
  f_ro: 'În română (opțional)', publish: 'Publică',
  music: 'Muzică', film: 'Film', festival: 'Festival',
  pickRoom: 'Alege o cameră.', allRooms: 'Toate camerele', openRoom: 'Deschide camera {x}',
  t_festival: 'Festival', t_label: 'Casă de discuri', t_studio: 'Studio de film', t_talent: 'Agenție de talente',
  sealed: 'Ascuns', spoiled: 'Dezvăluit', winner: 'Câștigător',
  liveLoading: 'Se încarcă cifrele live…', heads: 'Fanii și ce cred ei',
  dossier: 'Raport', printDossier: 'Tipărește raportul', declassified: 'Generat pe {d}',
  d_early: 'Cine a știut primul', d_spread: 'Cine a adus publicul',
  slip: 'Spoilerul nr. {n}', showAll: 'Vezi tot rezultatul', showLess: 'Arată mai puțin', firstAt: 'Prima alegere la',
  ticker: 'Chiar acum', leads: 'Conduce',
  codeOld: 'Codul a expirat.', codeOldSub: 'Pe ecran apare unul nou la fiecare 15 secunde. Scanează din nou.',
  codeUsed: 'Cod deja folosit.', codeUsedSub: 'Fiecare invitație merge o singură dată. Cere-i prietenului una nouă.',
  needCode: 'Scanează codul ca să intri.', needCodeSub: 'Îndreaptă telefonul spre codul de pe ecranul mare.', pinForCode: 'Arată codul',
  rename: 'Schimbă numele', save: 'Salvează', nameHint: 'O poreclă, nu numele tău real.',
  nameBad: 'Numele ăsta nu merge. Folosește între 2 și 16 litere sau cifre.', nameTaken: 'Îl folosește deja cineva de aici.', nameWait: 'Ai schimbat numele de prea multe ori. Deocamdată rămâi cu ăsta.',
  unname: 'Înlocuiește numele unui fan', unnameWho: 'Numele actual', noFan: 'Nimeni de aici nu are numele ăsta.',
  askSend: 'Trimite', askStop: 'Oprește',
  s_forecast: 'Cine conduce și cât de sigur e publicul?',
  s_how: 'Cum funcționează jocul?', s_later: 'Ce o să-mi poți spune?',
  askLive: 'Din cifrele live ale camerei · {t}', askGame: 'Cum funcționează SPOILER', askGeneral: 'Cunoștințe generale, nu date din camera asta', askPlain: 'Rezumat simplu, fără AI',
  askCopy: 'Copiază', askCopied: 'Copiat', askStopped: 'Oprit.', askLatest: 'Ultimul răspuns',
  askLost: 'S-a întrerupt conexiunea. Răspunsul e incomplet.', askDown: 'AI-ul nu răspunde acum. Graficele rămân live.',
  askAnswering: 'Se scrie răspunsul…', askMore: 'Mai poți întreba', askMoreN: 'Alte {n} întrebări propuse',
  // tests, Pulse, levels, rewards
  p_pulse: 'Puls', p_seg: 'Două întrebări scurte despre tine.', p_skip: 'Sari peste', p_listen: 'Ascultă · {n} piese · {s} s', p_watch: 'Vezi · {n} clipuri · {s} s',
  p_look: 'Vezi · {n} afișe', p_acts: 'Alege-ți artiștii',
  p_locked: 'Se deblochează de la nivelul Vânător de trenduri.', p_unlock: 'Deblochează cu 100 Puls', p_tapHook: 'Apasă când te prinde.', p_tapPoster: 'Apasă pe ce vezi mai întâi.',
  p_mark: 'Marchează momentul', p_pick: 'Aleg', p_ai: 'Imagine făcută cu AI', p_marked: 'Marcat la secunda {x}', p_pause: 'Pauză', p_play: 'Pornește', p_heard: 'ascultat', p_earnAll: 'Ascultă-le pe toate trei și primești 20 Puls',
  p_earnSee: 'Vezi-le pe toate și primești 20 Puls', p_earned: '+{n} Puls', p_noLoad: 'Clipul nu s-a încărcat.', p_gate: 'Pentru cine ai veni?',
  p_three: 'Alege cel mult trei.', p_lineups: 'Vezi line-up-urile', p_why: 'De ce ai ales asta?', p_change: 'Ce ai schimba?', p_yes: 'Da',
  p_no: 'Nu', p_youCrowd: 'Tu și publicul', p_youAt: 'Tu: {a} s. Publicul: {b} s.', p_yourActs: 'Artiștii tăi apar în {n} din cele 3 line-up-uri.',
  p_nextDetail: 'Răspunsuri complete până la {x}: încă {n}.',
  p_nextDaily: 'Fă provocarea zilei ca să ajungi la {x}.', p_nextHit: 'Ghicește devreme un câștigător ca să ajungi la {x}.', p_top: 'Ești la cel mai înalt nivel.', p_level: 'Nivel',
  p_quality: 'Calitate',
  p_fSPEED: 'A răspuns prea repede', p_fSKIP: 'Nu a ascultat',
  p_fSAME: 'Mereu același răspuns', p_fHEDGE: 'A ales toate variantele', p_fODD: 'Comportament suspect', p_fOUT: 'Scos de organizator',
  p_daily: 'Provocarea zilei',
  p_dDone: 'Gata pe azi. +75 Puls.', p_dDay: 'Ziua {n}', p_rewards: 'Recompense',
  p_from: 'De la {x}', p_gone: 'Epuizată', p_show: 'Arată-i organizatorului codul.', p_received: '✓ Primită', p_adult: 'Am cel puțin 18 ani',
  p_notYet: 'Încă nu',
  p_impact: 'Verdict pentru {x}: {v}. Ești printre cei {n} care au zis așa.',
  p_impactNo: 'Verdict pentru {x}: {v}. Tu ai zis {y}.', p_v_invest: 'INVESTEȘTE', p_v_rework: 'REFĂ', p_v_drop: 'RENUNȚĂ', p_v_wait: 'PREA DEVREME',
  p_vForecast: 'Prognoză', p_vMoments: 'Momente', p_vAudience: 'Public', p_vReach: 'Acoperire',
  p_trusted: 'Fani de încredere', p_trustedN: '{a} din {b} de încredere', p_allFans: 'Toți fanii', p_jokers: 'Fără glumeți: {x} {a}, {y} {b}.', p_segAge: 'Vârstă', p_segType: 'Obiceiuri',
  p_other: 'Alții', p_differs: 'Diferă', p_own: 'Alegerea publicului', p_makers: 'Cine ascultă cel mai bine', p_thanks: 'Mulțumim', p_wMarks: 'Așteptăm primele marcaje.',
  p_wGroups: 'Un grup apare după ce are 10 fani.', p_wReach: 'Apare după primii 10 fani.', p_wMakers: 'Apare după primul test ascultat complet.',
  p_what: 'Ce se testează', p_k_plain: 'Doar întrebare', p_k_hook: 'Piese', p_k_teaser: 'Clipuri', p_k_poster: 'Afișe', p_k_duel: 'Două variante', p_k_lineup: 'Line-up', brand: 'Brand',
  want_brand: 'Vrei să afli mai mult?', p_material: 'Material', p_upload: 'Încarcă un fișier…', p_mayUse: 'Am dreptul să folosesc acest fișier', p_early: 'Doar de la nivelul Vânător de trenduri',
  p_act: 'Artist', p_tag: 'Descriere', p_addAct: 'Adaugă un artist', p_code: 'Cod', p_hand: 'Predă', p_noCode: 'Codul nu există.',
  p_noCodes: 'Niciun cod încă.', p_cost: 'Cost în Puls', p_fromLevel: 'De la nivelul', p_stock: 'Stoc', p_18: '18+', p_addReward: 'Adaugă o recompensă', p_dOn: 'Pornită',
  p_dAuto: 'Se schimbă singură în fiecare zi', p_dCount: 'Azi au făcut-o: {n}.',
  p_tests: 'Teste', p_leave: 'Scoate', p_count: 'Include din nou', p_noTakes: 'Încă n-a făcut nimeni niciun test.', p_s1: 'Ce facem mai departe?',
  p_s3: 'Ce secundă prinde?', p_s4: 'Cui îi place cel mai mult?', p_s5: 'Ce line-up atrage cei mai mulți fani?',
  e_LOCKED: 'Se deblochează de la nivelul Vânător de trenduri.', e_SHORT_PULSE: 'N-ai destul Puls.', e_LOW_LEVEL: 'Încă nu ești la nivelul ăsta.', e_SOLD_OUT: 'S-a epuizat.',
  e_LOW_QUALITY: 'Întâi trebuie să-ți crească nota de calitate.', e_HAVE_IT: 'O ai deja.', e_BIG_FILE: 'Fișierul e prea mare. Audio 6 MB, imagini 3 MB, video 15 MB.', e_BAD_FILE: 'Tipul ăsta de fișier nu e acceptat.',
  e_NO_SPACE: 'Nu mai e loc în cameră. Resetează sau scoate un test.', e_NO_RIGHTS: 'Bifează întâi căsuța.', e_PLAY: 'iPhone-urile nu pot reda fișierul ăsta. Folosește MP3, M4A sau MP4.',
  // living screens
  l_explain: 'Explică graficul', l_jump: 'De ce a sărit aici?',
  l_here: 'Ce s-a întâmplat aici?', l_leftOut: 'Cine a fost scos de aici?',
  l_second: 'Ce se întâmplă în secunda asta?', l_group: 'De ce răspunde altfel grupul ăsta?', l_actAdds: 'Ce aduce artistul ăsta?', l_brought: 'Pe cine a adus?', l_gotHere: 'Cum a ajuns aici?',
  l_lone: 'Singur împotriva tuturor', l_early: 'Devreme', l_with: 'Cu majoritatea', l_late: 'Târziu', l_first10: 'Primii zece',
  l_hold: 'Ține apăsat ca să salvezi', l_isIn: '{x} a intrat',
  // player
  p_spot: 'Marcat',
  // fan page
  fan_more: 'Alte teste', fan_won: 'A câștigat {x}.', fan_see: 'Vezi publicul',
  fan_leads: '{x} conduce.', fan_leadsYou: '{x} conduce, așa cum ai zis.', fan_leadsNot: '{x} conduce. Tu ai zis {y}.', fan_of: '{a} din {b}', fan_prev: 'Întrebarea anterioară', fan_next: 'Întrebarea următoare',
  fan_friends: 'Aduși de un prieten: {a} din {b}.', fan_brought: 'a adus {n}',
  fan_endHear: 'Dacă asculți până la capăt, răspunsul tău contează mai mult.', fan_endSee: 'Dacă te uiți până la capăt, răspunsul tău contează mai mult.', fan_endTime: 'Dacă nu te grăbești, răspunsul tău contează mai mult.',
  fan_makers: 'Cine ascultă cel mai bine', fan_makersSub: 'Ei ascultă tot, până la capăt, și spun de ce.',
  // projector and host
  p_views: 'Cum o citești', h_three: 'Alege exact trei artiști pentru fiecare variantă. Variantele trebuie să fie diferite.', h_handed: 'Recompense predate: {n}.', h_done: 'A fost deja predată.', h_saved: 'Salvat.', h_remove: 'Scoate',
  h_short: 'Prea scurt. Cel puțin o secundă.', h_test: 'Test', h_file: 'Fișier', h_act3: 'Trei artiști', h_name: 'Nume', h_neither: 'Niciuna. Fanii pot spune oricând că niciuna nu e gata.', h_all: 'Arată toți', h_choose: 'Alege…', h_noIdea: 'Nicio idee acum. Mai întreabă o dată.', h_verdict: 'Verdict', h_night: 'Seara în 20 de secunde',
  w_spot: 'Unde se uită întâi?', w_acts: 'Ce artiști atrag cei mai mulți fani?', w_whoQ: 'Cui îi place?', w_trustQ: 'Cât de sigur e rezultatul?', w_spreadQ: 'Cine pe cine a adus?', w_earsQ: 'Cine a știut primul?', w_nextQ: 'Ce facem acum?',
  w_now: 'Acum', w_of: '{a} din {b}', w_before: 'Întrebarea anterioară', w_after: 'Întrebarea următoare', w_chose: 'a ales', w_ten: 'Apare după primii 10 fani.', w_hear: 'Ascultă secunda {x}', w_see: 'Vezi secunda {x}',
  w_plan: 'Cere-i AI-ului un plan',
  // chat
  askSpot: 'Ce se vede întâi?', askPlan: 'Rezumă-mi toate întrebările.', askLead: 'Cine câștigă?', askWon: 'Cine a câștigat?', askTrust: 'Cât de sigur e rezultatul?', askDo: 'Ce facem acum?', askBring: 'Cine aduce cei mai mulți prieteni?',
  askBig: 'Mărește', askSmall: 'Micșorează', askMean: 'Ce înseamnă pentru tine:', askBut: 'Dintre fanii care {w}, cei mai mulți aleg {a}, nu {b}.', askSimple: 'Explică mai simplu', askClaude: 'Scris de Claude, un AI',
  // real names and YouTube: the player
  y_press: 'Dă play la clip.', y_tap: 'Apasă aici când te prinde.', y_marked: 'Marcat la {x} s', y_paused: 'Pauză. Apasă aici ca să continui.', y_pick: 'Acum alege una.', y_credit: 'Video: {x} · YouTube',
  y_noTube: 'Clipul ăsta nu merge aici.', y_openTube: 'Deschide-l pe YouTube',
  // acts and line-ups
  y_test: 'Nu e un anunț, ci un test: pe cine vor fanii.', y_all: 'Toți', y_int: 'Internaționali', y_ro: 'Români', y_hear: 'Ascultă {x}', y_picked: 'Pe lista ta ✓', y_four: 'Cel mult trei. Apasă pe unul ca să-l scoți.',
  y_sets: 'Vezi line-up-urile · {n} din 3', y_here: '{n} din cei {m} ai tăi sunt aici', y_here1: '1 din cei {m} ai tăi e aici', y_hereOnly: 'Alegerea ta e aici',
  // cards, the fan's honest line, photos, home
  y_photos: 'Sursele fotografiilor', y_home: 'Fanii îți spun ce merge, înainte să cheltuiești banii. Alege o cameră.',
  // the wall: the honest line and the way to real people
  y_sim1: 'fan simulat', y_sims: 'fani simulați',
  y_empty: '0 fani. Scanează și fii primul.', y_scan: 'Scanează. Joacă pe telefon.', y_own: 'Testează-ți clipul',
  // the wall: the second that grabs, and the verdict in rooms with real names
  y_replay: 'Redă secunda asta',
  // the host form with a link
  y_link: 'Un link de YouTube', y_paste: 'Lipește linkul de YouTube', y_pasteNote: 'Se redă de pe YouTube. Nu copiem nimic. Linkurile nelistate merg, cele private nu.', y_from: 'Începe la secunda',
  y_useNow: 'Folosește secunda la care e clipul acum', y_long: 'Durată', y_playPart: 'Redă fragmentul', y_plays: '✓ Se redă aici. {a} – {b}.', y_notLink: 'Linkul ăsta nu e de pe YouTube.',
  y_noVideo: 'YouTube nu găsește clipul sau clipul e privat. Verifică linkul.', y_refused: 'Proprietarul nu lasă clipul să meargă pe alte site-uri. Încearcă altul.', y_earlier: 'Alege un început mai devreme.',
  y_playFirst: 'Redă fiecare fragment o dată, apoi publică întrebarea.', y_change: 'Schimbă fragmentul',
  y_ownQ: 'La care clip te uiți până la capăt?', y_ownC: 'Două clipuri. Fanii marchează secunda care îi prinde.', y_ownK: 'numărul de alegeri din camera asta',
  // the report
  y_copy: 'Copiază rezumatul', y_copied: 'Copiat', y_sum: '{q} Conduce {x}, cu {p}%.', y_sumAt: 'Cel mai mult prinde secunda {s}.',
}

/** src/i18n/*.ts: the admin shell (a), its question pages (b), the company boards (c), the assistant (d), the fan side (e). */
const en = { ...base, ...a.en, ...b.en, ...c.en, ...d.en, ...e.en }
const ro: typeof en = { ...baseRo, ...a.ro, ...b.ro, ...c.ro, ...d.ro, ...e.ro }
export type Key = keyof typeof en
export const dict = { en, ro }

export interface I18n {
  lang: Lang
  setLang: (l: Lang) => void
  t: (k: Key, vars?: Record<string, string | number>) => string
  num: (n: number) => string
  num2: (n: number, digits?: number) => string
}
export const makeI18n = (lang: Lang, setLang: (l: Lang) => void): I18n => ({
  lang, setLang,
  t: (k, vars) => dict[lang][k].replace(/\{(\w+)\}/g, (_, v) => String(vars?.[v] ?? '')),
  num: n => Math.round(n).toLocaleString(lang === 'ro' ? 'ro-RO' : 'en-US', { useGrouping: 'always' } as Intl.NumberFormatOptions),
  num2: (n, digits = 2) => n.toLocaleString(lang === 'ro' ? 'ro-RO' : 'en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits }),
})
export const I18nContext = createContext<I18n>(null!)
export const useI18n = () => useContext(I18nContext)
