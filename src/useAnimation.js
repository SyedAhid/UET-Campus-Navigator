import { useCallback, useEffect, useState } from 'react'

// events ki list ko timer se ek ek karke "chalane" wala player
export function useAnimation() {
  const [steps, setSteps] = useState([])
  const [idx, setIdx] = useState(0)        // ab tak kitne events dikha diye
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(150)  // har step ke beech ms

  useEffect(() => {
    if (!playing) return
    if (idx >= steps.length) {
      setPlaying(false)
      return
    }
    const t = setTimeout(() => setIdx(i => i + 1), speed)
    return () => clearTimeout(t)
  }, [playing, idx, steps, speed])

  const load = useCallback(newSteps => {
    setSteps(newSteps)
    setIdx(0)
    setPlaying(true)
  }, [])
  const clear = useCallback(() => {
    setSteps([])
    setIdx(0)
    setPlaying(false)
  }, [])
  const pause = useCallback(() => setPlaying(false), [])
  const resume = useCallback(() => setPlaying(true), [])
  const next = useCallback(() => {
    setPlaying(false)
    setIdx(i => Math.min(i + 1, steps.length))
  }, [steps.length])

  return { steps, idx, playing, speed, setSpeed, load, clear, pause, resume, next }
}