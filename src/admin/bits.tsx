// Small parts that several pages of the admin panel share.
import { Component, type CSSProperties, type ReactNode } from 'react'
import { NAME } from '../../shared/game.ts'
import { partner } from '../partners.ts'

/** Twelve by twelve cells, so that each one is two whole pixels on screen. */
const SHAPES = {
  today: '..#......#../############/############/#..........#/#........#.#/#.......##.#/#.#....##..#/#.##..##...#/#..####....#/#...##.....#/#..........#/############',
  tests: '###.########/###.########/###........./............/###.######../###.######../###........./............/###.####..../###.####..../###........./............',
  fans: '....####..../...######.../...######.../...######.../....####..../............/..########../.##########./############/############/############/............',
  room: '#####..#####/#...#..#...#/#.#.#..#.#.#/#...#..#...#/#####..#####/............/............/#####..##.##/#...#..#..#./#.#.#...###./#...#..#...#/#####..##.##',
  screen: '............/############/#..........#/#..........#/#..........#/#..........#/#..........#/############/.....##...../...######.../............/............',
  out: '............/#####......./#......#..../#......##.../#..#######../#..########./#..########./#..#######../#......##.../#......#..../#####......./............',
  star: '.....##...../.....##...../....####..../....####..../..########../############/############/..########../....####..../....####..../.....##...../.....##.....',
  plus: '............/.....##...../.....##...../.....##...../.....##...../.##########./.##########./.....##...../.....##...../.....##...../.....##...../............',
}
export type Shape = keyof typeof SHAPES
const PATHS = Object.fromEntries(Object.entries(SHAPES).map(([k, rows]) => [k, rows.split('/').flatMap((r, y) => [...r.matchAll(/#+/g)].map(x => `M${x.index} ${y}h${x[0].length}v1h-${x[0].length}z`)).join('')]))
export const Icon = ({ of }: { of: Shape }) => <svg className="sh-ico" viewBox="0 0 12 12" shapeRendering="crispEdges" aria-hidden="true"><path d={PATHS[of]} fill="currentColor" /></svg>

/** The company's logo as it is, or our name in a room without a company. */
export function Mark({ arena }: { arena: string }) {
  const look = partner(arena)
  return look ? <img src={look.logo} alt={look.name} width={look.size[0]} height={look.size[1]} /> : <b className="display">{NAME}</b>
}

/** A link inside the panel: a real address, so it can also be opened in another tab. */
export function Go({ to, go, children, ...rest }: { to: string; go: () => void; children: ReactNode; className?: string; style?: CSSProperties; 'aria-current'?: 'page'; 'aria-label'?: string }) {
  return <a href={to} {...rest} onClick={e => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); go() }}>{children}</a>
}

/** A page that breaks says so in its own place: the rest of the panel goes on working. `at`: another page starts afresh. */
export class Guard extends Component<{ at: string; says: ReactNode; children: ReactNode }, { broke: string | null }> {
  state = { broke: null as string | null }
  static getDerivedStateFromError = () => ({ broke: '' })
  componentDidCatch() { this.setState({ broke: this.props.at }) }
  componentDidUpdate() { if (this.state.broke && this.state.broke !== this.props.at) this.setState({ broke: null }) }
  render() { return this.state.broke === null ? this.props.children : this.props.says }
}
