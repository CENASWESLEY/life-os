import { Children, isValidElement, useLayoutEffect, useRef, useState } from 'react'
import { useBox } from '../hooks/use-box'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { FormHTMLAttributes, ReactNode } from 'react'

/** Navigate a bounded list while exposing record range and disabled boundary controls. */
export function Pager({
  page,
  pages,
  count,
  size,
  onChange,
  label = 'รายการ',
}: {
  page: number
  pages: number
  count: number
  size: number
  onChange: (page: number) => void
  label?: string
}) {
  return (
    <div className="pager" aria-label={`เปลี่ยนหน้า${label}`}>
      <span aria-live="polite">
        {count
          ? `${page * size + 1}–${Math.min(count, (page + 1) * size)} จาก ${count}`
          : 'ยังไม่มีรายการ'}
        <small>{count > 0 ? ` · หน้า ${page + 1}/${pages}` : ''}</small>
      </span>
      <div>
        <button
          type="button"
          aria-label={`${label} หน้าก่อนหน้า`}
          disabled={page <= 0}
          onClick={() => onChange(page - 1)}
        >
          <ChevronLeft size={16} />
        </button>
        <button
          type="button"
          aria-label={`${label} หน้าถัดไป`}
          disabled={page >= pages - 1}
          onClick={() => onChange(page + 1)}
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  )
}

/** Measure available height and paginate records so every item remains reachable in a fixed viewport. */
export function PagedList<T>({
  items,
  render,
  empty,
  rowHeight = 76,
  label = 'รายการ',
  columns = 1,
  gap = 0,
  rows: fixedRows,
  className = '',
}: {
  items: T[]
  render: (item: T, index: number) => ReactNode
  empty?: ReactNode
  rowHeight?: number
  label?: string
  columns?: number
  gap?: number
  rows?: number
  className?: string
}) {
  const { ref, height } = useBox<HTMLDivElement>(),
    [requested, setRequested] = useState(0)
  const rows =
      fixedRows ?? Math.max(1, Math.floor((Math.max(0, height - 40) + gap) / (rowHeight + gap))),
    size = rows * columns
  const pages = Math.max(1, Math.ceil(items.length / size)),
    page = Math.min(requested, pages - 1)
  return (
    <div className={`paged-list ${className}`} ref={ref}>
      <div
        className="paged-items"
        style={{
          gridTemplateColumns: `repeat(${columns},minmax(0,1fr))`,
          gridAutoRows: items.length
            ? `${fixedRows ? Math.max(1, (height - 40 - gap * (rows - 1)) / rows) : Math.min(rowHeight, Math.max(40, height - 40))}px`
            : 'minmax(0,1fr)',
          alignContent: items.length ? 'start' : 'stretch',
          ...(gap ? { gap: `${gap}px` } : {}),
        }}
      >
        {items.length ? (
          items
            .slice(page * size, (page + 1) * size)
            .map((item, index) => render(item, page * size + index))
        ) : (
          <div className="paged-empty">{empty || 'ไม่มีรายการในส่วนนี้'}</div>
        )}
      </div>
      <Pager
        page={page}
        pages={pages}
        count={items.length}
        size={size}
        onChange={setRequested}
        label={label}
      />
    </div>
  )
}

/** Provide a bounded titled surface whose content may own pagination or internal scrolling. */
export function Panel({
  title,
  action,
  onAction,
  children,
  className = '',
  count,
  icon,
}: {
  title: string
  action?: string
  onAction?: () => void
  children: ReactNode
  className?: string
  count?: number
  icon?: ReactNode
}) {
  return (
    <section className={`station-panel ${className}`}>
      <div className="station-panel-heading">
        <h2>
          {icon}
          {title}
          {count !== undefined && <span>{count}</span>}
        </h2>
        {action && (
          <button type="button" onClick={onAction}>
            {action}
          </button>
        )}
      </div>
      <div className="station-panel-content">{children}</div>
    </section>
  )
}

