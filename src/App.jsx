import { useEffect, useRef } from 'react'
import useLocalStorage from './hooks/useLocalStorage.js'

const PRESETS = [1, 2, 5, 10, 25] // minutes
const RADIUS = 110
const CIRCLE = 2 * Math.PI * RADIUS

function format(total) {
  const h = Math.floor(total / 3600)
  const m = String(Math.floor((total % 3600) / 60)).padStart(2, '0')
  const s = String(total % 60).padStart(2, '0')
  return h > 0 ? `${h}:${m}:${s}` : `${m}:${s}`
}

export default function App() {
  // String
  const [taskName, setTaskName] = useLocalStorage('ft-task', '')
  // Boolean
  const [isRunning, setIsRunning] = useLocalStorage('ft-running', false)
  // Object
  const [timer, setTimer] = useLocalStorage('ft-timer', {
    duration: 120,
    remaining: 120,
    endTime: null,
  })
  const [form, setForm] = useLocalStorage('ft-form', { minutes: '2', seconds: '0' })
  // Array
  const [history, setHistory] = useLocalStorage('ft-history', [])

  const audioRef = useRef(null)

  // 1) Countdown: sirf tab chalega jab isRunning true ho
  useEffect(() => {
    if (!isRunning) return

    const tick = () => {
      setTimer((prev) => {
        // endTime se hisab, taaki background tab me bhi time sahi rahe
        const left = Math.max(0, Math.ceil((prev.endTime - Date.now()) / 1000))
        return left === prev.remaining ? prev : { ...prev, remaining: left }
      })
    }

    tick()
    const id = setInterval(tick, 200)
    return () => clearInterval(id) // cleanup
  }, [isRunning, setTimer])

  // 2) Time khatam hone par
  useEffect(() => {
    if (!isRunning || timer.remaining > 0) return

    setIsRunning(false)
    setHistory((prev) =>
      [
        {
          id: timer.endTime,
          name: taskName.trim() || 'Untitled',
          duration: timer.duration,
        },
        ...prev.filter((item) => item.id !== timer.endTime),
      ].slice(0, 5)
    )
    beep()
  }, [isRunning, timer, taskName, setIsRunning, setHistory])

  // 3) Browser tab ke title me time dikhao
  useEffect(() => {
    document.title = `${format(timer.remaining)} | FocusTimer`
  }, [timer.remaining])

  function prepareSound() {
    // Browser sound tabhi bajata hai jab user ne click kiya ho
    const Audio = window.AudioContext || window.webkitAudioContext
    if (!Audio) return
    audioRef.current ??= new Audio()
    audioRef.current.resume()
  }

  function beep() {
    const ctx = audioRef.current
    if (!ctx) return
    for (let i = 0; i < 3; i++) {
      const osc = ctx.createOscillator()
      osc.frequency.value = 880
      osc.connect(ctx.destination)
      osc.start(ctx.currentTime + i * 0.4)
      osc.stop(ctx.currentTime + i * 0.4 + 0.2)
    }
  }

  function run(seconds) {
    prepareSound()
    setTimer((prev) => ({
      ...prev,
      remaining: seconds,
      endTime: Date.now() + seconds * 1000,
    }))
    setIsRunning(true)
  }

  const start = () => run(timer.remaining || timer.duration)
  const restart = () => run(timer.duration)

  function stop() {
    const left = Math.max(0, Math.ceil((timer.endTime - Date.now()) / 1000))
    if (left === 0) return
    setTimer({ ...timer, remaining: left, endTime: null })
    setIsRunning(false)
  }

  function reset() {
    setIsRunning(false)
    setTimer({ ...timer, remaining: timer.duration, endTime: null })
  }

  function setDuration(seconds) {
    if (seconds <= 0) return
    setIsRunning(false)
    setTimer({ duration: seconds, remaining: seconds, endTime: null })
    setForm({ minutes: String(Math.floor(seconds / 60)), seconds: String(seconds % 60) })
  }

  function handleSubmit(e) {
    e.preventDefault()
    setDuration(Number(form.minutes) * 60 + Number(form.seconds))
  }

  const finished = timer.remaining === 0
  const paused = !isRunning && timer.remaining > 0 && timer.remaining < timer.duration
  const status = finished ? "Time's up!" : isRunning ? 'Running' : paused ? 'Stopped' : 'Ready'

  return (
    <main className="page">
      <section className="card">
        <h1>Focus<span>Timer</span></h1>

        <input
          className="task"
          value={taskName}
          onChange={(e) => setTaskName(e.target.value)}
          placeholder="What are you working on?"
          aria-label="Task name"
          maxLength={40}
        />

        <div className={`dial ${finished ? 'done' : ''}`}>
          <svg viewBox="0 0 240 240" aria-hidden="true">
            <circle className="track" cx="120" cy="120" r={RADIUS} />
            <circle
              className="progress"
              cx="120"
              cy="120"
              r={RADIUS}
              strokeDasharray={CIRCLE}
              strokeDashoffset={CIRCLE * (1 - timer.remaining / timer.duration)}
            />
          </svg>
          <div className="readout">
            <strong role="timer">{format(timer.remaining)}</strong>
            <small aria-live="polite">{status}</small>
          </div>
        </div>

        <div className="controls">
          {isRunning ? (
            <button className="primary" onClick={stop}>Stop</button>
          ) : (
            <button className="primary" onClick={start}>
              {paused ? 'Resume' : 'Start'}
            </button>
          )}
          <button onClick={reset}>Reset</button>
          <button onClick={restart}>Restart</button>
        </div>

        <div className="presets">
          {PRESETS.map((min) => (
            <button
              key={min}
              className={timer.duration === min * 60 ? 'active' : ''}
              disabled={isRunning}
              onClick={() => setDuration(min * 60)}
            >
              {min} min
            </button>
          ))}
        </div>

        <form className="custom" onSubmit={handleSubmit}>
          <label>
            Min
            <input
              type="number" min="0" max="999"
              value={form.minutes}
              disabled={isRunning}
              onChange={(e) => setForm({ ...form, minutes: e.target.value })}
            />
          </label>
          <label>
            Sec
            <input
              type="number" min="0" max="59"
              value={form.seconds}
              disabled={isRunning}
              onChange={(e) => setForm({ ...form, seconds: e.target.value })}
            />
          </label>
          <button disabled={isRunning}>Set</button>
        </form>

        {history.length > 0 && (
          <div className="history">
            <div className="history-head">
              <h2>Completed</h2>
              <button onClick={() => setHistory([])}>Clear</button>
            </div>
            <ul>
              {history.map((item) => (
                <li key={item.id}>
                  <span>{item.name}</span>
                  <span>{format(item.duration)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </main>
  )
}
