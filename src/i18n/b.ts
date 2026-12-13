// The question page, the decision panel and the charts. Both languages always carry the same keys; a new key here wins over an old one in ../i18n.ts.
const en = {
  // verdict stamps and the decision panel
  d_title: 'Decision', d_invest: 'Invest', d_rework: 'Rework', d_drop: 'Drop', d_wait: 'Too early', d_won: 'Winner', d_all3: 'All three', d_both: 'Both',
  d_line: '{n} fans voted, {s} simulated', d_line0: '{n} fans voted', d_line1: '1 fan voted', d_line1s: '1 fan voted, simulated', d_lineNone: 'No votes yet',
  d_votes: 'Final votes', d_votesNow: 'Votes so far', d_counted: 'Bars: fans who {did}. The thin mark: everybody.',
  d_hold: '{n} more fans for {x} would turn it.', d_hold1: 'One more fan for {x} would turn it.', d_holdN: '{n} more fans for neither would turn it.', d_holdN1: 'One more fan for neither would turn it.',
  d_close: 'Close and announce', d_rematch: 'Rematch of the two leaders',
  d_which: 'Which one won?', d_sure: 'Announce {x}?', d_sureSub: 'Voting stops and every phone shows the winner at once. This cannot be undone.', d_other: 'Pick another one', d_notNow: 'Not now',
  // the page
  v_open: 'Open', v_closed: 'Closed', v_prev: 'Previous test', v_nextQ: 'Next test', v_of: '{a} of {n}', v_views: 'What to look at', v_more: 'More',
  v_result: 'Result', v_why: 'Why', v_who: 'Who', v_next: 'Next', v_nextH: 'What to do next',
  v_daily: "Make it today's challenge", v_dailyIs: "Today's challenge", v_dailyDone: "It is today's challenge now.", v_screen: 'Show on the big screen', v_copy: "Copy the fans' link", v_copied: 'Link copied.',
  v_idea: 'One more idea from AI', v_idea2: 'Another idea', v_thinking: 'Thinking…', v_noIdea: 'No new idea right now. The steps above stand.', v_testOwn: 'Test your own',
  // charts
  c_empty: 'Not enough answers yet. {n} more and this fills in.', c_empty0: 'Not enough answers yet.', c_neither: 'Neither: {p}%', c_neitherWord: 'Neither',
  c_votesH: 'What fans chose', c_vote1: 'vote', c_votes: 'votes', c_reaches: 'its acts reach {p}% of fans', c_would: '{p}% {x}',
  c_leads: '{x} leads by {n} points.', c_leads1: '{x} leads by one point.', c_level: 'The first two are level.', c_noneLeads: '{p}% of fans want neither.', c_ofFans: '{p}% of its fans {x}.', c_wonTop: '{x} won, as most fans said.', c_wonOther: '{x} won. Most fans had said {y}.',
  c_lean: "Fans' guess, answer by answer", c_lean_from: 'first answer', c_lean_kept: '{n} answers ago', c_lean_to: 'now', c_flip: 'new leader', c_noflip: '{x} led from the start.', c_leadsNow: '{x} is in front now.', c_flipped: '{x} took the lead after {n} answers and kept it.', c_flipped1: '{x} took the lead after the first answer and kept it.', c_lean_how: 'It shows what fans thought the others would choose.',
  c_share: 'of votes', c_guess: "Fans' guess", c_then: "fans' guess then",      // the big screen
  c_moment: 'The second that grabs them', c_spot: 'Where they look first', c_acts: 'The acts they come for', c_heard: '{p}% of it heard', c_watched: '{p}% of it watched', c_firstTap: 'first tap at {s} s',
  c_grabs: '{x} grabs them at second {s}.', c_cutHook: 'Start the short video there.', c_cutFilm: 'Keep this moment in every cut.', c_look: 'On {x} the first look goes {z}.', c_lookHow: 'The lit parts are where fans tapped first.', c_together: '{x} together reach {p}% of fans.', c_bestThree: 'in the best three',
  c_reasons: 'Why they chose it', c_reasonsQ: 'Why did they choose it?', c_saysOf: 'The top reason for {x}: {y}.', c_change: 'What they would change', c_noWhy: 'Nobody has said why yet.', c_showRest: 'Show {x}', c_and: ' and ', c_mostSay: 'Most say: {x}.', c_wouldChange: 'They would change: {x}.',
  c_groups: 'Who likes what', c_by: 'Group fans by', c_byAge: 'Age', c_byType: 'How they follow', c_fan1: 'fan', c_fans: 'fans', c_noGroups: 'Groups appear once each has ten fans.', c_noGroupsN: 'Groups appear once each has ten fans. {n} fans wait in smaller ones.',
  c_everyGroup: '{x} wins in every group.', c_groupPrefers: '{g} prefer {x}.', c_restPrefers: 'Everyone else: {x}.', c_roomPrefers: 'The room as a whole: {x}.', c_option: 'Option',
  c_counted: 'Whose answers count', c_all: 'Everyone', c_trusted: 'Who {did}', c_countN: '{a} of {n} answers count.', c_per: 'one square: {n} fans', c_same: '{x} is first either way.', c_changes: 'A plain vote picks {a}, the fans who count pick {b}.',
  c_first: 'Who knew first', c_firstAt: 'chose the winner when fans gave it', c_firstLater: 'When you close this test, the first three fans who chose the winner stand here.', c_firstNone: 'Nobody saw this one coming.',
}
const ro: typeof en = {
  d_title: 'Decizia', d_invest: 'Investește', d_rework: 'Refă', d_drop: 'Renunță', d_wait: 'Prea devreme', d_won: 'A câștigat', d_all3: 'La toate trei', d_both: 'La amândouă',
  d_line: '{n} {de}fani au votat, simulați: {s}', d_line0: '{n} {de}fani au votat', d_line1: '1 fan a votat', d_line1s: '1 fan a votat, simulat', d_lineNone: 'Încă niciun vot',
  d_votes: 'Voturi finale', d_votesNow: 'Voturi până acum', d_counted: 'Barele: fanii care {did}. Liniuța: toți fanii.',
  d_hold: 'Încă {n} {de}fani pentru {x} ar schimba rezultatul.', d_hold1: 'Încă un fan pentru {x} ar schimba rezultatul.', d_holdN: 'Încă {n} {de}fani care nu vor niciuna ar schimba rezultatul.', d_holdN1: 'Încă un fan care nu vrea niciuna ar schimba rezultatul.',
  d_close: 'Închide și anunță', d_rematch: 'Fă revanșa primelor două',
  d_which: 'Care a câștigat?', d_sure: 'Anunți {x}?', d_sureSub: 'Votul se oprește și toate telefoanele arată imediat câștigătorul. După asta nu mai poți da înapoi.', d_other: 'Alege altă variantă', d_notNow: 'Nu acum',
  v_open: 'Deschis', v_closed: 'Încheiat', v_prev: 'Testul anterior', v_nextQ: 'Testul următor', v_of: '{a} din {n}', v_views: 'Ce vrei să vezi', v_more: 'Mai multe',
  v_result: 'Rezultat', v_why: 'De ce', v_who: 'Cine', v_next: 'Apoi', v_nextH: 'Ce faci mai departe',
  v_daily: 'Fă-l provocarea zilei', v_dailyIs: 'E provocarea zilei', v_dailyDone: 'Acum e provocarea zilei.', v_screen: 'Arată pe ecranul mare', v_copy: 'Copiază linkul pentru fani', v_copied: 'Link copiat.',
  v_idea: 'Încă o idee de la AI', v_idea2: 'Altă idee', v_thinking: 'Mă gândesc…', v_noIdea: 'Acum n-am o idee nouă. Rămân pașii de mai sus.', v_testOwn: 'Testează ceva al tău',
  c_empty: 'Prea puține răspunsuri. Încă {n} și apare.', c_empty0: 'Prea puține răspunsuri încă.', c_neither: 'Niciuna: {p}%', c_neitherWord: 'Niciuna',
  c_votesH: 'Ce au ales fanii', c_vote1: 'vot', c_votes: 'voturi', c_reaches: 'cei trei artiști ajung la {p}% dintre fani', c_would: '{p}% {x}',
  c_leads: '{x} conduce cu {n} {de}puncte.', c_leads1: '{x} conduce cu un punct.', c_level: 'Primele două sunt la egalitate.', c_noneLeads: '{p}% dintre fani nu vor niciuna.', c_ofFans: '{p}% dintre fanii care au ales așa {x}.', c_wonTop: 'A câștigat {x}, cum au spus cei mai mulți fani.', c_wonOther: 'A câștigat {x}. Cei mai mulți fani aleseseră {y}.',
  c_lean: 'Ce cred fanii, răspuns cu răspuns', c_lean_from: 'primul răspuns', c_lean_kept: 'acum {n} de răspunsuri', c_lean_to: 'acum', c_flip: 'lider nou', c_noflip: '{x} a condus de la început.', c_leadsNow: '{x} e în față acum.', c_flipped: '{x} a trecut în față după {n} {de}răspunsuri și a rămas acolo.', c_flipped1: '{x} a trecut în față după primul răspuns și a rămas acolo.', c_lean_how: 'Aici vezi ce au crezut fanii că vor alege ceilalți.',
  c_share: 'din voturi', c_guess: 'Ce cred fanii', c_then: 'credeau fanii atunci',
  c_moment: 'Secunda care îi prinde', c_spot: 'Unde se uită întâi', c_acts: 'Artiștii pentru care vin', c_heard: '{p}% ascultat', c_watched: '{p}% văzut', c_firstTap: 'prima atingere la {s} s',
  c_grabs: '{x} îi prinde la secunda {s}.', c_cutHook: 'Începe clipul scurt de aici.', c_cutFilm: 'Păstrează momentul ăsta în orice montaj.', c_look: 'La {x}, privirea merge întâi {z}.', c_lookHow: 'Părțile luminate sunt cele atinse primele.', c_together: '{x} ajung împreună la {p}% dintre fani.', c_bestThree: 'în cel mai bun trio',
  c_reasons: 'De ce au ales așa', c_reasonsQ: 'De ce au ales așa?', c_saysOf: 'Motivul principal pentru {x}: {y}.', c_change: 'Ce ar schimba', c_noWhy: 'Încă n-a spus nimeni de ce.', c_showRest: 'Arată {x}', c_and: ' și ', c_mostSay: 'Cei mai mulți spun: {x}.', c_wouldChange: 'Ar schimba: {x}.',
  c_groups: 'Ce alege fiecare grup', c_by: 'Împarte fanii după', c_byAge: 'Vârstă', c_byType: 'Cum ne urmăresc', c_fan1: 'fan', c_fans: 'fani', c_noGroups: 'Un grup apare când are zece fani.', c_noGroupsN: 'Un grup apare când are zece fani. În grupuri mai mici așteaptă: {n}.',
  c_everyGroup: '{x} câștigă în toate grupurile.', c_groupPrefers: '{g} preferă {x}.', c_restPrefers: 'Restul: {x}.', c_roomPrefers: 'Toată camera: {x}.', c_option: 'Variantă',
  c_counted: 'Ale cui răspunsuri contează', c_all: 'Toți', c_trusted: 'Cei care {did}', c_countN: 'Răspunsuri care contează: {a} din {n}.', c_per: 'fani într-un pătrat: {n}', c_same: '{x} e pe primul loc oricum ai număra.', c_changes: 'La vot simplu câștigă {a}, dar la fanii care contează câștigă {b}.',
  c_first: 'Cine a știut primul', c_firstAt: 'a ales câștigătorul când fanii îi dădeau', c_firstLater: 'Când închizi testul, aici apar primii trei fani care au ales câștigătorul.', c_firstNone: 'La asta nu s-a așteptat nimeni.',
}
export default { en, ro }
