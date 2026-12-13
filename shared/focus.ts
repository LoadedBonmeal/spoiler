/**
 * Where the subject of a real picture is, so that a crop of any shape is made around it. Looked at and measured by
 * hand on the stills as the app has them: in % of the picture once its black bars are gone.
 * box: head or heads, from the hair to the chin, or the thing itself; with several, the first one the card has room for.
 * clean: the parts without burnt-in words; the crop stays inside one of them where the subject allows it.
 * whole: a poster. A card of its own shape shows all of it, with its title: fans tap on places of it.
 * A name in place of all that says: this other still of the same video is the better one.
 */
export type Box = [left: number, top: number, right: number, bottom: number]
export interface Focus { box: Box[]; clean?: Box[]; whole?: true }
const at = (...box: Box[]): Focus => ({ box })
const free = (clean: Box[], ...box: Box[]): Focus => ({ box, clean })

export const FOCUS: Record<string, Focus | string> = {
  // our own two covers with a subject at the upper edge
  'summer-one': at([38, 0, 72, 46]), 'slow-burn': at([40, 0, 60, 68]),
  // global
  'yt:_B1xd5z4tes': 'yt:_B1xd5z4tes:1', 'yt:_B1xd5z4tes:1': at([26, 0, 61, 92]),
  'yt:V8npS2jUwVY:1': at([36, 1, 64, 62]),
  'yt:qmpf3twWyjU': 'yt:qmpf3twWyjU:2', 'yt:qmpf3twWyjU:2': at([36, 5, 76, 74]),
  'yt:SeTo4_JWBFQ:2': at([52, 16, 74, 52]),
  'yt:9885qQt8lbY:1': at([34, 17, 68, 60], [33, 17, 54, 50]),
  'yt:c4AIB2ygCPY': 'yt:c4AIB2ygCPY:3', 'yt:c4AIB2ygCPY:3': at([27, 9, 52, 60]),
  'yt:rNUCGa8UIgY': 'yt:rNUCGa8UIgY:1', 'yt:rNUCGa8UIgY:1': at([38, 1, 83, 80]),
  'yt:_g-2kcC7OoI': free([[34, 20.5, 66.8, 79.5]], [38, 38, 60, 64]),
  'yt:mt4APRPMPPE:2': 'yt:mt4APRPMPPE:3', 'yt:mt4APRPMPPE:3': at([30, 0, 70, 66]),
  'yt:0QW1VZZCiNI:2': at([50, 0, 86, 78]),
  'yt:CqnhdBrzbCY': at([34, 14, 73, 44], [58, 13, 75, 44]),
  'yt:N0P6vMG3yqs': free([[31.5, 15.5, 68.8, 83]], [40, 17, 62, 66]),
  'yt:4hp2P19UqRE': 'yt:4hp2P19UqRE:1', 'yt:4hp2P19UqRE:1': at([24, 1, 60, 70]),
  'yt:WXw-qK_-X4U': 'yt:WXw-qK_-X4U:3', 'yt:WXw-qK_-X4U:3': at([16, 11, 53, 64]),
  'yt:eyZOn6_TT0k': at([38, 8, 62, 50]),
  'yt:oy_zp_TU-S4': 'yt:oy_zp_TU-S4:3', 'yt:oy_zp_TU-S4:3': at([49, 4, 68, 60]),
  'yt:k5L002--U5c': 'yt:k5L002--U5c:1', 'yt:k5L002--U5c:1': at([38, 17, 55, 60]),
  'real/rapper': at([10, 22, 94, 92], [10, 22, 72, 80]),
  'real/choir': at([5, 34, 100, 74], [4, 34, 52, 80]),
  'real/dj-lights': at([28, 12, 78, 88], [28, 12, 74, 62]),
  'real/blurred-concert': at([6, 34, 98, 98], [36, 34, 98, 98]),
  'real/one-light': at([38, 36, 64, 66]),
  'real/manuscript': at([4, 8, 96, 92], [14, 8, 76, 92]),
  'real/headphones': at([2, 4, 98, 92], [34, 2, 96, 74]),
  'real/clock-tower': at([34, 4, 68, 96], [34, 4, 68, 62]),
  'real/night-concert': at([12, 28, 86, 92], [22, 28, 84, 92]),
  // wbt
  'yt:b__PA-4tNUM:1': 'yt:b__PA-4tNUM', 'yt:b__PA-4tNUM': at([18, 6, 70, 56], [18, 25, 42, 56]),
  'yt:dJ2OkzgSA3s:1': free([[0, 0, 86, 100], [0, 0, 100, 86]], [41, 21, 70, 62]),
  'yt:_h69LHfo3u0:tall': at([21, 15, 75, 54]),
  'yt:XIy20l_bhug:tall': at([38, 2, 100, 54]),
  'yt:dhQY35fw1Tc:tall': 'yt:dhQY35fw1Tc:tall3', 'yt:dhQY35fw1Tc:tall3': at([8, 3, 97, 56]),
  'yt:KjdKQbZ8O3A': 'yt:KjdKQbZ8O3A:3', 'yt:KjdKQbZ8O3A:3': at([37, 4, 65, 50]),
  'yt:QqdDZ4LEMng': 'yt:QqdDZ4LEMng:3', 'yt:QqdDZ4LEMng:3': at([17, 0, 50, 52]),
  'yt:WDLGIoisBsQ:3': at([36, 6, 71, 74], [43, 8, 69, 72]),
  'yt:xHqIGUfUXCw:tall': 'yt:xHqIGUfUXCw:tall3', 'yt:xHqIGUfUXCw:tall3': at([8, 20, 96, 64], [55, 19, 97, 56]),
  'yt:IOX9wBKewP0': 'yt:IOX9wBKewP0:1', 'yt:IOX9wBKewP0:1': free([[13, 0, 100, 100], [0, 0, 100, 82]], [37, 10, 72.5, 55], [37, 10, 55, 52]),
  'yt:DsBM7y3sh2s:2': 'yt:DsBM7y3sh2s:1', 'yt:DsBM7y3sh2s:1': at([36, 0, 68, 70]),
  'yt:5_OntnWzotQ:2': 'yt:5_OntnWzotQ:1', 'yt:5_OntnWzotQ:1': at([38, 0, 74, 78]),
  'yt:tTAHgOHV5h8:1': free([[1, 3, 49.5, 96]], [7, 7, 48, 64], [22, 7, 48, 64]),
  'yt:InObEWyn7KA': free([[50, 0, 100, 97]], [55, 5, 77, 42]),
  'real/stopwatch': at([8, 4, 92, 96], [20, 4, 80, 92]),
  'real/two-coffees': at([4, 10, 96, 90], [22, 26, 82, 78]),
  'real/clock-radio': at([24, 14, 96, 54], [26, 22, 88, 50]),
  'real/deck-chairs': at([10, 8, 94, 78], [36, 8, 94, 78]),
  'real/forest-stage': at([4, 20, 98, 92], [22, 20, 82, 92]),
  'real/samples': at([4, 2, 98, 92], [34, 2, 96, 88]),
  'real/stage-microphone': at([28, 10, 70, 78], [34, 10, 60, 52]),
  'real/podcast-table': at([4, 4, 96, 96], [10, 10, 72, 90]),
  'real/quiz-buttons': at([2, 18, 98, 76], [2, 18, 60, 72]),
  // vidra
  'yt:WLyfWoL7X80:2': 'yt:WLyfWoL7X80:3', 'yt:WLyfWoL7X80:3': free([[0, 0, 87, 89]], [25, 1, 46, 50]),
  'yt:2zWNWQo-V0E:2': 'yt:2zWNWQo-V0E:1', 'yt:2zWNWQo-V0E:1': free([[0, 0, 100, 90]], [37, 0, 62, 54]),
  'yt:-6T-WoFHQFk:2': 'yt:-6T-WoFHQFk:3', 'yt:-6T-WoFHQFk:3': free([[0, 0, 100, 90]], [44, 4, 70, 58]),
  'yt:8wuCZYKBQi0': at([28, 6, 88, 98], [29, 6, 58, 62]),
  'yt:GplCYN963OY:1': free([[0, 0, 100, 88]], [47, 0, 73, 74]),
  'yt:IAjkhEwu1sE:1': free([[0, 0, 64, 92]], [29, 9, 53, 62]),
  'yt:BjjxRgY6XLk': 'yt:BjjxRgY6XLk:1', 'yt:BjjxRgY6XLk:1': free([[0, 0, 100, 93]], [56, 22, 75, 84]),
  'yt:DGtFGozPt6Y': 'yt:DGtFGozPt6Y:2', 'yt:DGtFGozPt6Y:2': free([[0, 0, 100, 91]], [52, 2, 72, 50]),
  'real/teambuilding-2': { ...free([[0, 26, 100, 82]], [20, 38, 92, 68], [38, 40, 70, 76]), whole: true },
  'real/dragoste-la-tara': { ...free([[43, 12, 100, 84]], [46, 36, 82, 72], [48, 36, 78, 54]), whole: true },
  'real/haita-de-actiune': { ...free([[0, 4, 100, 56]], [22, 6, 78, 44], [40, 5, 66, 28]), whole: true },
  'real/snow-cabin': at([4, 8, 98, 92], [28, 10, 90, 90]),
  'real/hotel-pool': at([6, 14, 90, 80], [6, 14, 68, 80]),
  'real/village-wedding': at([2, 8, 98, 92], [2, 8, 58, 92]),
  'real/night-taxi': at([6, 44, 96, 98], [24, 46, 86, 94]),
  'real/set-table': at([6, 30, 98, 98], [10, 34, 72, 98]),
  'real/four-friends': at([20, 66, 80, 92]),
  'real/foggy-road': at([10, 26, 90, 98], [22, 26, 84, 98]),
  'real/first-dance': at([8, 2, 84, 92], [18, 2, 78, 60]),
  'real/mask': at([2, 4, 82, 92], [8, 12, 58, 72]),
  // beachplease
  'real/beach-towel': at([4, 2, 98, 92], [20, 4, 78, 78]),
  'real/bucket-hat': at([4, 8, 98, 88], [18, 8, 80, 86]),
  'real/bracelet': at([2, 4, 92, 92], [8, 8, 70, 92]),
  'real/lone-tent': at([28, 52, 96, 88], [32, 52, 94, 88]),
  'real/festival-tents': at([6, 46, 98, 94], [6, 46, 66, 94]),
  'real/camp-pot': at([4, 18, 94, 98], [32, 18, 92, 80]),
  'real/playboi-carti': at([22, 2, 86, 72]),
  'real/future': at([8, 0, 70, 66]),
  'real/don-toliver': at([16, 6, 72, 70]),
  'real/tyla': at([14, 6, 90, 72], [36, 4, 88, 68]),
  'real/che': at([22, 2, 78, 66]),
  'yt:csnidJ88gqo:1': free([[0, 0, 89, 80]], [57, 20, 82, 64]),
  'real/bug-mafia': at([12, 8, 90, 45], [38, 8, 62, 42]),
  'real/puya': at([32, 8, 76, 68]),
  'real/rava': at([8, 4, 94, 68], [28, 4, 74, 56]),
  'real/killa-fonic': at([16, 0, 68, 66]),
  'real/satra-benz': at([20, 6, 78, 50], [21, 13, 50, 50]),
  'yt:5ubrRAV84WQ': 'yt:5ubrRAV84WQ:1', 'yt:5ubrRAV84WQ:1': at([20, 0, 43, 56]),
  'yt:x1fPopvNaKc:1': 'yt:x1fPopvNaKc:2', 'yt:x1fPopvNaKc:2': free([[0, 0, 91, 100]], [24, 4, 72, 58], [46, 4, 73, 56]),
  'yt:k6IhToCHrd4:1': 'yt:k6IhToCHrd4:2', 'yt:k6IhToCHrd4:2': free([[0, 0, 87, 100]], [38, 0, 68, 56]),
  'yt:YawiMH6_NNw:1': 'yt:YawiMH6_NNw:2', 'yt:YawiMH6_NNw:2': free([[0, 0, 100, 86]], [39, 0, 68, 52]),
  'yt:o1x7qeNON8g:3': at([56, 0, 77, 75]),
  'yt:o1x7qeNON8g:1': free([[0, 0, 100, 85]], [14, 4, 84, 76], [61, 4, 83, 76]),
  'yt:Qp25s4rqhi4:1': 'yt:Qp25s4rqhi4:2', 'yt:Qp25s4rqhi4:2': free([[0, 0, 90, 80]], [39, 10, 57, 50]),
  'yt:ggvnEXTUdt0:1': at([20, 0, 68, 62], [47, 0, 69, 60]),
  'yt:ZH5mee0UcHE:2': 'yt:ZH5mee0UcHE:1', 'yt:ZH5mee0UcHE:1': free([[0, 0, 100, 90]], [25, 12, 57, 66]),
  'yt:IkKoHxB7r_s:2': 'yt:IkKoHxB7r_s:3', 'yt:IkKoHxB7r_s:3': free([[0, 0, 91, 80]], [40, 15, 62, 60]),
  'yt:Twk-JYcYvJc:tall': free([[0, 21, 100, 100]], [36, 28, 66, 55]),
  'yt:0WyN6FkTLm4:tall': 'yt:0WyN6FkTLm4:tall1', 'yt:0WyN6FkTLm4:tall1': free([[0, 22.5, 100, 100]], [14, 27, 84, 52]),
  'yt:IkKoHxB7r_s': free([[0, 0, 78, 61]], [38.5, 5, 60, 50]),
  'yt:Qp25s4rqhi4': free([[0, 0, 77, 61], [44, 0, 77, 100]], [47, 1, 76, 59]),
  'yt:KruJlAfepeE': free([[0, 0, 77, 61]], [38, 14, 56, 50]),
  'yt:_9Iul60kVNI:tall1': free([[0, 26, 100, 100]], [10, 46, 96, 76], [22, 46, 88, 78]),
  'yt:SXKXIJEER7o:tall3': free([[0, 28, 100, 100]], [32, 36, 80, 78], [32, 36, 80, 56]),
  'yt:77f7N90uPtg:tall3': at([5, 22, 95, 78], [10, 40, 95, 72]),
  'yt:hCeEpuFuY4w:tall2': free([[0, 19, 100, 100]], [0, 27, 92, 64], [5, 27, 72, 64]),
  'yt:9MNx87PawY4:tall1': free([[0, 0, 100, 71]], [44, 38, 100, 70]),
  'yt:9MNx87PawY4:tall2': free([[0, 0, 100, 71]], [40, 36, 80, 70]),
  // nibiru
  'real/paint-jars': at([4, 10, 98, 96], [38, 14, 98, 92]),
  'real/puppets': at([8, 10, 98, 92], [34, 10, 98, 70]),
  'real/sand-bucket': at([14, 26, 76, 92]),
  'real/fried-fish': at([2, 4, 96, 96], [34, 10, 96, 90]),
  'yt:KpiUD694NIE:tall': at([2, 30, 98, 88], [2, 38, 96, 80]),
  'yt:dlhp-VwUpk4:tall': at([2, 14, 98, 90], [2, 40, 98, 88]),
  'yt:WVGMMparL3g:tall1': free([[0, 37, 100, 100]], [10, 38, 92, 68], [34, 38, 94, 70]),
  'yt:Rgk4iWpfgo8:tall1': free([[0, 33, 100, 100]], [20, 56, 98, 92], [40, 56, 98, 92]),
  'yt:z6P_MPE11p0:tall3': free([[0, 25, 100, 100]], [2, 38, 90, 78], [2, 38, 62, 78]),
  'real/charlotte-de-witte': at([8, 0, 72, 62]),
  'real/black-coffee': at([30, 0, 92, 72]),
  'real/john-summit': at([32, 4, 94, 72]),
  'real/marco-carola': at([14, 10, 70, 72]),
  'real/the-martinez-brothers': at([4, 4, 80, 58], [50, 2, 80, 56]),
  'real/shimza': at([16, 16, 94, 66], [62, 18, 94, 64]),
  'yt:46GPGlupP3g': free([[0, 0, 70.5, 80], [35, 0, 70.5, 100]], [10, 18, 70.5, 60], [54, 20, 70.5, 56]),
  'real/steve-aoki': at([24, 4, 74, 66]),
  'yt:yHMJlC338fA': free([[0, 0, 70.5, 79], [35, 0, 70.5, 100]], [35, 12, 60, 60]),
  'yt:P8Xq-DgHe80': free([[0, 0, 70.5, 80], [35, 0, 70.5, 100]], [35, 5, 64, 62]),
  'real/dirty-nano': at([14, 5, 84, 60], [52, 10, 84, 60]),
  'real/pado-belu': at([16, 8, 92, 62], [56, 6, 92, 60]),
  'yt:gG3QT7wJSkg:1': at([32, 0, 61, 55]),
  'yt:bpkmZfizAGs': free([[0, 28, 100, 100]], [14, 28, 82, 70], [42, 28, 62, 70]),
  'yt:pUL69Hh775A': at([36, 12, 72, 64]),
  'yt:-Ov73TLsyNk': 'yt:-Ov73TLsyNk:2', 'yt:-Ov73TLsyNk:2': at([36, 12, 58, 54]),
  'yt:6eyXh3vUdJ4:1': free([[0, 0, 100, 86]], [26, 6, 74, 80], [44, 20, 74, 70]),
  'yt:M4J5PZdFCyA': free([[0, 18, 100, 100]], [4, 18, 96, 90], [33, 28, 66, 76]),
  'yt:hQdbIr-2gbU:1': at([37, 19, 60, 58]),
  'yt:LmR9WKuBlEw:2': 'yt:LmR9WKuBlEw', 'yt:LmR9WKuBlEw': free([[0, 0, 70.5, 80], [35, 0, 70.5, 100]], [43, 17, 64, 66]),
  'yt:46GPGlupP3g:2': free([[0, 10, 100, 100]], [35, 22, 63, 84]),
  'yt:hQdbIr-2gbU:2': at([42, 22, 62, 64]),
  'yt:bpkmZfizAGs:2': at([40, 3, 78, 62], [63, 30, 80, 62]),
}

