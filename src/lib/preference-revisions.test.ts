import { expect, it } from 'vitest'
import { emptyData } from './model'
import { applyPreferenceEdit, backgroundRevision, profileRevision } from './preference-revisions'

it('rejects a stale profile at the mutation boundary even if its rendered snapshot is still old', () => {
  const original = emptyData().preferences
  const latest = { ...original, profileName: 'Remote change' }
  expect(
    applyPreferenceEdit(
      latest,
      { profileName: 'Old form' },
      { kind: 'profile', revision: profileRevision(original) },
    ),
  ).toBeNull()
})

it('preserves another slot updated after the editor produced its full-map patch', () => {
  const original = emptyData().preferences
  const latest = { ...original, backgroundImages: { 'matrix-schedule': 'new-remote-photo' } }
  const result = applyPreferenceEdit(
    latest,
    { backgroundImages: { 'matrix-do': 'local-photo' } },
    { kind: 'backgrounds', revisions: { 'matrix-do': backgroundRevision(original, 'matrix-do') } },
  )
  expect(result?.backgroundImages).toEqual({
    'matrix-do': 'local-photo',
    'matrix-schedule': 'new-remote-photo',
  })
})

it('rejects a changed image or crop and supports explicit deletion of the owned slot', () => {
  const original = {
    ...emptyData().preferences,
    backgroundImages: { 'matrix-do': 'old-photo', 'matrix-schedule': 'keep-photo' },
  }
  const guard = {
    kind: 'backgrounds' as const,
    revisions: { 'matrix-do': backgroundRevision(original, 'matrix-do') },
  }
  expect(
    applyPreferenceEdit(
      {
        ...original,
        backgroundImages: { ...original.backgroundImages, 'matrix-do': 'remote-photo' },
      },
      { backgroundImages: {} },
      guard,
    ),
  ).toBeNull()
  expect(applyPreferenceEdit(original, { backgroundImages: {} }, guard)?.backgroundImages).toEqual({
    'matrix-schedule': 'keep-photo',
  })
})
