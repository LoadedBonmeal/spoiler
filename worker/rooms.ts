import { PARTNERS, type Letter, type Text, type Vertical } from '../shared/game.ts'
import { code } from '../shared/material.ts'
import type { Act, Kind, Media } from '../shared/pulse.ts'
import { REAL } from './real.ts'

export interface NewMarket {
  vertical: Vertical; question: Text; context: Text; criterion: Text
  outcomes: { name: Text; note: Text; media?: Media; acts?: number[]; photo?: string }[]
  kind?: Kind; acts?: Act[]; early?: boolean
  real?: boolean   // real names and material: shown with the honest line about a simulated crowd
  pic?: string     // three stills for a question with nothing to play: public/art/<pic>.webp
  won?: number     // a question from last round: opens already closed, with this option as winner
  /** How the opening crowd leans. w: picks, yes: would act, peak: the second that grabs (or zone weights of a poster), why and change: tags of the favourite and of the rest. lean: the option fans under 25 and from 25 on prefer. */
  sim?: { w?: number[]; yes?: number[]; peak?: number[]; zones?: number[][]; appeal?: number[]; young?: number[]; old?: number[]; lean?: [young: number, old: number] }
}
const x = (en: string, ro = en): Text => ({ en, ro })

/** Which tags the opening crowd names most: [why, why, change] for the favourite and for the rest. */
export const LIKELY: Record<Kind, [number[], number[]]> = {
  plain: [[0, 3, 5], [0, 3, 5]], hook: [[4, 2, 2], [3, 0, 1]], teaser: [[5, 3, 4], [2, 0, 1]], poster: [[3, 7, 1], [4, 0, 2]], duel: [[4, 7, 3], [4, 7, 3]], lineup: [[1, 3, 1], [1, 3, 1]],
}

const act = (en: string, ro: string, tag: Text, look: number): Act => ({ name: x(en, ro), tag, look })
/** Kinds of acts, never names. Both pools are built so that the crowd's own three cross the generations and reach further than any proposal. */
const FESTIVAL: Act[] = [
  act('The Legends', 'Legendele', x('rock reunion', 'reuniune rock'), 0), act('The Viral Kid', 'Puștiul viral', x('pop, first big stage', 'pop, prima scenă mare'), 1),
  act('The Trap Duo', 'Duoul trap', x('trap'), 2), act('The Techno Priest', 'Preotul techno', x('six-hour set', 'set de șase ore'), 3),
  act('The Indie Darlings', 'Răsfățații indie', x('indie'), 4), act('The Local Hero', 'Eroul local', x('hometown rap', 'rap de acasă'), 5),
  act('The Brass Party', 'Fanfara', x('brass band', 'fanfară'), 6), act('The Pop Queen', 'Regina pop', x('pop'), 7),
]
const ELECTRONIC: Act[] = [
  act('The Techno Priest', 'Preotul techno', x('six-hour set', 'set de șase ore'), 8), act('The Trance Veteran', 'Veteranul trance', x('classics', 'clasice'), 9),
  act('The Drum and Bass Crew', 'Gașca drum and bass', x('drum and bass'), 10), act('The House Diva', 'Diva house', x('vocal house'), 11),
  act('The Hardstyle Kid', 'Puștiul hardstyle', x('150 BPM'), 12), act('The Live Synth Band', 'Trupa cu sintetizatoare', x('live'), 13),
  act('The Sunrise Selector', 'DJ-ul de răsărit', x('melodic'), 14), act('The Residents', 'Rezidenții', x('local DJs', 'DJ locali'), 15),
]
const LINEUP: NewMarket = {
  kind: 'lineup', vertical: 'festival', acts: FESTIVAL,
  question: x('Which line-up sells out first?', 'Ce line-up face primul sold out?'),
  context: x('Pick the acts you would pay for, then call the line-up.', 'Alege artiștii pentru care ai plăti, apoi line-up-ul.'), criterion: x('time to sell out', 'timpul până la sold out'),
  outcomes: [
    { name: x('A Safe Saturday', 'O sâmbătă sigură'), note: x('names everybody knows', 'nume pe care le știe toată lumea'), acts: [0, 7, 4] },
    { name: x('New Blood', 'Sânge nou'), note: x('three firsts on a big stage', 'trei debuturi pe scena mare'), acts: [1, 2, 5] },
    { name: x('The Odd Mix', 'Mixul ciudat'), note: x('techno, brass and a reunion', 'techno, fanfară și o reuniune'), acts: [3, 6, 0] },
  ],
  sim: { appeal: [0.34, 0.42, 0.38, 0.22, 0.18, 0.3, 0.16, 0.36], young: [1, 2, 5], old: [0, 7, 4] },
}
const DUEL = (q: Text, about: Text, w: number[], yes: number[]): NewMarket => ({
  kind: 'duel', vertical: 'brand', question: q, context: about, criterion: x('sales lift in the test city', 'creșterea vânzărilor în orașul-test'),
  outcomes: [
    { name: x('The Dare', 'Provocarea'), note: x('loud, fast, ends on a question', 'tare și rapid, se termină cu o întrebare'), media: code('ad-dare') },
    { name: x('The Day Off', 'Ziua liberă'), note: x('calm, one long look at the sea', 'calm, o privire lungă spre mare'), media: code('ad-dayoff') },
  ],
  sim: { w, yes, peak: [3, 5, 0] },
})

