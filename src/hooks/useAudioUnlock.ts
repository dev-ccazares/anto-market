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
    window.addEventListener('pointerdown', unlock, { once: true })
    window.addEventListener('keydown', unlock, { once: true })
    return () => {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
    }
  }, [])
}
