// The admin shell: sign-in, Today, Tests, Fans, Room. Both languages always carry the same keys; a new key here wins over an old one in ../i18n.ts.
const en = {
  home_admin: 'Admin panel', host: 'Admin panel', hostTitle: 'Admin panel', hostRoom: 'Which panel is yours?', hostRoomSub: 'Pick your company. Then type the PIN.',
  nav_today: 'Today', nav_tests: 'Tests', nav_fans: 'Fans', nav_room: 'Room', nav_ai: 'Assistant', nav_screen: 'Big screen', nav_out: 'Sign out', nav_places: 'Pages', nav_back: 'Back to the panel', nav_home: 'All companies',
  in_title: 'Admin panel', in_pin: 'PIN', in_go: 'Come in', in_wrong: 'Wrong PIN. Try again.',
  in_line_global: "Welcome! Your PIN, please, and we'll start the music.", in_line_beachplease: 'Got you, boss!', in_no_beachplease: "That's not the PIN, boss!", in_line_nibiru: "Hi! Type the PIN and we're in.", in_line_vidra: 'Hello! Your PIN, please, and the film starts.', in_line_wbt: 'Welcome! Just the PIN left.',
  td_h1: 'What to decide today', td_sub: '{a}, {n} ready to decide', td_open1: 'test open', td_open: 'tests open', td_now: 'Decide now', td_wait: 'Still collecting', td_need: 'needs {x}', td_more1: 'more fan', td_more: 'more fans',
  td_room: 'The room in three numbers', td_fans: 'Fans', td_answers: 'Answers', td_friends: 'Brought by a friend', td_each: '{n} friends each', td_closed: 'Closed', td_none: 'No tests yet', td_noneSub: 'Add the first one. It goes live on every phone at once.',
  td_won: 'won',
  t_new: 'New test', t_all: 'All tests', t_gone: 'This test is no longer here.', t_own: 'Two videos of yours', t_full: 'Any test', t_which: 'What kind of test',
  d_room: '{n}, {s} simulated', d_fan1: 'fan', d_fans: 'fans',
  fa_h1: 'Who answers', fa_sub: 'A fan who listens to the end counts in full.', fa_quality: 'Quality of the answers', fa_friends: 'Who brought friends', fa_friendsSub: '{a} of {b} came through a friend.', fa_first: 'Who knew first', fa_makers: 'Who listens best', fa_claims: 'To hand out', fa_reach: 'friends', fa_firstSub: 'They chose the winner early. The number is its share of the votes at that moment.', fa_rename: 'A name that should not be there?',
  r_h1: 'Your room', r_code: 'Room code', r_codeSub: 'Fans scan it and play on their phone.', r_copy: 'Copy the link', r_daily: "Today's challenge", r_rewards: 'Rewards', r_report: 'Report', r_reportSub: 'Every question on paper: the decision, the votes and who the fans are.', r_reportGo: 'Open the report',
  r_danger: 'Careful', r_clear: 'Clear the simulated fans', r_clearSub: '{x} leave. Your tests stay.', r_clearReal: 'The {x} who are real leave too: the count starts at zero.', r_sure: 'Press again to clear', r_clearNone: 'There are no simulated fans here.', r_sim: 'Add 15 simulated fans', r_simSub: 'They answer within seconds.',
  r_reset: 'Reset the room', r_resetSub: 'Deletes every fan, every answer and every test you added. This cannot be undone.', r_type: 'Type {x}', r_crowd: 'Fill it again with simulated fans', r_done: 'Done.', r_panel: 'This panel', r_photo: 'Sign-in portrait made from a photo of {x}:',
}
const ro: typeof en = {
  home_admin: 'Panou admin', host: 'Panou admin', hostTitle: 'Panou admin', hostRoom: 'Care e panoul tău?', hostRoomSub: 'Alege compania. Apoi scrie PIN-ul.',
  nav_today: 'Azi', nav_tests: 'Teste', nav_fans: 'Fani', nav_room: 'Cameră', nav_ai: 'Asistent', nav_screen: 'Ecran mare', nav_out: 'Ieși din cont', nav_places: 'Pagini', nav_back: 'Înapoi la panou', nav_home: 'Toate companiile',
  in_title: 'Panou admin', in_pin: 'PIN', in_go: 'Intră', in_wrong: 'PIN greșit. Mai încearcă.',
  in_line_global: 'Bine ai venit! PIN-ul, te rog, și dăm drumul la muzică.', in_line_beachplease: 'Te-am prins, șefule!', in_no_beachplease: 'Nu-i ăsta PIN-ul, șefule!', in_line_nibiru: 'Salut! Scrie PIN-ul și intrăm.', in_line_vidra: 'Bună! PIN-ul, te rog, și începe filmul.', in_line_wbt: 'Bine ai venit! Mai e doar PIN-ul.',
  td_h1: 'Ce decizi azi', td_sub: '{a}, {n} gata de decizie', td_open1: 'test deschis', td_open: 'teste deschise', td_now: 'De decis acum', td_wait: 'Încă se strâng voturi', td_need: 'mai trebuie {x}', td_more1: 'fan', td_more: 'fani',
  td_room: 'Camera în trei cifre', td_fans: 'Fani', td_answers: 'Răspunsuri', td_friends: 'Aduși de un prieten', td_each: 'în medie, un fan aduce {n}', td_closed: 'Încheiate', td_none: 'Încă niciun test', td_noneSub: 'Adaugă-l pe primul. Apare imediat pe toate telefoanele.',
  td_won: 'a câștigat',
  t_new: 'Test nou', t_all: 'Toate testele', t_gone: 'Testul ăsta nu mai există.', t_own: 'Două clipuri de-ale tale', t_full: 'Orice test', t_which: 'Ce fel de test',
  d_room: '{n}, simulați: {s}', d_fan1: 'fan', d_fans: 'fani',
  fa_h1: 'Cine răspunde', fa_sub: 'Un fan care ascultă până la capăt contează întreg.', fa_quality: 'Calitatea răspunsurilor', fa_friends: 'Cine a adus prieteni', fa_friendsSub: 'Veniți printr-un prieten: {a} din {b}.', fa_first: 'Cine a știut primul', fa_makers: 'Cine ascultă cel mai bine', fa_claims: 'De predat', fa_reach: 'prieteni', fa_firstSub: 'Au ales din timp varianta care a câștigat. Cifra: cât avea din voturi atunci.', fa_rename: 'Un nume care n-are ce căuta aici?',
  r_h1: 'Camera ta', r_code: 'Codul camerei', r_codeSub: 'Fanii îl scanează și joacă pe telefon.', r_copy: 'Copiază linkul', r_daily: 'Provocarea zilei', r_rewards: 'Recompense', r_report: 'Raport', r_reportSub: 'Fiecare întrebare pe hârtie: decizia, voturile și cine sunt fanii.', r_reportGo: 'Deschide raportul',
  r_danger: 'Atenție', r_clear: 'Șterge fanii simulați', r_clearSub: 'Pleacă {x}. Testele tale rămân.', r_clearReal: 'Pleacă și cei reali ({x}). Totul o ia de la zero.', r_sure: 'Apasă încă o dată', r_clearNone: 'Nu sunt fani simulați aici.', r_sim: 'Adaugă 15 fani simulați', r_simSub: 'Răspund în câteva secunde.',
  r_reset: 'Resetează camera', r_resetSub: 'Dispar toți fanii, toate răspunsurile și toate testele adăugate de tine. Nu există cale înapoi.', r_type: 'Scrie {x}', r_crowd: 'Umple-o din nou cu fani simulați', r_done: 'Gata.', r_panel: 'Panoul ăsta', r_photo: 'Portretul de la intrare e făcut după o fotografie cu {x}:',
}
export default { en, ro }