/** Every title is fictional. Rooms without their own set use the hall's. */
const HALL: NewMarket[] = [
  {
    vertical: 'music',
    question: x('Which hook breaks out first?', 'Ce piesă explodează prima?'),
    context: x('Three 8-second hooks from one unreleased single.', 'Trei hook-uri de 8 secunde dintr-un single nelansat.'),
    criterion: x('first-week streams', 'streamuri în prima săptămână'),
    kind: 'hook', sim: { w: [0.27, 0.45, 0.28], yes: [0.4, 0.7, 0.4], peak: [6.9, 1.4, 4] },
    outcomes: [
      { name: x('Paper Thunder'), note: x('slow build, big drop', 'crește lent, drop mare'), media: code('paper-thunder') },
      { name: x('4 A.M. Taxi'), note: x('muted riff, heavy bass', 'riff discret, bas greu'), media: code('4am-taxi') },
      { name: x('Say It in Neon'), note: x('sing-along chorus', 'refren de cântat în cor'), media: code('say-it-in-neon') },
    ],
  },
  LINEUP,
  DUEL(x('Which ad makes you try it?', 'Ce reclamă te face să încerci produsul?'), x('Two ads for an invented soft drink.', 'Două reclame pentru o băutură inventată.'), [0.5, 0.33, 0.17], [0.6, 0.4, 0.1]),
  {
    vertical: 'film', kind: 'teaser', sim: { w: [0.36, 0.4, 0.24], peak: [5.2, 6, 2.4] },
    question: x('Which teaser opens strongest?', 'Ce teaser umple sălile?'),
    context: x('Three cuts of the same thriller.', 'Trei montaje ale aceluiași thriller.'),
    criterion: x('opening-weekend tickets', 'bilete în primul weekend'),
    outcomes: [
      { name: x('The Chase', 'Urmărirea'), note: x('one take, no dialogue', 'un singur cadru, fără dialog'), media: code('t-chase') },
      { name: x('The Letter', 'Scrisoarea'), note: x('one envelope, slow reveal', 'un plic, dezvăluire lentă'), media: code('t-letter') },
      { name: x('The Laugh', 'Râsul'), note: x('comedy cut, ends on the joke', 'montaj de comedie, se termină cu poanta'), media: code('t-laugh') },
    ],
  },
]

