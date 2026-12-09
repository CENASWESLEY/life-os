import { useId } from 'react'
import type { InputHTMLAttributes } from 'react'

/** Edit validated 24-hour HH:mm values without ambiguous twelve-hour browser controls. */
export function TimeInput(props: InputHTMLAttributes<HTMLInputElement>) {
  const hintId = useId()
  return (
    <span className="time-input-24">
      <input
        {...props}
        type="text"
        inputMode="text"
        maxLength={5}
        pattern="(?:[01][0-9]|2[0-3]):[0-5][0-9]"
        placeholder="HH:mm"
        title="เวลา 24 ชั่วโมง เช่น 00:00, 12:30, 23:59"
        aria-describedby={[props['aria-describedby'], hintId].filter(Boolean).join(' ')}
        data-time-format="24h"
      />
      <small id={hintId}>24 ชั่วโมง · 00:00–23:59</small>
    </span>
  )
}
