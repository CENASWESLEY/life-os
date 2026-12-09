import { useSyncExternalStore } from 'react'
import { photoScope } from '../lib/photos'

function subscribe(onChange: () => void) {
  window.addEventListener('life-os-photo-scope', onChange)
  return () => window.removeEventListener('life-os-photo-scope', onChange)
}

/** Subscribe to the active local/cloud photo namespace without retaining previous-account state. */
export function usePhotoScope(): string {
  return useSyncExternalStore(subscribe, photoScope, photoScope)
}
