// 2024 Adult Compendium: https://pacompendium.com/
// Gross energy estimate: MET × body mass in kg × duration in hours.
export const activities = [
  { id: 'walk', label: 'เดินปานกลาง · 4.5–5.5 กม./ชม.', met: 3.8, code: '17190' },
  { id: 'brisk-walk', label: 'เดินเร็ว · 5.6–6.3 กม./ชม.', met: 4.8, code: '17200' },
  { id: 'jog', label: 'จ็อกกิงทั่วไป', met: 7.5, code: '12020' },
  { id: 'run', label: 'วิ่ง · 8–8.4 กม./ชม.', met: 8.5, code: '12030' },
  { id: 'cycle', label: 'ปั่นจักรยานสบาย ๆ · ต่ำกว่า 16 กม./ชม.', met: 4, code: '01010' },
  { id: 'weights', label: 'เวทเทรนนิงหลายท่า · 8–15 ครั้ง/เซ็ต', met: 3.5, code: '02054' },
  { id: 'vigorous-weights', label: 'เวทเทรนนิงหนัก', met: 6, code: '02050' },
  { id: 'bodyweight', label: 'บอดี้เวททั่วไป', met: 3, code: '02056' },
] as const
/** Estimate legacy MET-based expenditure from MET, kilograms and minutes.
 * @deprecated Retained for legacy calculations/tests; the exercise editor no longer estimates calories. */
export function estimateCalories(met: number, weight: number, duration: number): number {
  if (![met, weight, duration].every(Number.isFinite) || met <= 0 || weight <= 0 || duration <= 0)
    return 0
  return Math.round((met * weight * duration) / 60)
}
export const mealLabels = {
  breakfast: 'มื้อเช้า',
  lunch: 'มื้อกลางวัน',
  dinner: 'มื้อเย็น',
  snack: 'ของว่าง',
}