/** The partner rooms. The fourth question of each was settled last round. Songs with previews keep their names. */
const ROOMS: Record<string, NewMarket[]> = {
  beachplease: [
    LINEUP,
    { vertical: 'film', kind: 'teaser', sim: { w: [0.25, 0.5, 0.25], yes: [0.4, 0.7, 0.5], peak: [4, 3.1, 5] }, question: x('Which aftermovie cut gets shared most?', 'Ce montaj de aftermovie e cel mai distribuit?'),
      context: x('Three cuts of the same weekend.', 'Trei montaje ale aceluiași weekend.'), criterion: x('shares in the first week', 'distribuiri în prima săptămână'),
      outcomes: [{ name: x('The Crowd', 'Mulțimea'), note: x('faces only, not one stage shot', 'doar fețe, niciun cadru cu scena'), media: code('t-crowd') },
        { name: x('The Drop', 'Drop-ul'), note: x('one song, one take from the pit', 'o piesă, un singur cadru din mulțime'), media: code('t-drop') },
        { name: x('The Morning After', 'A doua zi'), note: x('empty beach, one last wave', 'plajă goală, un ultim val'), media: code('t-morning') }] },
    { vertical: 'festival', pic: 'q-surprise', question: x('Which Sunday surprise sells out first?', 'Ce surpriză de duminică face prima sold out?'),
      context: x('Three ideas for one unannounced slot.', 'Trei idei pentru un moment neanunțat.'), criterion: x('time to sell out', 'timpul până la sold out'),
      outcomes: [{ name: x('Sunrise Set', 'Setul de la răsărit'), note: x('6 a.m. on the beach, no stage lights', 'ora 6, pe plajă, fără lumini de scenă') },
        { name: x('Secret Guest', 'Invitatul secret'), note: x('name revealed only at the gate', 'numele se află abia la intrare') },
        { name: x('Fan Encore', 'Bisul fanilor'), note: x('the crowd votes the last five songs', 'publicul votează ultimele cinci piese') }] },
    { vertical: 'festival', pic: 'q-camp', question: x('Which camp books out first?', 'Ce camping se ocupă primul?'),
      context: x('Three camping ideas at the same price.', 'Trei idei de camping la același preț.'), criterion: x('bookings in the first 48 hours', 'rezervări în primele 48 de ore'),
      outcomes: [{ name: x('Quiet Camp', 'Campingul liniștit'), note: x('silence after 2 a.m., blackout tents', 'liniște după ora 2, corturi opace') },
        { name: x('Front Row Camp', 'Campingul din față'), note: x('five minutes from the main stage', 'la cinci minute de scena mare') },
        { name: x('Crew Camp', 'Campingul de gașcă'), note: x('ten tents around one kitchen', 'zece corturi în jurul unei bucătării') }] },
    { won: 1, vertical: 'festival', pic: 'q-merch', question: x('Which merch drop sold out first?', 'Ce produs de merch s-a epuizat primul?'),
      context: x('Last round. Three items, same price.', 'Runda trecută. Trei produse, același preț.'), criterion: x('time to sell out', 'timpul până la epuizare'),
      outcomes: [{ name: x('The Towel', 'Prosopul'), note: x('big logo, beach size', 'logo mare, de plajă') },
        { name: x('The Bucket Hat', 'Pălăria'), note: x('reversible, two colours', 'cu două fețe, două culori') },
        { name: x('The Charm', 'Talismanul'), note: x('clips onto the wristband', 'se prinde de brățară') }] },
  ],
  global: [
    HALL[0],
    { vertical: 'music', kind: 'hook', early: true, sim: { w: [0.3, 0.5, 0.2], yes: [0.5, 0.6, 0.3], peak: [4, 3.2, 5] },
      question: x('Which version of the chorus sticks?', 'Ce variantă de refren rămâne în cap?'),
      context: x('One unreleased chorus, three versions.', 'Un refren nelansat, trei variante.'), criterion: x('saves in the first week', 'salvări în prima săptămână'),
      outcomes: [{ name: x('The Original', 'Originalul'), note: x('120 BPM, the demo as it was', '120 BPM, demo-ul așa cum a fost'), media: code('say-it-in-neon') },
        { name: x('Sped Up', 'Accelerat'), note: x('150 BPM, brighter', '150 BPM, mai luminos'), media: code('neon-fast') },
        { name: x('Stripped', 'Acustic'), note: x('96 BPM, no drums', '96 BPM, fără tobe'), media: code('neon-bare') }] },
    { vertical: 'music', pic: 'q-guest', question: x('Which guest lifts the remix most?', 'Ce invitat face remixul mai bun?'),
      context: x('One single, three invented guests.', 'Un single, trei invitați inventați.'), criterion: x("streams in the remix's first week", 'streamuri în prima săptămână a remixului'),
      outcomes: [{ name: x('The Rapper', 'Rapperul'), note: x('sixteen new bars in verse two', 'șaisprezece versuri noi în strofa a doua') },
        { name: x('The Choir', 'Corul'), note: x('forty voices on the last chorus', 'patruzeci de voci pe ultimul refren') },
        { name: x('The DJ', 'DJ-ul'), note: x('club edit at 128 BPM', 'variantă de club la 128 BPM') }] },
    { vertical: 'film', pic: 'q-video', question: x('Which video idea gets replayed?', 'Ce videoclip ai vrea să revezi?'),
      context: x('Three treatments for the same song.', 'Trei concepte pentru aceeași piesă.'), criterion: x('repeat views in the first week', 'vizionări repetate în prima săptămână'),
      outcomes: [{ name: x('One Take', 'Un singur cadru'), note: x('one shot through a block of flats', 'o singură filmare printr-un bloc') },
        { name: x('The Dance', 'Dansul'), note: x('one routine, easy to copy', 'o coregrafie ușor de copiat') },
        { name: x('The Short Film', 'Scurtmetrajul'), note: x('six minutes, story first', 'șase minute, povestea pe primul loc') }] },
    { won: 0, vertical: 'music', pic: 'q-cover', question: x('Which cover art won the pre-saves?', 'Ce copertă a adus cele mai multe pre-save-uri?'),
      context: x('Last round. One single, three covers.', 'Runda trecută. Un single, trei coperte.'), criterion: x('pre-saves before release', 'pre-save-uri până la lansare'),
      outcomes: [{ name: x('The Polaroid', 'Polaroidul'), note: x('blurred photo, no title', 'fotografie mișcată, fără titlu') },
        { name: x('The Red Square', 'Pătratul roșu'), note: x('one colour, small type', 'o singură culoare, text mic') },
        { name: x('The Handwriting', 'Scrisul de mână'), note: x('lyrics scribbled on paper', 'versuri scrise pe hârtie') }] },
  ],
  nibiru: [
    { kind: 'lineup', vertical: 'festival', acts: ELECTRONIC,
      question: x('Which closing night fills the field?', 'Ce line-up umple ultima noapte?'),
      context: LINEUP.context, criterion: x('crowd count at midnight', 'numărul de oameni la miezul nopții'),
      outcomes: [{ name: x('Hard Night', 'Noaptea grea'), note: x('nothing under 140 BPM', 'nimic sub 140 BPM'), acts: [0, 4, 2] },
        { name: x('Warm Night', 'Noaptea caldă'), note: x('voices, synths and a sunrise', 'voci, sintetizatoare și un răsărit'), acts: [3, 6, 5] },
        { name: x('Classic Night', 'Noaptea clasică'), note: x('the records everybody knows', 'piesele pe care le știu toți'), acts: [1, 7, 6] }],
      sim: { appeal: [0.36, 0.28, 0.3, 0.34, 0.24, 0.22, 0.4, 0.18], young: [2, 4, 6], old: [0, 1, 3] } },
    { vertical: 'music', kind: 'hook', sim: { w: [0.4, 0.36, 0.24], yes: [0.5, 0.4, 0.5], peak: [8, 1.7, 4.4] }, question: x('Which sunrise closer keeps the crowd?', 'Ce piesă ține publicul până la răsărit?'),
      context: x('Three ways to end the last night.', 'Trei variante de final pentru ultima noapte.'), criterion: x('share of the crowd still there at 6 a.m.', 'câți oameni mai sunt acolo la ora 6'),
      outcomes: [{ name: x('Slow Burn', 'Foc mocnit'), note: x('90 BPM, all strings', '90 BPM, doar corzi'), media: code('slow-burn') },
        { name: x('Last Rave', 'Ultimul rave'), note: x('140 BPM, no breaks', '140 BPM, fără pauze'), media: code('last-rave') },
        { name: x('The Singalong', 'Cântăm toți'), note: x('110 BPM, easy to sing', '110 BPM, ușor de cântat'), media: code('singalong') }] },
    { vertical: 'festival', pic: 'q-ticket', question: x('Which ticket drop sells out fastest?', 'Ce tip de bilet face sold out cel mai repede?'),
      context: x('Three ways to open sales.', 'Trei moduri de a începe vânzarea.'), criterion: x('time to sell out', 'timpul până la sold out'),
      outcomes: [{ name: x('Blind Ticket', 'Bilet pe încredere'), note: x('no line-up yet, lowest price', 'fără line-up încă, cel mai mic preț') },
        { name: x('Crew of Five', 'Gașca de cinci'), note: x('five tickets, one price', 'cinci bilete, un singur preț') },
        { name: x('Day Pass', 'Biletul de o zi'), note: x('Saturday only', 'doar sâmbătă') }] },
    { vertical: 'festival', pic: 'q-stage', question: x('Which stage fills up first?', 'Ce scenă se umple prima?'),
      context: x('Three designs for a new second stage.', 'Trei variante pentru o nouă scenă secundară.'), criterion: x('crowd count at midnight', 'numărul de oameni la miezul nopții'),
      outcomes: [{ name: x('The Crater', 'Craterul'), note: x('sunken dance floor, DJ in the middle', 'ring sub nivelul solului, DJ-ul în mijloc') },
        { name: x('The Orbit', 'Orbita'), note: x('round stage, crowd on every side', 'scenă rotundă, public de jur împrejur') },
        { name: x('The Tower', 'Turnul'), note: x('four floors, one sound system', 'patru etaje, un singur sistem de sunet') }] },
    { won: 2, vertical: 'film', pic: 'q-saves', question: x('Which teaser got the most saves?', 'Ce teaser a strâns cele mai multe salvări?'),
      context: x('Last round. Three 15-second teasers.', 'Runda trecută. Trei teasere de 15 secunde.'), criterion: x('saves in the first 48 hours', 'salvări în primele 48 de ore'),
      outcomes: [{ name: x('The Countdown', 'Numărătoarea'), note: x('numbers only, no music', 'doar cifre, fără muzică') },
        { name: x('The Map', 'Harta'), note: x('a drone flight over an empty field', 'zbor cu drona peste un câmp gol') },
        { name: x('The Signal', 'Semnalul'), note: x('one sound, heard from far away', 'un singur sunet, auzit de departe') }] },
  ],
  vidra: [
    { vertical: 'film', kind: 'poster', sim: { w: [0.41, 0.28, 0.31], zones: [[0, 1, 0, 4, 9, 5, 1, 2, 1, 0, 1, 0], [0, 1, 0, 1, 3, 1, 1, 9, 2, 1, 4, 1], [1, 2, 1, 2, 3, 2, 2, 3, 2, 5, 7, 5]] }, question: x('Which poster stops the scroll?', 'Ce afiș te oprește din scroll?'),
      context: x('Three posters for the same thriller.', 'Trei afișe pentru același thriller.'), criterion: x('taps in the first 24 hours', 'atingeri în primele 24 de ore'),
      outcomes: [{ name: x('The Face', 'Chipul'), note: x('one close-up, no title', 'un prim-plan, fără titlu'), media: code('p-face') },
        { name: x('The Door', 'Ușa'), note: x('one object, one line of text', 'un obiect, un singur rând de text'), media: code('p-door') },
        { name: x('The Whole Cast', 'Toată distribuția'), note: x('everyone in frame, big title', 'toți în cadru, titlu mare'), media: code('p-cast') }] },
    { ...HALL[3], sim: { w: [0.25, 0.25, 0.5], yes: [0.4, 0.4, 0.7], peak: [5.2, 6, 2.4] } },
    { vertical: 'film', pic: 'q-ending', question: x('Which ending do test audiences back?', 'Ce final preferă publicul de la test?'),
      context: x('Three endings shot for the same film.', 'Trei finaluri filmate pentru același film.'), criterion: x('exit score at test screenings', 'nota dată la ieșirea de la proiecția-test'),
      outcomes: [{ name: x('The Open Door', 'Ușa deschisă'), note: x('no answer, cut to black', 'fără răspuns, apoi ecran negru') },
        { name: x('The Wedding', 'Nunta'), note: x('everyone gets what they wanted', 'fiecare primește ce și-a dorit') },
        { name: x('The Twist', 'Răsturnarea'), note: x('the last line changes everything', 'ultima replică schimbă tot') }] },
    { won: 2, vertical: 'film', pic: 'q-title', question: x('Which title won the test screening?', 'Ce titlu a câștigat proiecția-test?'),
      context: x('Last round. One film, three working titles.', 'Runda trecută. Un film, trei titluri de lucru.'), criterion: x('votes at the exit', 'voturi la ieșire'),
      outcomes: [{ name: x('Night Bus', 'Autobuzul de noapte'), note: x('short and plain', 'scurt și simplu') },
        { name: x('North of Nothing', 'La nord de nimic'), note: x('sounds like a western', 'sună a western') },
        { name: x('The Last Good Summer', 'Ultima vară bună'), note: x('long and nostalgic', 'lung și nostalgic') }] },
  ],
  wbt: [
    DUEL(x('Which ad fits the creator?', 'Ce reclamă i se potrivește creatorului?'), x('An invented creator, an invented soft drink, two ads.', 'Un creator inventat, o băutură inventată, două reclame.'), [0.3, 0.28, 0.42], [0.3, 0.3, 0.1]),
    { vertical: 'music', kind: 'hook', sim: { w: [0.25, 0.25, 0.5], yes: [0.4, 0.4, 0.7], peak: [6.7, 1.2, 4.1] }, question: x('Which debut single do fans pre-save?', 'La ce single de debut dau fanii pre-save?'),
      context: x("An invented creator's first song, three directions.", 'Prima piesă a unui creator inventat, în trei direcții.'), criterion: x('pre-saves before release', 'pre-save-uri până la lansare'),
      outcomes: [{ name: x('The Ballad', 'Balada'), note: x('slow, one melody', 'lent, o singură melodie'), media: code('ballad') },
        { name: x('The Clapback', 'Replica'), note: x('answers the comment section', 'le răspunde celor din comentarii'), media: code('clapback') },
        { name: x('The Summer One', 'Cea de vară'), note: x('dance beat, easy chorus', 'ritm de dans, refren ușor'), media: code('summer-one') }] },
    { vertical: 'film', pic: 'q-episode', question: x('Which first episode keeps viewers?', 'Ce prim episod ține oamenii până la capăt?'),
      context: x("Three formats for an invented creator's new series.", 'Trei formate pentru noul serial al unui creator inventat.'), criterion: x('watch time after seven days', 'timp de vizionare după șapte zile'),
      outcomes: [{ name: x('The Challenge', 'Provocarea'), note: x('24 hours, one rule', '24 de ore, o singură regulă') },
        { name: x('The Interview', 'Interviul'), note: x('one guest, no cuts', 'un invitat, fără tăieturi') },
        { name: x('A Day With', 'O zi cu'), note: x('the camera follows from 6 a.m.', 'camera îl urmărește de la ora 6') }] },
    { vertical: 'festival', pic: 'q-live', question: x('Which live show sells out first?', 'Ce show live face primul sold out?'),
      context: x('Three formats for an invented creator tour.', 'Trei formate pentru un turneu inventat de creatori.'), criterion: x('time to sell out', 'timpul până la sold out'),
      outcomes: [{ name: x('The Roast', 'Roast-ul'), note: x('creators roast each other', 'creatorii se iau la mișto între ei') },
        { name: x('The Live Podcast', 'Podcastul live'), note: x('two hosts, questions from the hall', 'două gazde, întrebări din sală') },
        { name: x('Game Night', 'Seara de jocuri'), note: x('the audience plays against them', 'publicul joacă împotriva lor') }] },
    { won: 2, vertical: 'film', pic: 'q-thumb', question: x('Which thumbnail won the click?', 'Ce thumbnail a câștigat clickul?'),
      context: x('Last round. One video, three thumbnails.', 'Runda trecută. Un video, trei thumbnailuri.'), criterion: x('click-through in 48 hours', 'rata de click în 48 de ore'),
      outcomes: [{ name: x('The Shock Face', 'Fața șocată'), note: x('open mouth, red arrow', 'gură căscată, săgeată roșie') },
        { name: x('Before and After', 'Înainte și după'), note: x('split in two', 'împărțit în două') },
        { name: x('Plain Text', 'Doar text'), note: x('four words on black', 'patru cuvinte pe negru') }] },
  ],
}
/** Real names and material in the partner rooms. If a partner takes the yes back: false brings the invented sets below back at the next reset. */
const REAL_ROOMS = true
export const demo = (slug: string): NewMarket[] => (REAL_ROOMS && Object.hasOwn(REAL, slug) ? REAL : Object.hasOwn(ROOMS, slug) ? ROOMS : { [slug]: HALL })[slug]

