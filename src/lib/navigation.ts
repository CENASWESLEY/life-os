import {
  CalendarDays,
  CircleCheck,
  Dumbbell,
  Flag,
  LayoutDashboard,
  Utensils,
  NotebookPen,
} from 'lucide-react'

/** Ordered active routes; legacy Today/Library data stays readable without navigation entries. */
export const navigation = [
  { id: 'overview', label: 'ภาพรวม', icon: LayoutDashboard, description: 'ทุกส่วนของชีวิต' },
  { id: 'calendar', label: 'ปฏิทิน', icon: CalendarDays, description: 'วัน สัปดาห์ เดือน และปี' },
  { id: 'tasks', label: 'งาน', icon: CircleCheck, description: 'Inbox และ Eisenhower' },
  { id: 'goals', label: 'เป้าหมาย', icon: Flag, description: 'ให้เวลากับสิ่งที่อยากเป็น' },
  { id: 'exercise', label: 'ออกกำลังกาย', icon: Dumbbell, description: 'กิจกรรม เซ็ต และความสม่ำเสมอ' },
  { id: 'food', label: 'อาหาร', icon: Utensils, description: 'มื้ออาหารและภาพบันทึก' },
  {
    id: 'journal',
    label: 'สมุดบันทึก',
    icon: NotebookPen,
    description: 'เรื่องราวรายวัน เล่มรายเดือนและรายปี',
  },
] as const
