// The boards of the five companies (src/admin/brand). In a sentence under a chart the part before | stands out. Both languages always carry the same keys; a new key here wins over an old one in ../i18n.ts.
const en = {
  x_rest: 'Everyone else', x_every: 'Everyone', x_few: 'too few answers yet', x_chose: '{p}% chose it', x_neither: 'Most fans want neither of them.', x_point: 'Pick a second of {x}', x_rel: 'Second {s}: {p}% of the strongest second',
  x_play: 'Play from second {s}', x_keen: '{g} are the keenest.|{p}% of them {w}.', x_ahead: '{x} is {n} ahead.', x_level: 'Both are level right now.', x_fewSec: 'Too few answers yet.|A few more and this says something.',
  x_act: '{x} convinces them most.|{p}% of the fans who chose it {w}.', x_actNot: '{x} convinces them most,|even though more fans chose {y}.', x_actOne: '{p}% of the fans who chose {x} {w}.|The others have too few answers yet.',
  // Global Records
  gl_hook: 'hook at second {s}', gl_take: 'Release {x} first.|', gl_takeNo: 'Nothing is ready to go out yet.|', gl_takeWon: '{x} won its test.', gl_same: '{x} leads on every channel.', gl_apart: '{a}: send {x}.|{b}: send {y}.', gl_len: 'Length of the cut',
  gl_play: 'Play {a} to {b} s', gl_cutTake: 'Post second {a} to {b}.|{p}% of all reactions fall inside it.', gl_aroundTake: 'The clearest choice: {x}.|{p}% chose it.',
  // Beach, Please!
  bp_sellsTake: 'Put {x} in front.|{p}% of the fans who chose it {w}.', bp_best: 'The best three', bp_free: 'Pick a name', bp_off: 'Take {x} off the bill', bp_none: 'Put the first name on the bill.',
  bp_isBest: 'of fans find someone they want. No three names bring more.', bp_exact: 'of fans find someone they want.', bp_span: 'of fans find someone they want. Nobody voted on this bill as a whole, so it is a range.',
  bp_take: 'The best three are {a}, {b} and {c}.|They reach {p}% of fans.', bp_stepsTake: '{c} brings another {p}% of fans.|With all three, {q}% find someone they want.', bp_grab: '{x} grabs them at second {s}.|', bp_first: '{g} chose it most: {p}%.',
  bp_total: '{p}% in total', bp_first1: 'of fans, alone',
  // Nibiru
  ni_open: 'Opens', ni_build: 'Builds up', ni_close: 'Closes', ni_pick: 'Which evening', ni_crowd: "The fans' own", ni_crowdIn: "The fans' own evening", ni_take: '{x} brings {p}% of fans.|Open with {a}, close with {b}.', ni_ages: 'What each age wants',
  ni_same: 'everyone: {p}%', ni_other: 'everyone: {x}', ni_agesTake: '{g} choose differently.|They want {x}, everyone together wants {y}.', ni_agesSame: '{g} want the same as everyone.', ni_energyTake: '{x} lifts them at second {s}.|Let the music drop there.',
  // Vidra Productions
  vi_laugh: '{p}% say it made them laugh', vi_sec: 'they react here', vi_take: '{x}: the room reacts most at second {s}.|Keep that moment in the trailer.', vi_eye: 'Where the eye goes first on {x}',
  vi_posterTake: '{x} stops them.|They look here first: {z}. Put the title there.',
  // WBT
  ad_for: 'Who the ad is for', ad_none: 'under ten fans in this group', ad_take: 'Start with {x}.|{p}% of the fans who chose it {w}.', ad_takeFor: 'For {g}, start with {x}.|{p}% of them {w}.', ad_one: 'First ad', ad_second: 'Second ad',
  ad_first: 'First reaction, earlier is better', ad_heard: 'Watched, on average', ad_would: 'Would act on it', ad_even: 'Neither is clearly better.', ad_better: '{x} does better on {n} of 3 counts.', ad_play: 'Play the first {s} s',
  ad_keeps: 'The first {s} seconds bring {p}% of reactions.| ', ad_leave: 'Fans watch {s} of {d} seconds on average.', ad_vs: 'The two ads, number by number',
}
const ro: typeof en = {
  x_rest: 'Ceilalți', x_every: 'Toți fanii', x_few: 'încă prea puține răspunsuri', x_chose: '{p}% au ales asta', x_neither: 'Cei mai mulți fani nu vor niciuna.', x_point: 'Alege o secundă din {x}', x_rel: 'Secunda {s}: {p}% din cea mai tare secundă',
  x_play: 'Pornește de la secunda {s}', x_keen: '{g} sunt cei mai hotărâți.|{p}% dintre ei {w}.', x_ahead: '{x} conduce cu {n}.', x_level: 'Acum sunt la egalitate.', x_fewSec: 'Încă prea puține răspunsuri.|Mai trebuie câteva ca să spună ceva.',
  x_act: '{x} îi convinge cel mai tare.|{p}% dintre fanii care au ales asta {w}.', x_actNot: '{x} îi convinge cel mai tare,|chiar dacă mai mulți au ales {y}.', x_actOne: '{p}% dintre fanii care au ales {x} {w}.|La celelalte sunt încă prea puține răspunsuri.',
  gl_hook: 'hook la secunda {s}', gl_take: 'Lansează întâi {x}.|', gl_takeNo: 'Încă nu e nimic gata de lansare.|', gl_takeWon: 'A câștigat {x}.', gl_same: '{x} conduce pe toate canalele.', gl_apart: '{a}: trimite {x}.|{b}: trimite {y}.',
  gl_len: 'Lungimea fragmentului', gl_play: 'Ascultă {a} – {b} s', gl_cutTake: 'Postează de la secunda {a} la {b}.|Acolo cad {p}% din toate reacțiile.', gl_aroundTake: 'Cea mai clară alegere: {x}.|{p}% au ales asta.',
  bp_sellsTake: 'Pune în față {x}.|{p}% dintre fanii care au ales asta {w}.', bp_best: 'Cel mai bun trio', bp_free: 'Alege un nume', bp_off: 'Scoate {x} din line-up', bp_none: 'Pune primul nume în line-up.',
  bp_isBest: 'dintre fani găsesc un nume pe care îl vor. Niciun alt trio nu aduce mai mult.', bp_exact: 'dintre fani găsesc un nume pe care îl vor.',
  bp_span: 'dintre fani găsesc un nume pe care îl vor. Nimeni n-a votat seara asta întreagă, așa că e un interval.', bp_take: 'Cel mai bun trio: {a}, {b} și {c}.|Ajunge la {p}% dintre fani.',
  bp_stepsTake: '{c} mai aduce {p}% dintre fani.|Cu toate trei numele, {q}% găsesc unul pe care îl vor.', bp_grab: '{x} îi prinde la secunda {s}.|', bp_first: '{g} au ales asta cel mai des: {p}%.', bp_total: '{p}% în total', bp_first1: 'dintre fani, singur',
  ni_open: 'Deschide', ni_build: 'Ridică ritmul', ni_close: 'Încheie', ni_pick: 'Care seară', ni_crowd: 'Seara fanilor', ni_crowdIn: 'Seara aleasă de fani', ni_take: '{x} aduce {p}% dintre fani.|Deschide cu {a}, încheie cu {b}.',
  ni_ages: 'Ce vrea fiecare vârstă', ni_same: 'toți fanii: {p}%', ni_other: 'toți fanii: {x}', ni_agesTake: '{g} aleg altfel.|Ei vor {x}, toți fanii la un loc vor {y}.', ni_agesSame: '{g} aleg la fel ca toți ceilalți.',
  ni_energyTake: '{x} îi ridică la secunda {s}.|Acolo să vină drop-ul.',
  vi_laugh: '{p}% spun că i-a făcut să râdă', vi_sec: 'aici reacționează', vi_take: '{x}: publicul reacționează cel mai tare la secunda {s}.|Păstrează momentul în trailer.', vi_eye: 'Unde merge întâi privirea pe {x}',
  vi_posterTake: '{x} îi oprește.|Se uită întâi aici: {z}. Pune titlul acolo.',
  ad_for: 'Pentru cine e reclama', ad_none: 'sub zece fani în grupul ăsta', ad_take: 'Începe cu {x}.|{p}% dintre fanii care au ales asta {w}.', ad_takeFor: 'Pentru {g}, începe cu {x}.|{p}% dintre ei {w}.', ad_one: 'Prima reclamă', ad_second: 'A doua reclamă',
  ad_first: 'Prima reacție, mai devreme e mai bine', ad_heard: 'Cât se uită, în medie', ad_would: 'Ar trece la fapte', ad_even: 'Niciuna nu e clar mai bună.', ad_better: '{x} iese mai bine la {n} din 3 criterii.', ad_play: 'Vezi primele {s} s',
  ad_keeps: 'Primele {s} s aduc {p}% din reacții.| ', ad_leave: 'În medie, fanii se uită {s} s din {d} s.', ad_vs: 'Cele două reclame, cifră cu cifră',
}
export default { en, ro }
