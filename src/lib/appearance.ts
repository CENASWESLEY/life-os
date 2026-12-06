import { zodiacVolumes } from './zodiac'
import { eisenhowerAnimals } from './eisenhower'

export const appearanceSlots = [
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
    image: 'images/SaveClip.App_900368522_18456016294133513_2701852904009718790_n.jpg',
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
    image: 'images/SaveClip.App_902094699_18456644107133513_4155362646123200509_n.jpg',
  },
  { id: 'overview-journal', label: 'ภาพรวม · สมุดบันทึก', group: 'การ์ดภาพรวม', image: '' },
  {
    id: 'focus-session',
    label: 'วันนี้ · โฟกัส',
    group: 'ภาพประกอบแต่ละหน้า',
    image: 'images/S__16040080_0.jpg',
  },
  {
    id: 'goal-spotlight',
    label: 'เป้าหมาย · ภาพหลัก',
    group: 'ภาพประกอบแต่ละหน้า',
    image: 'images/SaveClip.App_902094695_18456871273133513_6198578434822550752_n.jpg',
  },
  {
    id: 'calendar-rail',
    label: 'ปฏิทิน · แถบด้านข้าง',
    group: 'ภาพประกอบแต่ละหน้า',
    image: 'images/SaveClip.App_900368522_18456016294133513_2701852904009718790_n.jpg',
  },
  {
    id: 'library-index',
    label: 'คลัง · แถบด้านข้าง',
    group: 'ภาพประกอบแต่ละหน้า',
    image: 'images/SaveClip.App_902094699_18456644107133513_4155362646123200509_n.jpg',
  },
  {
    id: 'exercise-hero',
    label: 'ออกกำลังกาย · ภาพหลัก',
    group: 'ภาพประกอบแต่ละหน้า',
    image: 'images/moods/pushups.jpg',
  },
  ...[
    ['overview', 'ภาพรวม', 'S__16040080_0.jpg'],
    ['today', 'วันนี้', 'S__16040080_0.jpg'],
    ['tasks', 'งาน', 'S__16040080_0.jpg'],
    ['goals', 'เป้าหมาย', 'SaveClip.App_902094695_18456871273133513_6198578434822550752_n.jpg'],
    ['calendar', 'ปฏิทิน', 'SaveClip.App_900368522_18456016294133513_2701852904009718790_n.jpg'],
    ['library', 'คลัง', 'SaveClip.App_902094699_18456644107133513_4155362646123200509_n.jpg'],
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
