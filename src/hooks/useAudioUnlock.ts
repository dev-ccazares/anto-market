import { useEffect } from 'react'
import { unlockAudio } from '../services/audio/sounds'
import { speechService } from '../services/audio/speech'

/** iOS requires a user gesture before speech and WebAudio can play. */
export function useAudioUnlock(): void {
  useEffect(() => {
    const unlock = () => {
      speechService.unlock()
      unlockAudio()
    }
    // Older iOS versions only treat touchend/click as an audio activation.
    // unlock() is idempotent, so whichever event arrives first primes speech.
    const events: (keyof WindowEventMap)[] = ['pointerdown', 'touchend', 'click', 'keydown']
    for (const event of events) {
      window.addEventListener(event, unlock, { once: true, passive: true })
    }
    return () => {
      for (const event of events) {
        window.removeEventListener(event, unlock)
      }
    }
  }, [])
}
