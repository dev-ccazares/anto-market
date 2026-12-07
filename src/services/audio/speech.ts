/**
 * Spanish speech using the device default voice. No voice is selected by name
 * or gender and no external TTS service is used. If the browser has no speech
 * synthesis the rest of the app keeps working visually.
 */
class SpeechService {
  private enabled = true
  private unlocked = false
  private queue: string[] = []
  private speaking = false
  private current: SpeechSynthesisUtterance | null = null
  private synth: SpeechSynthesis | null = null

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.synth = window.speechSynthesis
    }
  }

  isSupported(): boolean {
    return this.synth !== null && typeof window !== 'undefined' && 'SpeechSynthesisUtterance' in window
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled
    if (!enabled) this.cancel()
  }

  /** Must be called from a user gesture at least once on iOS. */
  unlock(): void {
    this.unlocked = true
    if (!this.synth) return
    try {
      this.synth.resume()
    } catch {
      // Speech synthesis may not need resuming.
    }
  }

  speak(text: string, options: { interrupt?: boolean } = {}): void {
    if (!this.enabled || !text.trim()) return
    if (!this.isSupported()) return
    if (!this.unlocked) return
    const clean = text.trim().slice(0, 400)
    if (options.interrupt) {
      this.queue = []
      this.cancelCurrent()
    }
    this.queue.push(clean)
    this.processQueue()
  }

  cancel(): void {
    this.queue = []
    this.cancelCurrent()
  }

  private cancelCurrent(): void {
    if (!this.synth) return
    try {
      this.synth.cancel()
    } catch {
      // Ignore cancel errors.
    }
    this.speaking = false
    this.current = null
  }

  private processQueue(): void {
    if (!this.synth || this.speaking) return
    const next = this.queue.shift()
    if (!next) return
    const utterance = new SpeechSynthesisUtterance(next)
    // Use the device default Spanish voice; never pick a voice manually.
    utterance.lang = 'es'
    utterance.rate = 0.95
    utterance.pitch = 1
    this.current = utterance
    this.speaking = true

    const finish = () => {
      if (this.current !== utterance) return
      this.speaking = false
      this.current = null
      this.processQueue()
    }
    utterance.onend = finish
    utterance.onerror = finish

    try {
      this.synth.speak(utterance)
    } catch {
      finish()
    }
  }
}

export const speechService = new SpeechService()
