/** Decorative month-to-sign editions, not a birth-date or horoscope calculator. */
export const zodiacVolumes = [
  { id: 'capricorn', name: 'มกร', english: 'Capricorn', ground: '#182824' },
  { id: 'aquarius', name: 'กุมภ์', english: 'Aquarius', ground: '#12273f' },
  { id: 'pisces', name: 'มีน', english: 'Pisces', ground: '#153b3c' },
  { id: 'aries', name: 'เมษ', english: 'Aries', ground: '#401a24' },
  { id: 'taurus', name: 'พฤษภ', english: 'Taurus', ground: '#163528' },
  { id: 'gemini', name: 'เมถุน', english: 'Gemini', ground: '#30233c' },
  { id: 'cancer', name: 'กรกฎ', english: 'Cancer', ground: '#1d3042' },
  { id: 'leo', name: 'สิงห์', english: 'Leo', ground: '#4b2c15' },
  { id: 'virgo', name: 'กันย์', english: 'Virgo', ground: '#34391e' },
  { id: 'libra', name: 'ตุล', english: 'Libra', ground: '#432932' },
  { id: 'scorpio', name: 'พิจิก', english: 'Scorpio', ground: '#331a3c' },
  { id: 'sagittarius', name: 'ธนู', english: 'Sagittarius', ground: '#1c2240' },
] as const
/** Choose the decorative volume associated with a calendar month, not a personal astrological sign. */
export function zodiacForDate(date: string) {
  return zodiacVolumes[Number(date.slice(5, 7)) - 1] || zodiacVolumes[0]
}
/** Return a base-path-aware bundled zodiac illustration URL. */
export function zodiacArtwork(id: string) {
  return `${import.meta.env.BASE_URL}images/zodiac/${id}.webp`
}
