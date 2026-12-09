import { zodiacVolumes } from './zodiac'
import { eisenhowerAnimals } from './eisenhower'

export const appearanceSlots = [
  { id: 'overview-identity', label: 'ภาพหลัก · รูปที่ 1', group: 'ภาพหลักวนทุก 10 วินาที', image: '' },
  ...[2, 3, 4, 5].map((number) => ({
    id: `overview-identity-${number}`,
    label: `ภาพหลัก · รูปที่ ${number}`,
    group: 'ภาพหลักวนทุก 10 วินาที',
    image: '',
  })),
  {
    id: 'overview-tasks',
    label: 'ภาพรวม · งานของคุณ',
    group: 'การ์ดภาพรวม',
    image: 'images/studio/overview-work.webp',
  },
  {
    id: 'overview-goals',
    label: 'ภาพรวม · เป้าหมาย',
    group: 'การ์ดภาพรวม',
    image: 'images/studio/overview-goal.webp',
  },
  {
    id: 'overview-goal-1',
    label: 'เดินทีละนิด · ลายมรกต',
    group: 'การ์ดภาพรวม',
    image: 'images/studio/brocade-emerald.webp',
  },
  {
    id: 'overview-goal-2',
    label: 'เดินทีละนิด · ลายไพลิน',
    group: 'การ์ดภาพรวม',
    image: 'images/studio/brocade-sapphire.webp',
  },
  ...Object.entries(eisenhowerAnimals).map(([id, animal]) => ({
    id: `matrix-${id}`,
    label: `Eisenhower · ${animal.name}`,
    group: 'การ์ดงาน Eisenhower',
    image: `images/eisenhower/${animal.image}.webp`,
  })),
  {
    id: 'overview-calendar',
    label: 'ภาพรวม · นัดหมาย',
    group: 'การ์ดภาพรวม',
    image: 'images/studio/calendar.webp',
  },
  {
    id: 'overview-food',
    label: 'ภาพรวม · อาหาร',
    group: 'การ์ดภาพรวม',
    image: 'images/studio/overview-meal-v2.webp',
  },
  {
    id: 'overview-exercise',
    label: 'ภาพรวม · ออกกำลังกาย',
    group: 'การ์ดภาพรวม',
    image: 'images/studio/overview-strength-v2.webp',
  },
  {
    id: 'overview-library',
    label: 'ภาพรวม · พื้นที่ความคิด',
    group: 'การ์ดภาพรวม',
    image: '',
  },
  { id: 'overview-journal', label: 'ภาพรวม · สมุดบันทึก', group: 'การ์ดภาพรวม', image: '' },
  {
    id: 'focus-session',
    label: 'วันนี้ · โฟกัส',
    group: 'ภาพประกอบแต่ละหน้า',
    image: 'images/studio/brocade-sapphire.webp',
  },
  {
    id: 'goal-spotlight',
    label: 'เป้าหมาย · ภาพหลัก',
    group: 'ภาพประกอบแต่ละหน้า',
    image: 'images/studio/brocade-emerald.webp',
  },
  {
    id: 'calendar-rail',
    label: 'ปฏิทิน · แถบด้านข้าง',
    group: 'ภาพประกอบแต่ละหน้า',
    image: 'images/studio/calendar.webp',
  },
  {
    id: 'library-index',
    label: 'คลัง · แถบด้านข้าง',
    group: 'ภาพประกอบแต่ละหน้า',
    image: 'images/studio/brocade-sapphire.webp',
  },
  {
    id: 'exercise-hero',
    label: 'ออกกำลังกาย · ภาพหลัก',
    group: 'ภาพประกอบแต่ละหน้า',
    image: 'images/studio/overview-strength-v2.webp',
  },
  ...[
    ['overview', 'ภาพรวม', ''],
    ['today', 'วันนี้', 'studio/brocade-sapphire.webp'],
    ['tasks', 'งาน', ''],
    ['goals', 'เป้าหมาย', 'studio/brocade-emerald.webp'],
    ['calendar', 'ปฏิทิน', 'studio/calendar.webp'],
    ['library', 'คลัง', 'studio/brocade-sapphire.webp'],
    ['exercise', 'ออกกำลังกาย', 'studio/overview-strength-v2.webp'],
    ['food', 'อาหาร', ''],
  ].map(([id, label, image]) => ({
    id: `page-${id}`,
    label: `พื้นหลังหน้า${label}`,
    group: 'พื้นหลังเพจ',
    image: image ? `images/${image}` : '',
  })),
  {
    id: 'royal-wallpaper',
    label: 'ราชสำนักแดง–ทอง',
    group: 'พื้นหลังเพจ',
    image: 'images/wallpapers/royal-crimson.webp',
  },
  ...zodiacVolumes.map((volume, month) => ({
    id: `zodiac-${volume.id}`,
    label: `ปกเดือน ${String(month + 1).padStart(2, '0')} · ราศี${volume.name}`,
    group: 'ปกสมุดราศี',
    image: `images/zodiac/${volume.id}.webp`,
  })),
]
// Retain legacy IDs for backups, while retired screens/modes leave the settings UI.
const retiredSlots = new Set([
  'royal-wallpaper',
  'overview-library',
  'focus-session',
  'library-index',
  'page-today',
  'page-library',
  'overview-calendar',
  'page-tasks',
])
export const visibleAppearanceSlots = appearanceSlots.filter((slot) => !retiredSlots.has(slot.id))
export const validAppearanceSlot = (key: string) => appearanceSlots.some((slot) => slot.id === key)
export const heroSlots = [
  'overview-identity',
  ...[2, 3, 4, 5].map((number) => `overview-identity-${number}`),
]
export type ImageFrame = { x: number; y: number; zoom: number }
/** Resolve focal percentages and zoom for a slot, preserving legacy vertical positions.
 * Matrix artwork defaults to the right edge; page/hero artwork may default to y=40. */
export function imageFrame(
  preferences: {
    backgroundFrames?: Record<string, ImageFrame>
    backgroundPositions: Record<string, number>
  },
  slot: string,
): ImageFrame {
  return (
    preferences.backgroundFrames?.[slot] || {
      x: slot.startsWith('matrix-') ? 100 : 50,
      y:
        preferences.backgroundPositions[slot] ??
        (slot.startsWith('page-') ||
        ['goal-spotlight', 'calendar-rail', 'exercise-hero'].includes(slot)
          ? 40
          : 50),
      zoom: 1,
    }
  )
}
/** Return the base-path-aware bundled image URL for a known appearance slot. */
export function appearanceFallback(slot: string): string {
  const definition = appearanceSlots.find((item) => item.id === slot)
  return definition?.image ? `${import.meta.env.BASE_URL}${definition.image}` : ''
}
/** Collect uploaded preference photo IDs defensively, including profile and all hero slides. */
export function preferencePhotoIds(value: {
  profilePhotoId?: unknown
  backgroundImages?: unknown
}): string[] {
  const background = value.backgroundImages
  return [
    ...new Set(
      [
        value.profilePhotoId,
        ...(background && typeof background === 'object' && !Array.isArray(background)
          ? Object.values(background)
          : []),
      ].filter((id): id is string => typeof id === 'string' && Boolean(id)),
    ),
  ]
}
