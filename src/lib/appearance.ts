import { zodiacVolumes } from './zodiac'
import { eisenhowerAnimals } from './eisenhower'

export const appearanceSlots = [
  { id: 'overview-identity', label: 'ภาพรวม · ภาพหลักราศี', group: 'การ์ดภาพรวม', image: '' },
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
    image: 'images/moods/steak.jpg',
  },
  {
    id: 'overview-exercise',
    label: 'ภาพรวม · ออกกำลังกาย',
    group: 'การ์ดภาพรวม',
    image: 'images/moods/pushups.jpg',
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
    image: 'images/moods/pushups.jpg',
  },
  ...[
    ['overview', 'ภาพรวม', ''],
    ['today', 'วันนี้', 'studio/brocade-sapphire.webp'],
    ['tasks', 'งาน', ''],
    ['goals', 'เป้าหมาย', 'studio/brocade-emerald.webp'],
    ['calendar', 'ปฏิทิน', 'studio/calendar.webp'],
    ['library', 'คลัง', 'studio/brocade-sapphire.webp'],
    ['exercise', 'ออกกำลังกาย', 'moods/pushups.jpg'],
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
])
export const visibleAppearanceSlots = appearanceSlots.filter((slot) => !retiredSlots.has(slot.id))
export const validAppearanceSlot = (key: string) => appearanceSlots.some((slot) => slot.id === key)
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
