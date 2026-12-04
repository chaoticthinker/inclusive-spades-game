import { useCallback, useEffect, useRef, useState } from 'react'
import type { Notice } from './controller'

/** Queue action summaries, including all engine events, instead of replacing them.
 * Speech duration is controlled by the assistive technology. Manual computer pacing
 * lets a player choose exactly when to advance if automatic speech overlaps.
 */
export function useAnnouncements(notices: readonly Notice[], match: number) {
  const [message, setMessage] = useState('')
  const queue = useRef<string[]>([])
  const cursor = useRef(0)
  const currentMatch = useRef(match)
  const last = useRef('No game announcement yet.')
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const voiceTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pump = useCallback(function pumpQueue() {
    if (timer.current !== null || queue.current.length === 0) return
    timer.current = setTimeout(() => {
      const text = queue.current[0]
      setMessage('')
      voiceTimer.current = setTimeout(() => { queue.current.shift(); last.current = text; setMessage(text); voiceTimer.current = null }, 80)
      timer.current = setTimeout(() => { timer.current = null; pumpQueue() }, 1600)
    }, 0)
  }, [])
  useEffect(() => () => {
    if (timer.current !== null) clearTimeout(timer.current)
    if (voiceTimer.current !== null) clearTimeout(voiceTimer.current)
    timer.current = null
    voiceTimer.current = null
  }, [])
  useEffect(() => {
    if (currentMatch.current !== match) {
      if (timer.current !== null) clearTimeout(timer.current)
      if (voiceTimer.current !== null) clearTimeout(voiceTimer.current)
      timer.current = null
      voiceTimer.current = null
      queue.current = []
      cursor.current = 0
      last.current = 'No game announcement yet.'
      currentMatch.current = match
    }
    queue.current.push(...notices.slice(cursor.current).map(notice => notice.text))
    cursor.current = notices.length
    pump()
  }, [notices, match, pump])
  const announce = useCallback((text: string) => {
    if (timer.current !== null) clearTimeout(timer.current)
    if (voiceTimer.current !== null) clearTimeout(voiceTimer.current)
    timer.current = null
    voiceTimer.current = null
    queue.current.unshift(text)
    pump()
  }, [pump])
  const repeat = useCallback(() => announce(last.current), [announce])
  return { message, announce, repeat }
}
