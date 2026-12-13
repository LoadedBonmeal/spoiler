/**
 * Where the subject of a real picture is, so that a crop of any shape is made around it. Looked at and measured by
 * hand on the stills as the app has them: in % of the picture once its black bars are gone.
 * box: head or heads, from the hair to the chin, or the thing itself; with several, the first one the card has room for.
 * clean: the parts without burnt-in words; the crop stays inside one of them where the subject allows it.
 * A name in place of all that says: this other still of the same video is the better one.
 */
export type Box = [left: number, top: number, right: number, bottom: number]
export interface Focus { box: Box[]; clean?: Box[] }
const at = (...box: Box[]): Focus => ({ box })
const free = (clean: Box[], ...box: Box[]): Focus => ({ box, clean })

export const FOCUS: Record<string, Focus | string> = {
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
  // vidra
  'yt:WLyfWoL7X80:2': 'yt:WLyfWoL7X80:3', 'yt:WLyfWoL7X80:3': free([[0, 0, 87, 89]], [25, 1, 46, 50]),
  'yt:2zWNWQo-V0E:2': 'yt:2zWNWQo-V0E:1', 'yt:2zWNWQo-V0E:1': free([[0, 0, 100, 90]], [37, 0, 62, 54]),
  'yt:-6T-WoFHQFk:2': 'yt:-6T-WoFHQFk:3', 'yt:-6T-WoFHQFk:3': free([[0, 0, 100, 90]], [44, 4, 70, 58]),
  'yt:8wuCZYKBQi0': at([28, 6, 88, 98], [29, 6, 58, 62]),
  'yt:GplCYN963OY:1': free([[0, 0, 100, 88]], [47, 0, 73, 74]),
  'yt:IAjkhEwu1sE:1': free([[0, 0, 64, 92]], [29, 9, 53, 62]),
  'yt:BjjxRgY6XLk': 'yt:BjjxRgY6XLk:1', 'yt:BjjxRgY6XLk:1': free([[0, 0, 100, 93]], [56, 22, 75, 84]),
  'yt:DGtFGozPt6Y': 'yt:DGtFGozPt6Y:2', 'yt:DGtFGozPt6Y:2': free([[0, 0, 100, 91]], [52, 2, 72, 50]),
  'real/teambuilding-2': free([[0, 26, 100, 82]], [20, 38, 92, 68], [38, 40, 70, 76]),
  'real/dragoste-la-tara': free([[43, 12, 100, 84]], [46, 36, 82, 72], [48, 36, 78, 54]),
  'real/haita-de-actiune': free([[0, 4, 100, 56]], [22, 6, 78, 44], [40, 5, 66, 28]),
  // beachplease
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
  // nibiru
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
 * the top. In a card of an extreme shape it is larger than the part without words, or than the whole picture: area says
 * where that part ends, in the same pixels, and the one who draws lets it go dark there. foot: rows at the lower edge where a name stands. zoom: how much closer the camera is; it stops at the subject.
 */
export function crop({ box, clean = [] }: Focus, pw: number, ph: number, w: number, h: number, foot = 0, zoom = 1): { x: number; y: number; fit: number; area: Box } {
  const px = ([l, t, r, b]: Box): Box => [(l * pw) / 100, (t * ph) / 100, (r * pw) / 100, (b * ph) / 100], high = h - foot
  const need = ([l, t, r, b]: Box, wide = 0.96, tall = 0.96) => Math.max((r - l) / w / wide, (b - t) / high / tall), room = ([l, t, r, b]: Box) => Math.min((r - l) / w, (b - t) / high)
  const area: Box = clean.length ? clean.map(px).reduce((a, q) => (room(q) > room(a) ? q : a)) : [0, 0, pw, ph]
  const all = box.map(px), it = all.find(q => need(q) <= room(area)) ?? all.at(-1)!, [l, t, r, b] = it
  const fit = Math.min(ph / high, (3 * pw) / w, Math.max(need(it), Math.min(need(it, 0.78, 0.62), room(area)) / zoom)), see = high * fit, eye = t + (b - t) * 0.45
  const x = fitIn(fitIn((l + r - w * fit) / 2, w * fit, area[0], area[2]), w * fit, 0, pw)
  const y = see < b - t ? eye - see * 0.45 : fitIn(Math.min(t, Math.max(b - see, eye - see / 3)), see, area[1], area[3])
  return { x, y: fitIn(y, h * fit > ph ? see : h * fit, 0, ph), fit, area }
}
