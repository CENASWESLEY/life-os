import type { Task } from './model'
import { dateKey } from './dates'

export type TaskHistoryBasis = 'created' | 'completed' | 'undated'
/** Return the actual device-local completion day, or an empty string for open/undated tasks. */
export function taskCompletedDay(task: Task): string {
  return task.done && task.completedAt ? dateKey(new Date(task.completedAt)) : ''
}
/** Convert the validated creation timestamp into its device-local calendar day. */
export function taskCreatedDay(task: Task): string {
  return dateKey(new Date(task.createdAt))
}
/** Count creation cohorts, actual closures and due dates for a YYYY or YYYY-MM prefix.
 * Undated closures are counted separately across all periods; open means created in the selected period. */
export function taskHistoryStats(tasks: Task[], prefix: string) {
  const created = tasks.filter((task) => taskCreatedDay(task).startsWith(prefix))
  return {
    created: created.length,
    completed: tasks.filter((task) => taskCompletedDay(task).startsWith(prefix)).length,
    open: created.filter((task) => !task.done).length,
    due: tasks.filter((task) => task.dueDate && task.dueDate.startsWith(prefix)).length,
    undated: tasks.filter((task) => task.done && !task.completedAt).length,
  }
}
/** Filter review rows by creation/closure date, status and case-insensitive Thai text search.
 * Undated legacy closures ignore the selected period instead of receiving an invented completion date. */
export function taskHistoryRows(
  tasks: Task[],
  prefix: string,
  basis: TaskHistoryBasis,
  status: string,
  search: string,
): Task[] {
  const query = search.trim().toLocaleLowerCase('th')
  return tasks
    .filter((task) => {
      const day = basis === 'completed' ? taskCompletedDay(task) : taskCreatedDay(task)
      if (basis === 'undated' ? !(task.done && !task.completedAt) : !day.startsWith(prefix))
        return false
      if (
        basis === 'created' &&
        ((status === 'open' && task.done) || (status === 'done' && !task.done))
      )
        return false
      return (
        !query ||
        `${task.title} ${task.description} ${task.area}`.toLocaleLowerCase('th').includes(query)
      )
    })
    .sort(
      (a, b) =>
        (basis === 'completed'
          ? Date.parse(b.completedAt) - Date.parse(a.completedAt)
          : Date.parse(b.createdAt) - Date.parse(a.createdAt)) || a.id.localeCompare(b.id),
    )
}
/** Return January–December closure counts using actual local completion dates for the supplied year. */
export function completedByMonth(tasks: Task[], year: string) {
  return Array.from({ length: 12 }, (_, index) => {
    const prefix = `${year}-${String(index + 1).padStart(2, '0')}`
    return tasks.filter((task) => taskCompletedDay(task).startsWith(prefix)).length
  })
}
