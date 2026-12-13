// The admin panel: sign-in, the menu and the pages behind it. Both languages always carry the same keys; a new key here wins over an old one in ../i18n.ts.
const en = {
  host: 'Admin panel', hostRoom: 'Which panel is yours?', hostRoomSub: 'Pick your company. Then type the PIN.',
  nav_tests: 'Tests', nav_fans: 'Fans', nav_ai: 'Assistant', nav_screen: 'Big screen', nav_out: 'Sign out', nav_places: 'Pages', nav_back: 'Back to the panel', nav_home: 'All companies',
  in_title: 'Admin panel', in_pin: 'PIN', in_go: 'Come in', in_wrong: 'Wrong PIN. Try again.',
  in_line_global: "Welcome! Your PIN, please, and we'll start the music.", in_line_beachplease: 'Got you, boss!', in_no_beachplease: "That's not the PIN, boss!", in_line_nibiru: "Hi! Type the PIN and we're in.", in_line_vidra: 'Hello! Your PIN, please, and the film starts.', in_line_wbt: 'Welcome! Just the PIN left.',

  t_new: 'New test', t_all: 'All tests', t_gone: 'This test is no longer here.', t_own: 'Two videos of yours', t_full: 'Any test', t_none: 'No votes yet', f_both: 'Write the Romanian texts too',
  d_room: '{n}, {s} simulated', d_fan1: 'fan', d_fans: 'fans',
  fa_h1: 'Which answers count?', fa_sub: 'A fan who listens to the end counts in full.', fa_t1: 'Answers', fa_t2: 'Friends', fa_t3: 'First', fa_t4: 'Listeners', fa_best: 'Who listens best?', fa_bestSub: 'Every test heard to the end earns Pulse.', fa_friendsSub: '{a} of {b} came through a friend.', fa_reach: 'friends', fa_rename: 'A name that should not be there?',
  m_menu: 'Menu', m_rewards: 'Rewards and daily challenge', m_hand: 'What do you hand out?', m_handTab: 'To hand out', m_shelf: 'What can fans get?', m_real: 'Clear the simulated fans',
  r_code: 'Room code', r_codeSub: 'Fans scan it and play on their phone.', r_copy: 'Copy the link', r_daily: "Today's challenge", r_rewards: 'Rewards', r_report: 'Report',
  r_clearSub: '{x} leave. Your open tests stay.', r_clearReal: 'The {x} who are real leave too: the count starts at zero.', r_sure: 'Press again to clear', r_clearNone: 'There are no simulated fans here.', r_sim: 'Add 15 simulated fans',
  r_reset: 'Reset the room', r_resetSub: 'Deletes every fan, every answer and every test you added. This cannot be undone.', r_type: 'Type {x}', r_crowd: 'Fill it again with simulated fans', r_done: 'Done.', r_photo: 'Sign-in portrait made from a photo of {x}:',
}
const ro: typeof en = {
  host: 'Panou admin', hostRoom: 'Care e panoul tău?', hostRoomSub: 'Alege compania. Apoi scrie PIN-ul.',
  nav_tests: 'Teste', nav_fans: 'Fani', nav_ai: 'Asistent', nav_screen: 'Ecran mare', nav_out: 'Ieși din cont', nav_places: 'Pagini', nav_back: 'Înapoi la panou', nav_home: 'Toate companiile',
  in_title: 'Panou admin', in_pin: 'PIN', in_go: 'Intră', in_wrong: 'PIN greșit. Mai încearcă.',
  in_line_global: 'Bine ai venit! PIN-ul, te rog, și dăm drumul la muzică.', in_line_beachplease: 'Te-am prins, șefule!', in_no_beachplease: 'Nu-i ăsta PIN-ul, șefule!', in_line_nibiru: 'Salut! Scrie PIN-ul și intrăm.', in_line_vidra: 'Bună! PIN-ul, te rog, și începe filmul.', in_line_wbt: 'Bine ai venit! Mai e doar PIN-ul.',

  t_new: 'Test nou', t_all: 'Toate testele', t_gone: 'Testul ăsta nu mai există.', t_own: 'Două clipuri de-ale tale', t_full: 'Orice test', t_none: 'Încă niciun vot', f_both: 'Scriu și textele în română',
  d_room: '{n}, simulați: {s}', d_fan1: 'fan', d_fans: 'fani',
  fa_h1: 'Ce răspunsuri contează?', fa_sub: 'Un fan care ascultă până la capăt contează întreg.', fa_t1: 'Răspunsuri', fa_t2: 'Prieteni', fa_t3: 'Primii', fa_t4: 'Ascultători', fa_best: 'Cine ascultă cel mai bine?', fa_bestSub: 'Fiecare test ascultat până la capăt aduce Puls.', fa_friendsSub: 'Veniți printr-un prieten: {a} din {b}.', fa_reach: 'prieteni', fa_rename: 'Un nume care n-are ce căuta aici?',
  m_menu: 'Meniu', m_rewards: 'Recompense și provocarea zilei', m_hand: 'Ce ai de predat?', m_handTab: 'De predat', m_shelf: 'Ce pot lua fanii?', m_real: 'Șterge fanii simulați',
  r_code: 'Codul camerei', r_codeSub: 'Fanii îl scanează și joacă pe telefon.', r_copy: 'Copiază linkul', r_daily: 'Provocarea zilei', r_rewards: 'Recompense', r_report: 'Raport',
  r_clearSub: 'Pleacă {x}. Testele deschise rămân.', r_clearReal: 'Pleacă și cei reali ({x}). Totul o ia de la zero.', r_sure: 'Apasă încă o dată', r_clearNone: 'Nu sunt fani simulați aici.', r_sim: 'Adaugă 15 fani simulați',
  r_reset: 'Resetează camera', r_resetSub: 'Dispar toți fanii, toate răspunsurile și toate testele adăugate de tine. Nu există cale înapoi.', r_type: 'Scrie {x}', r_crowd: 'Umple-o din nou cu fani simulați', r_done: 'Gata.', r_photo: 'Portretul de la intrare e făcut după o fotografie cu {x}:',
}
export default { en, ro }