/** The still to fetch for a picture's name, and its subject if we know it. A name may end in where the face is ('yt:<id>:2:40'): that is for pictures that are not in the table. */
export function focusOf(name: string): { name: string; focus?: Focus } {
  const plain = name.split(':').slice(0, 3).join(':').replace(/:$/, ''), f = FOCUS[plain]
  return typeof f === 'string' ? { name: f, focus: FOCUS[f] as Focus } : { name: f ? plain : name, focus: f }
}

const fitIn = (v: number, size: number, from: number, to: number) => (size <= to - from ? Math.min(to - size, Math.max(from, v)) : Math.max(to - size, Math.min(from, v)))
/**
 * The part of a pw x ph picture for a card of w x h cells: the whole subject with air around it, its eyes a third from
 * the top. The picture always fills the card. In one so wide or so high that the subject does not fit any more, the
 * camera comes closer and the eyes stay. foot: rows at the lower edge where a name stands. zoom: how much closer the camera is; it stops at the subject.
 */
export function crop({ box, clean = [], whole }: Focus, pw: number, ph: number, w: number, h: number, foot = 0, zoom = 1): { x: number; y: number; fit: number } {
  if (whole && Math.abs(w / h - pw / ph) < 0.06) return { x: 0, y: 0, fit: Math.min(pw / w, ph / h) }
  const px = ([l, t, r, b]: Box): Box => [(l * pw) / 100, (t * ph) / 100, (r * pw) / 100, (b * ph) / 100], high = h - foot
  const need = ([l, t, r, b]: Box, wide = 0.96, tall = 0.96) => Math.max((r - l) / w / wide, (b - t) / high / tall), room = ([l, t, r, b]: Box) => Math.min((r - l) / w, (b - t) / high)
  const area: Box = clean.length ? clean.map(px).reduce((a, q) => (room(q) > room(a) ? q : a)) : [0, 0, pw, ph]
  const all = box.map(px), it = all.find(q => need(q) <= room(area)) ?? all.at(-1)!, [l, t, r, b] = it
  const fit = Math.min(room(area), Math.max(need(it), Math.min(need(it, 0.78, 0.62), room(area)) / zoom)), see = high * fit, eye = t + (b - t) * 0.45
  const x = fitIn(fitIn((l + r - w * fit) / 2, w * fit, area[0], area[2]), w * fit, 0, pw)
  const y = see < b - t ? eye - see * 0.45 : fitIn(Math.min(t, Math.max(b - see, eye - see / 3)), see, area[1], area[3])
  return { x, y: fitIn(y, h * fit, 0, ph), fit }
}
