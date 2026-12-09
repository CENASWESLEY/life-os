import { describe, expect, it } from 'vitest'
import { dataSchema, emptyData, journalSchema, newTask } from './model'
import { newJournal, summarizeJournal } from './journal'
import { changes, decode, encode, mergeMissing } from './cloud/records'
import { readBackup } from './photos'
import { journalBookHTML } from './journal-book'

const entry = (date: string) => ({ ...newJournal(date), body: `เรื่องราว ${date}` })
describe('personal journal and profile compatibility', () => {
  it('opens a legacy backup without losing its old tasks or themes', () => {
    const legacy: Record<string, unknown> = {
      ...emptyData(),
      tasks: [{ ...newTask(), title: 'งานเดิม' }],
      preferences: { theme: 'gold', motion: false, wallpaper: true },
    }
    delete legacy.journal
    const loaded = dataSchema.parse(legacy)
    expect(loaded.tasks[0].title).toBe('งานเดิม')
    expect(loaded.journal).toEqual([])
    expect(loaded.preferences.profileName).toBe('Supavit Mungmalee')
    expect(loaded.preferences.theme).toBe('gold')
  })
  it('keeps one identity per calendar day and rejects mismatched or duplicated dates', () => {
    expect(journalSchema.safeParse({ ...entry('2026-12-01'), id: 'random-id' }).success).toBe(false)
    expect(journalSchema.safeParse(entry('2026-02-30')).success).toBe(false)
    expect(
      dataSchema.safeParse({ ...emptyData(), journal: [entry('2026-12-01'), entry('2026-12-01')] })
        .success,
    ).toBe(false)
  })
  it('summarizes real days across month/year boundaries without inventing moods', () => {
    const records = [
      entry('2025-12-31'),
      { ...entry('2026-01-01'), mood: 'good' as const, highlight: 'เริ่มต้นใหม่' },
      entry('2026-01-02'),
      entry('2026-01-04'),
      { ...entry('2026-02-01'), mood: 'low' as const },
    ]
    const month = summarizeJournal(records, '2026-01')
    expect(month.pages).toHaveLength(3)
    expect(month.recordedMoods).toBe(1)
    expect(month.longestStreak).toBe(2)
    expect(month.highlights[0].highlight).toBe('เริ่มต้นใหม่')
    expect(summarizeJournal(records, '2026').pages).toHaveLength(4)
    expect(summarizeJournal(records, '2027').pages).toEqual([])
  })
  it('round-trips journal and profile through cloud records and preserves cloud duplicates on migration', () => {
    const local = emptyData(),
      cloud = emptyData()
    local.preferences.profileName = 'My name'
    local.preferences.profilePhotoId = 'my-photo'
    local.journal = [entry('2026-12-01'), entry('2026-12-02')]
    expect(decode(encode(local))).toEqual(local)
    expect(
      changes(emptyData(), local)
        .map((change) => change.kind)
        .sort(),
    ).toEqual(['journal', 'journal', 'preferences'])
    cloud.journal = [{ ...entry('2026-12-01'), body: 'cloud copy' }]
    expect(
      mergeMissing(local, cloud).journal.find((page) => page.date === '2026-12-01')?.body,
    ).toBe('cloud copy')
  })
  it('requires the profile photograph in JSON backups just like meal photographs', () => {
    const data = emptyData()
    data.preferences.profilePhotoId = 'profile-photo'
    expect(() => readBackup(JSON.stringify(data))).toThrow('รูปไม่ครบ')
    expect(
      readBackup(
        JSON.stringify({
          ...data,
          photos: [{ id: 'profile-photo', data: 'data:image/png;base64,AAAA' }],
        }),
      ).data.preferences.profilePhotoId,
    ).toBe('profile-photo')
  })
  it('exports a self-contained readable book and escapes user text as text', () => {
    const html = journalBookHTML('<script>owner</script>', 'ธันวาคม 2026', [
      {
        ...entry('2026-12-01'),
        title: '<img src=x onerror=alert(1)>',
        body: 'a & b\nวันดี ๆ',
        highlight: '<script>alert(1)</script>',
      },
    ])
    expect(html).not.toContain('<script>')
    expect(html).toContain('&lt;img')
    expect(html).toContain('a &amp; b\nวันดี ๆ')
    expect(html).toContain('@media print')
    expect(html).not.toContain('https://')
  })
})
