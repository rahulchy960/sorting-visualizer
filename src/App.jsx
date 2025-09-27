import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'

const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min

const DEFAULT_SIZE = 40
const DEFAULT_SPEED = 40 // ms per step

const App = () => {
  const [size, setSize] = useState(DEFAULT_SIZE)
  const [speed, setSpeed] = useState(DEFAULT_SPEED)
  const [array, setArray] = useState(() => genArray(DEFAULT_SIZE))
  const [isSorting, setIsSorting] = useState(false)
  const [active, setActive] = useState({ i: null, j: null, k: null, pivot: null, range: null })
  const [stats, setStats] = useState({ swaps: 0, comparisons: 0 })
  const [elapsedMs, setElapsedMs] = useState(0)
  const [algo, setAlgo] = useState('quicksort') // 'quicksort' | 'quicksort-optimized'
  const [showInfo, setShowInfo] = useState(false)

  const cancelRef = useRef({ cancel: false, paused: false })
  const timerRef = useRef(null)
  const startTimeRef = useRef(null)

  useEffect(() => {
    if (!isSorting) {
      if (timerRef.current) {
        clearInterval(timerRef.current)
        timerRef.current = null
      }
      return
    }

    if (timerRef.current) {
      clearInterval(timerRef.current)
    }

    if (startTimeRef.current == null) {
      startTimeRef.current = performance.now()
      setElapsedMs(0)
    }

    timerRef.current = setInterval(() => {
      if (startTimeRef.current == null) return
      setElapsedMs(Math.round(performance.now() - startTimeRef.current))
    }, 100)

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current)
        timerRef.current = null
      }
    }
  }, [isSorting])

  function genArray(n) {
    // 50% same element, 50% random values
    const dupVal = randInt(10, 100)
    const sameCount = Math.floor(n / 2)
    const restCount = n - sameCount
    const arr = []
    for (let i = 0; i < sameCount; i++) arr.push(dupVal)
    for (let i = 0; i < restCount; i++) {
      // try to introduce variation; avoid always picking dupVal
      let v = randInt(5, 100)
      if (v === dupVal) v = Math.max(5, Math.min(100, v + (Math.random() < 0.5 ? -1 : 1)))
      arr.push(v)
    }
    shuffleInPlace(arr)
    return arr
  }

  function shuffleInPlace(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[arr[i], arr[j]] = [arr[j], arr[i]]
    }
  }

  const regenerate = useCallback(() => {
    cancelRef.current.cancel = true
    setIsSorting(false)
    setStats({ swaps: 0, comparisons: 0 })
    setActive({ i: null, j: null, k: null, pivot: null, range: null })
    startTimeRef.current = null
    setElapsedMs(0)
    setArray(genArray(size))
  }, [size, genArray])

  const handleSizeChange = (val) => {
    const n = Number(val)
    setSize(n)
    cancelRef.current.cancel = true
    setIsSorting(false)
    setStats({ swaps: 0, comparisons: 0 })
    setActive({ i: null, j: null, k: null, pivot: null, range: null })
    startTimeRef.current = null
    setElapsedMs(0)
    setArray(genArray(n))
  }

  const delay = (ms) => new Promise((res) => setTimeout(res, ms))

  const updateStats = (delta) => setStats((s) => ({ swaps: s.swaps + (delta.swaps || 0), comparisons: s.comparisons + (delta.comparisons || 0) }))

  const swap = async (arr, a, b) => {
    ;[arr[a], arr[b]] = [arr[b], arr[a]]
    setArray([...arr])
    updateStats({ swaps: 1 })
    await delay(speed)
  }

  // Standard Lomuto partition (pivot at high)
  const partition = async (arr, low, high) => {
    const pivot = arr[high]
    setActive({ i: null, j: null, k: null, pivot: high, range: [low, high] })
    let i = low - 1
    for (let j = low; j < high; j++) {
      if (cancelRef.current.cancel) throw new Error('cancelled')
      setActive({ i, j, k: null, pivot: high, range: [low, high] })
      updateStats({ comparisons: 1 })
      await delay(speed)
      if (arr[j] <= pivot) {
        i++
        await swap(arr, i, j)
      }
    }
    await swap(arr, i + 1, high)
    setActive({ i: null, j: null, k: null, pivot: null, range: [low, high] })
    return i + 1
  }

  const quickSort = async (arr, low, high) => {
    if (low < high) {
      const pi = await partition(arr, low, high)
      await quickSort(arr, low, pi - 1)
      await quickSort(arr, pi + 1, high)
    } else {
      // brief visual cue for single-element segments
      setActive((a) => ({ ...a, range: [low, high] }))
      await delay(Math.min(2 * speed, 120))
    }
  }

  // 3-way partition (Dutch national flag), pivot at low; tail recursion elimination
  const partition3 = async (arr, low, high) => {
    let pivot = arr[low]
    let lt = low
    let mid = low
    let gt = high
    setActive({ i: lt, j: mid, k: gt, pivot: low, range: [low, high] })
    while (mid <= gt) {
      if (cancelRef.current.cancel) throw new Error('cancelled')
      setActive({ i: lt, j: mid, k: gt, pivot: low, range: [low, high] })
      updateStats({ comparisons: 1 })
      await delay(speed)
      if (arr[mid] < pivot) {
        await swap(arr, lt, mid)
        lt++
        mid++
      } else if (arr[mid] === pivot) {
        mid++
      } else {
        await swap(arr, mid, gt)
        gt--
      }
    }
    setActive({ i: null, j: null, k: null, pivot: null, range: [low, high] })
    return [lt, gt]
  }

  const quickSortOptimized = async (arr, low, high) => {
    while (low < high) {
      const [lt, gt] = await partition3(arr, low, high)
      await quickSortOptimized(arr, low, lt - 1)
      low = gt + 1
    }
  }

  const startSort = async () => {
    if (isSorting) return
    startTimeRef.current = performance.now()
    setElapsedMs(0)
    setIsSorting(true)
    cancelRef.current.cancel = false
    try {
      const arr = [...array]
      if (algo === 'quicksort') {
        await quickSort(arr, 0, arr.length - 1)
      } else {
        await quickSortOptimized(arr, 0, arr.length - 1)
      }
    } catch (e) {
      // cancelled; ignore
    } finally {
      if (startTimeRef.current != null) {
        setElapsedMs(Math.round(performance.now() - startTimeRef.current))
        startTimeRef.current = null
      }
      setActive({ i: null, j: null, k: null, pivot: null, range: null })
      setIsSorting(false)
      cancelRef.current.cancel = false
    }
  }

  const barColor = (idx) => {
    if (active.pivot === idx) return 'bg-rose-500'
    if (active.i === idx || active.j === idx || active.k === idx) return 'bg-amber-400'
    if (active.range && idx >= active.range[0] && idx <= active.range[1]) return 'bg-sky-500'
    return 'bg-slate-400'
  }

  const maxVal = useMemo(() => Math.max(...array, 100), [array])

  return (
    <div className="min-h-dvh flex flex-col bg-slate-900 text-slate-100">
      <header className="px-6 py-4 border-b border-slate-800 flex items-start justify-between gap-4">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="text-xl font-semibold tracking-tight">QuickSort Visualizer</h1>
          <span className="text-sm text-slate-400">Comparing QuickSort vs QuickSort Optimized to visualize how both work</span>
        </div>
        <button
          type="button"
          onClick={() => setShowInfo(true)}
          className="inline-flex items-center gap-2 rounded-md bg-slate-800/60 hover:bg-slate-700 px-3 py-2 text-sm text-slate-200 border border-slate-700"
          aria-label="Show information about 3-way QuickSort"
        >
          <span className="inline-block h-5 w-5 rounded-full bg-sky-600 text-slate-50 text-center leading-5">i</span>
          <span>Info</span>
        </button>
      </header>

      <main className="flex-1 grid grid-rows-[auto_1fr_auto] gap-4 p-4">
        <section className="flex flex-wrap items-center gap-3 rounded-lg bg-slate-800/50 p-3">
          <button
            onClick={regenerate}
            className="px-3 py-2 rounded-md bg-slate-700 hover:bg-slate-600 disabled:opacity-50"
            disabled={isSorting}
          >
            New Array
          </button>

          <button
            onClick={startSort}
            className="px-3 py-2 rounded-md bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50"
            disabled={isSorting}
          >
            Start
          </button>

          <button
            onClick={() => { cancelRef.current.cancel = true; setIsSorting(false) }}
            className="px-3 py-2 rounded-md bg-rose-600 hover:bg-rose-500"
          >
            Stop
          </button>

          <div className="h-6 w-px bg-slate-700 mx-1" />

          <label className="flex items-center gap-2 text-sm">
            <span className="text-slate-300">Algorithm</span>
            <select
              className="bg-slate-700 text-slate-100 rounded px-2 py-1"
              value={algo}
              onChange={(e) => setAlgo(e.target.value)}
              disabled={isSorting}
            >
              <option value="quicksort">QuickSort</option>
              <option value="quicksort-optimized">QuickSort Optimized</option>
            </select>
          </label>

          <label className="flex items-center gap-2 text-sm">
            <span className="text-slate-300">Size</span>
            <input
              type="range"
              min={10}
              max={120}
              value={size}
              onChange={(e) => handleSizeChange(e.target.value)}
              className="accent-sky-400"
            />
            <span className="tabular-nums w-10 text-slate-300 text-right">{size}</span>
          </label>

          <label className="flex items-center gap-2 text-sm">
            <span className="text-slate-300">Speed</span>
            <input
              type="range"
              min={5}
              max={200}
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value))}
              className="accent-emerald-400"
            />
            <span className="tabular-nums w-12 text-slate-300 text-right">{speed}ms</span>
          </label>

          <div className="ml-auto flex items-center gap-4 text-sm text-slate-300">
            <span>Comparisons: <span className="font-semibold text-slate-100">{stats.comparisons}</span></span>
            <span>Swaps: <span className="font-semibold text-slate-100">{stats.swaps}</span></span>
            <span>Time: <span className="font-semibold text-slate-100">{(elapsedMs / 1000).toFixed(2)}s</span></span>
          </div>
        </section>

        <section className="rounded-lg bg-slate-800/40 p-3 overflow-hidden">
          <div className="h-[360px] w-full flex items-end gap-[2px]">
            {array.map((val, idx) => {
              const heightPct = (val / maxVal) * 100
              return (
                <div
                  key={idx}
                  className={`flex-1 ${barColor(idx)} transition-all duration-200 ease-out rounded-t-sm`}
                  style={{ height: `${heightPct}%` }}
                  title={`${val}`}
                />
              )
            })}
          </div>

          <div className="mt-3 text-xs text-slate-400 flex gap-4">
            <Legend color="bg-rose-500" label="Pivot" />
            <Legend color="bg-amber-400" label="Active (compare/swap)" />
            <Legend color="bg-sky-500" label="Current range" />
          </div>
        </section>

        <footer className="text-xs text-slate-400 flex items-center justify-between">
          <span>Tip: Adjust speed and size; Pivot bars are Red; Comparisons Yellow.</span>
          <a
            href="https://github.com/rahulchy960"
            target="_blank"
            rel="noopener noreferrer"
            className="text-slate-300 hover:text-slate-200 underline underline-offset-2"
          >
            github.com/rahulchy960
          </a>
        </footer>
      </main>

      {showInfo && (
        <InfoModal onClose={() => setShowInfo(false)} />
      )}
    </div>
  )
}

