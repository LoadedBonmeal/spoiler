// The question page, the decision panel and the charts. Both languages always carry the same keys; a new key here wins over an old one in ../i18n.ts.
const en = {
  // verdict stamps and the decision panel
  d_title: 'Decision', d_invest: 'Invest', d_rework: 'Rework', d_drop: 'Drop', d_wait: 'Too early', d_won: 'Winner', d_all3: 'All three', d_both: 'Both',
  d_line: '{n} fans voted, {s} simulated', d_line0: '{n} fans voted', d_line1: '1 fan voted', d_line1s: '1 fan voted, simulated', d_lineNone: 'No votes yet',
  d_close: 'Close and announce', d_rematch: 'Rematch of the two leaders',
  d_which: 'Which one won?', d_sure: 'Announce {x}?', d_sureSub: 'Voting stops and every phone shows the winner at once. This cannot be undone.', d_other: 'Pick another one', d_notNow: 'Not now',
  // the page
  st_decide: 'Decide', st_play: 'Play the screens', st_stop: 'Stop the screens', st_back: 'Back', d_re: 'Rematch',
  v_result: 'Result', v_why: 'Why', v_who: 'Who', v_next: 'Next',
  // words of older screens, without chances and points
  k_calls: 'Votes', e_best: 'Fans expected it then', sealedPct: 'Hidden until you vote', d_call: 'What the fans say',
  l_moreHeads: "Why do fewer fans expect it to win than chose it?", l_moreBelief: 'Why do more fans expect it to win than chose it?', w_early: 'On {x} they chose the winner before everybody else.', w_early3: 'On {n} closed questions they chose the winner before everybody else.',
  // the scenes of the stage
  s_decideQ: 'What do we decide now?', s_noneQ: 'Nothing to decide yet', s_need: '{n} more fans and the first test is ready.', s_need1: 'One more fan and the first test is ready.', s_need0: 'A few more votes and the first test is ready.', s_proof: 'See the proof', s_all: 'All votes', s_count: 'Votes that count',
  // charts
  c_empty: 'Not enough answers yet. {n} more and this fills in.', c_empty0: 'Not enough answers yet.', c_neither: 'Neither: {p}%', c_neitherWord: 'Neither',
  c_leads: '{x} leads by {n} points.', c_leads1: '{x} leads by one point.', c_level: 'The first two are level.', c_twist: '{x} has more votes, but {y} has more votes that count.', c_noneLeads: '{p}% of fans want neither.', c_wonTop: '{x} won. It had the most votes that count, too.', c_wonOther: '{x} won, but {y} had more of the votes that count.',
  c_lean: "Fans' guess over time", c_lean_from: 'first fan', c_lean_to: 'now', c_flip: 'new leader', c_noflip: '{x} led from the start.', c_leadsNow: '{x} is in front now.', c_flipped: '{x} took the lead after {n} answers and kept it.', c_flipped1: '{x} took the lead after the first answer and kept it.',
  c_share: 'of fans chose it', c_guess: "Fans' guess", c_then: "fans' guess then",      // the big screen
  c_grabs: '{x} grabs them at second {s}.', c_together: '{x} together reach {p}% of fans.',
  c_reasonsQ: 'Why did they choose it?', c_saysOf: 'The top reason for {x}: {y}.', c_noWhy: 'Nobody has said why yet.',
}
const ro: typeof en = {
  d_title: 'Decizia', d_invest: 'Investește', d_rework: 'Refă', d_drop: 'Renunță', d_wait: 'Prea devreme', d_won: 'A câștigat', d_all3: 'La toate trei', d_both: 'La amândouă',
  d_line: '{n} {de}fani au votat, simulați: {s}', d_line0: '{n} {de}fani au votat', d_line1: '1 fan a votat', d_line1s: '1 fan a votat, simulat', d_lineNone: 'Încă niciun vot',
  d_close: 'Închide și anunță', d_rematch: 'Fă revanșa primelor două',
  d_which: 'Care a câștigat?', d_sure: 'Anunți {x}?', d_sureSub: 'Votul se oprește și toate telefoanele arată imediat câștigătorul. După asta nu mai poți da înapoi.', d_other: 'Alege altă variantă', d_notNow: 'Nu acum',
  st_decide: 'Decizii', st_play: 'Derulează ecranele', st_stop: 'Oprește ecranele', st_back: 'Înapoi', d_re: 'Revanșă',
  v_result: 'Rezultat', v_why: 'De ce', v_who: 'Cine', v_next: 'Apoi',
  k_calls: 'Voturi', e_best: 'Câți credeau asta atunci', sealedPct: 'Ascuns până alegi', d_call: 'Ce spun fanii',
  l_moreHeads: 'De ce cred mai puțini că va câștiga decât au ales-o?', l_moreBelief: 'De ce cred mai mulți că va câștiga decât au ales-o?', w_early: 'La {x} au ales câștigătorul înaintea tuturor.', w_early3: 'La {n} întrebări închise au ales câștigătorul înaintea tuturor.',
  s_decideQ: 'Ce decidem acum?', s_noneQ: 'Încă nu e nimic de decis', s_need: 'Încă {n} {de}fani și primul test e gata.', s_need1: 'Încă un fan și primul test e gata.', s_need0: 'Doar câteva voturi și primul test e gata.', s_proof: 'Vezi de ce', s_all: 'Toate voturile', s_count: 'Voturile care contează',
  c_empty: 'Prea puține răspunsuri. Încă {n} și apare.', c_empty0: 'Prea puține răspunsuri încă.', c_neither: 'Niciuna: {p}%', c_neitherWord: 'Niciuna',
  c_leads: '{x} conduce cu {n} {de}puncte.', c_leads1: '{x} conduce cu un punct.', c_level: 'Primele două sunt la egalitate.', c_twist: '{x} are mai multe voturi, dar {y} are mai multe voturi care contează.', c_noneLeads: '{p}% dintre fani nu vor niciuna.', c_wonTop: 'A câștigat {x}. Avea și cele mai multe voturi care contează.', c_wonOther: 'A câștigat {x}, deși {y} avea mai multe voturi care contează.',
  c_lean: 'Ce cred fanii, în timp', c_lean_from: 'primul fan', c_lean_to: 'acum', c_flip: 'lider nou', c_noflip: '{x} a condus de la început.', c_leadsNow: '{x} e în față acum.', c_flipped: '{x} a trecut în față după {n} {de}răspunsuri și a rămas acolo.', c_flipped1: '{x} a trecut în față după primul răspuns și a rămas acolo.',
  c_share: 'dintre fani au ales așa', c_guess: 'Ce cred fanii', c_then: 'credeau fanii atunci',
  c_grabs: '{x} îi prinde la secunda {s}.', c_together: '{x} ajung împreună la {p}% dintre fani.',
  c_reasonsQ: 'De ce au ales așa?', c_saysOf: 'Motivul principal pentru {x}: {y}.', c_noWhy: 'Încă n-a spus nimeni de ce.',
}
export default { en, ro }
