import type { AgendaEntry } from './model'

/** Assign overlapping intervals to shared lanes; touching endpoints do not overlap. */
export function layoutEvents(
  events: AgendaEntry[],
): { entry: AgendaEntry; lane: number; columns: number }[] {
  const sorted = [...events].sort((a, b) => a.start - b.start || b.end - a.end)
  const result: { entry: AgendaEntry; lane: number; columns: number }[] = []
  let group: typeof result = [],
    groupEnd = -1,
    laneEnds: number[] = []
  const finish = () => {
    for (const item of group) item.columns = laneEnds.length
    result.push(...group)
    group = []
    laneEnds = []
  }
  for (const entry of sorted) {
    if (entry.start >= groupEnd && group.length) finish()
    let lane = laneEnds.findIndex((end) => end <= entry.start)
    if (lane === -1) lane = laneEnds.length
    laneEnds[lane] = entry.end
    group.push({ entry, lane, columns: 1 })
    groupEnd = Math.max(groupEnd, entry.end)
  }
  finish()
  return result
}