const Legend = ({ color, label }) => (
  <div className="flex items-center gap-2">
    <span className={`h-3 w-3 rounded-sm ${color}`} />
    <span>{label}</span>
  </div>
)

export default App

const InfoModal = ({ onClose }) => {
  const stop = (e) => e.stopPropagation()
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="info-title"
        className="max-h-[80vh] w-[min(900px,90vw)] overflow-auto rounded-lg bg-slate-900 border border-slate-700 shadow-xl"
        onClick={stop}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <h2 id="info-title" className="text-lg font-semibold">About QuickSort with Dutch National Flag Algoritm </h2>
          <button
            onClick={onClose}
            className="rounded-md px-2 py-1 text-slate-300 hover:bg-slate-800"
            aria-label="Close"
          >
            ✕
          </button>
        </div>
        <div className="p-5 text-sm leading-6 text-slate-200 space-y-3">
          <p>
            The standard QuickSort algorithm typically selects the first or last element as the pivot in each recursive call and fixes its position. While effective, this approach struggles when the input array contains many duplicate elements. In such cases, QuickSort can degrade to O(n²) time complexity, because equal elements are scattered across recursive calls without being grouped.
          </p>
          <p>
            The optimized QuickSort solves this by partitioning the array into three regions in a single pass: elements less than the pivot, equal to the pivot, and greater than the pivot. This ensures that all duplicates are grouped together, and recursion completely skips over the middle region. As a result:
          </p>
          <ul className="list-disc pl-6 space-y-2">
            <li>
              An array where all elements are identical is sorted in linear time O(n), whereas the normal version would take quadratic time.
            </li>
            <li>
              Even with 50% duplicate elements, the optimized algorithm reduces comparisons drastically—cutting runtime by up to 80% compared to the normal approach.
            </li>
          </ul>
          <p>
            In practice, most real-world data has many repeated values, so Optimized QuickSort makes far fewer comparisons and runs significantly faster. Along with further optimizations like tail call elimination and always recursing on the smaller partition, it also uses less stack space.
          </p>
          <p>
            In short, Optimized QuickSort not only improves efficiency on random data but also eliminates one of the biggest weaknesses of traditional QuickSort: poor performance in the presence of duplicates.
          </p>
        </div>
        <div className="px-5 py-3 border-t border-slate-800 flex justify-end">
          <button onClick={onClose} className="px-3 py-2 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700">Close</button>
        </div>
      </div>
    </div>
  )
}