/** Expose view choices as buttons or a compact picker, preserving the same selection contract. */
export function ViewTabs<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
  label: string
}) {
  return (
    <div className="view-tabs">
      <div role="group" aria-label={label}>
        {options.map((option) => (
          <button
            type="button"
            key={option.value}
            aria-pressed={option.value === value}
            className={option.value === value ? 'selected' : ''}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
      <label className="compact-view-picker">
        <span className="sr-only">{label}</span>
        <select
          aria-label={label}
          value={value}
          onChange={(event) => onChange(event.target.value as T)}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <span className="view-position">
        {options.findIndex((option) => option.value === value) + 1}
        <span> / {options.length}</span>
      </span>
    </div>
  )
}

/** Group mounted fields into measured pages, preserving the focused field through reflow.
 * Initial fields stay hidden until pagination is ready, avoiding transient all-fields visibility. */
export function FormPages({ children, ...props }: FormHTMLAttributes<HTMLFormElement>) {
  const nodes = Children.toArray(children),
    footer = nodes.at(-1)
  const fields = nodes
    .slice(0, -1)
    .filter(
      (node) =>
        !(
          isValidElement<{ className?: string }>(node) &&
          node.props.className?.includes('form-error')
        ),
    )
    .flatMap((node) =>
      isValidElement<{ className?: string; children?: ReactNode }>(node) &&
      node.props.className?.includes('field-grid')
        ? Children.toArray(node.props.children)
        : [node],
    )
  const errors = nodes
    .slice(0, -1)
    .filter(
      (node) =>
        isValidElement<{ className?: string }>(node) &&
        node.props.className?.includes('form-error'),
    )
  const bodyRef = useRef<HTMLDivElement>(null),
    [part, setPart] = useState(0),
    [groups, setGroups] = useState<number[][]>([[]])
  const [hint, setHint] = useState('')
  const active = Math.min(part, groups.length - 1)
  const activeRef = useRef(active)
  useLayoutEffect(() => {
    activeRef.current = active
  }, [active])
  useLayoutEffect(() => {
    const body = bodyRef.current
    if (!body) return
    const measure = () => {
      const height = body.clientHeight
      if (height < 1) return
      body.style.setProperty('--form-body-height', `${height}px`)
      const elements = [...body.children] as HTMLElement[]
      const focused = document.activeElement
      const focusedIndex = elements.findIndex((node) => node.contains(focused))
      body.classList.add('is-measuring')
      for (const node of elements) node.hidden = false
      const next: number[][] = [],
        limit = Math.max(40, height - 2)
      let page: number[] = [],
        used = 0
      elements.forEach((node, index) => {
        const value = Math.ceil(node.getBoundingClientRect().height)
        if (page.length && used + value > limit) {
          next.push(page)
          page = []
          used = 0
        }
        page.push(index)
        used += value
      })
      if (page.length) next.push(page)
      const focusedPage = next.findIndex((indices) => indices.includes(focusedIndex))
      const nextActive =
        focusedPage >= 0 ? focusedPage : Math.min(activeRef.current, Math.max(0, next.length - 1))
      if (nextActive !== activeRef.current) {
        activeRef.current = nextActive
        setPart(nextActive)
      }
      body.classList.remove('is-measuring')
      elements.forEach((node, index) => {
        node.hidden = !next[nextActive]?.includes(index)
      })
      if (focusedIndex >= 0 && focused instanceof HTMLElement && document.activeElement !== focused)
        focused.focus({ preventScroll: true })
      setGroups((previous) => (JSON.stringify(previous) === JSON.stringify(next) ? previous : next))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(body)
    ;[...body.children].forEach((node) => observer.observe(node))
    return () => observer.disconnect()
  }, [fields.length])
  useLayoutEffect(() => {
    const elements = bodyRef.current?.children
    if (!elements) return
    ;[...elements].forEach((node, index) => {
      ;(node as HTMLElement).hidden = !groups[active]?.includes(index)
    })
  }, [groups, active])
  return (
    <form
      {...props}
      className={`form-paged ${props.className || ''}`}
      data-layout-ready={groups.some((group) => group.length > 0)}
      onInvalidCapture={(event) => {
        const target = event.target as HTMLInputElement,
          group = target.closest<HTMLElement>('[data-form-group]')
        if (group?.hidden) {
          event.preventDefault()
          const next = groups.findIndex((indices) =>
            indices.includes(Number(group.dataset.formGroup)),
          )
          setPart(Math.max(0, next))
          setHint('กรอกข้อมูลที่จำเป็นในส่วนนี้ก่อนบันทึก')
          requestAnimationFrame(() => target.focus())
        }
      }}
    >
      <div className="form-part-bar">
        <button type="button" disabled={active <= 0} onClick={() => setPart(active - 1)}>
          <ChevronLeft size={16} />
          ก่อนหน้า
        </button>
        <span>
          ส่วนที่ {active + 1} / {groups.length}
        </span>
        <button
          type="button"
          disabled={active >= groups.length - 1}
          onClick={() => setPart(active + 1)}
        >
          ถัดไป
          <ChevronRight size={16} />
        </button>
      </div>
      {hint && (
        <p className="form-page-hint" role="status">
          {hint}
        </p>
      )}
      {errors.length > 0 && <div className="form-errors-fixed">{errors}</div>}
      <div className="form-page-content" ref={bodyRef}>
        {fields.map((node, index) => (
          <div
            key={index}
            data-form-group={index}
            className="form-step-group"
            hidden={!groups[active]?.includes(index)}
          >
            {node}
          </div>
        ))}
      </div>
      <div className="form-fixed-footer">{footer}</div>
    </form>
  )
}

/** Switch bounded content sections without changing the document scroll position. */
export function ContentTabs({
  children,
  label = 'ส่วนของหน้าต่าง',
}: {
  children: ReactNode
  label?: string
}) {
  const nodes = Children.toArray(children),
    sections = nodes.filter((node) => isValidElement(node) && node.type === 'section')
  const extras = nodes.filter((node) => !isValidElement(node) || node.type !== 'section')
  const [selected, setSelected] = useState('0')
  const labels = sections.map((node, index) => {
    const element = node as React.ReactElement<{ 'data-page-label'?: string; children?: ReactNode }>
    const heading = Children.toArray(element.props.children).find(
      (child) => isValidElement(child) && child.type === 'h3',
    ) as React.ReactElement<{ children: ReactNode }> | undefined
    return {
      value: String(index),
      label:
        element.props['data-page-label'] || String(heading?.props.children || `ส่วนที่ ${index + 1}`),
    }
  })
  const active = Math.min(Number(selected), sections.length - 1)
  return (
    <div className="content-tabs">
      <ViewTabs value={String(active)} options={labels} onChange={setSelected} label={label} />
      <div className="content-tab-body">
        {sections.map((section, index) => (
          <div key={index} hidden={index !== active}>
            <section className="settings-section settings-paged">
              <FormPages onSubmit={(event) => event.preventDefault()}>
                {(section as React.ReactElement<{ children: ReactNode }>).props.children}
                <span />
              </FormPages>
            </section>
          </div>
        ))}
      </div>
      <div className="content-tabs-extras">{extras}</div>
    </div>
  )
}