/**
 * Rooms that set themselves up on first visit. hall keeps real results only.
 * crowd: simulated fans a room opens with. The host's reset clears them.
 * door: new fans need a fresh code from the screen or from a friend. The others can also be entered from the home page.
 */
/** Picked so that every room opens with its own story: clear winners, one to rework, and one too close to call. */
const SEED = { beachplease: 798, global: 956, nibiru: 870, vidra: 571, wbt: 1173 }
const PRESET: Record<string, { liquidity: number; sim: boolean; crowd?: number; seed?: number; door?: boolean }> = {
  hall: { liquidity: 3000, sim: false, door: true },
  stage: { liquidity: 1200, sim: true, door: true, seed: 868 },
  ...Object.fromEntries(PARTNERS.map(p => [p, { liquidity: 1200, sim: true, crowd: 60, seed: SEED[p] }])),
}

export const preset = (slug: string) => (Object.hasOwn(PRESET, slug) ? PRESET[slug] : undefined)

const ADJ = 'VELVET AMBER NEON QUIET LUCKY COSMIC GOLDEN SILVER ELECTRIC MIDNIGHT CRIMSON INDIGO SOLAR LUNAR RAPID GENTLE BOLD CLEVER BRAVE MELLOW COPPER FROSTY SUNNY STORMY DIZZY JAZZY FUNKY SONIC VIVID RUSTY HAZY SWIFT MIGHTY CALM BRIGHT DUSTY LOUD SMOOTH WILD ROYAL'.split(' ')
const ANI = 'FOX WOLF OWL HERON LYNX OTTER FALCON BADGER PANDA TIGER RAVEN DOLPHIN GECKO KOALA LEMUR MOOSE ORCA PUMA QUAIL ROBIN SEAL STORK SWAN TOUCAN TURTLE WALRUS YAK ZEBRA BISON CAMEL CRANE EAGLE FERRET FINCH HARE IBEX JAGUAR KIWI LION MAGPIE'.split(' ')
/** An opening crowd is always the same one, so a demo can be rehearsed. Everything later is left to chance. */
export const dice = {
  roll: Math.random as () => number,
  load(seed: number) { let a = seed; this.roll = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } },
  free() { this.roll = Math.random },
}
export const any = <T,>(list: readonly T[]): T => list[Math.floor(dice.roll() * list.length)]
export const newHandle = () => `${any(ADJ)} ${any(ANI)} ${String(1 + Math.floor(dice.roll() * 99)).padStart(2, '0')}`
export const newCode = () => Array.from({ length: 7 }, () => any([...'abcdefghjkmnpqrstuvwxyz23456789'])).join('')
/** Read out at a counter, so without letters and digits that look alike. */
export const newClaim = () => Array.from({ length: 6 }, () => any([...'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'])).join('')
export const LETTERS: Letter[] = ['A', 'B', 'C']
