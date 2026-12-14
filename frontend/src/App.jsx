import { useState } from 'react'

function App() {
  const [count, setCount] = useState(0)

  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-6 bg-zinc-950 px-6 text-zinc-100">
      <div className="text-center">
        <p className="text-sm font-medium tracking-wide text-violet-400">
          React, Vite, and Tailwind CSS
        </p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight">Frontend</h1>
      </div>
      <button
        type="button"
        className="rounded-full bg-violet-500 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-violet-400"
        onClick={() => setCount((count) => count + 1)}
      >
        Count is {count}
      </button>
    </main>
  )
}

export default App
