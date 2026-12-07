import type { Task } from './model'
import { dateKey } from './dates'

export type TaskHistoryBasis = 'created' | 'completed' | 'undated'
export function taskCompletedDay(task: Task): string {
  return task.done && task.completedAt ? dateKey(new Date(task.completedAt)) : ''
}
export function taskCreatedDay(task: Task): string {
  return dateKey(new Date(task.createdAt))
}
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
export function completedByMonth(tasks: Task[], year: string) {
  return Array.from({ length: 12 }, (_, index) => {
    const prefix = `${year}-${String(index + 1).padStart(2, '0')}`
    return tasks.filter((task) => taskCompletedDay(task).startsWith(prefix)).length
  })
}
