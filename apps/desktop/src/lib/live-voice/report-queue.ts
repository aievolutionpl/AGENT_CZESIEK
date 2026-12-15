interface VoiceReport {
  offeredAt: number | null
  attempts: number
  sentAt: number | null
  text: string
  onSpoken?: () => void
  progress: boolean
}

/** A sent report remains pending until voice output starts. Silent turns retry. */
export class VoiceReportQueue {
  private reports: VoiceReport[] = []

  constructor(
    private readonly failed: (text: string) => void,
    private readonly offer?: (text: string) => boolean
  ) {}

  push(text: string, onSpoken?: () => void, progress = false) {
    if (!progress) {
      this.reports = this.reports.filter(report => !report.progress)
    }

    if (!this.reports.some(report => report.text === text)) {
      this.reports.push({ attempts: 0, offeredAt: null, sentAt: null, text, onSpoken, progress })

      if (this.reports.length === 1 && this.offer) {
        this.drain(this.offer, Date.now())
      }
    }
  }

  clear() {
    this.reports = []
  }

  get pending() {
    return this.reports.length > 0
  }

  spoken(text: string) {
    const report = this.reports[0]

    if (report && report.sentAt !== null && report.text === text) {
      this.reports.shift()
      report.onSpoken?.()
    }
  }

  drain(notify: (text: string) => boolean, now: number) {
    const report = this.reports[0]

    if (report) {
      report.offeredAt ??= now

      // A permanently busy or disconnected provider must not hide a final report forever.
      if (now - report.offeredAt >= 90_000) {
        this.reports.shift()

        if (!report.progress) {
          this.failed(report.text)
        }

        return
      }
    }

    if (!report || (report.sentAt !== null && now - report.sentAt < 12_000)) {
      return
    }

    if (report.attempts >= 3) {
      this.reports.shift()

      if (!report.progress) {
        this.failed(report.text)
      }

      return
    }

    if (notify(report.text)) {
      report.attempts += 1
      report.sentAt = now
    }
  }
}
