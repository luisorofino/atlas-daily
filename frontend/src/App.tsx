import { useEffect, useState } from 'react'

type Backend = 'checking' | 'reachable' | 'unreachable'

const messages: Record<Backend, string> = {
  checking: 'Checking the backend…',
  reachable: 'The backend is reachable.',
  unreachable: 'The backend is not reachable.',
}

export default function App() {
  const [backend, setBackend] = useState<Backend>('checking')

  useEffect(() => {
    fetch('/api/health')
      .then((response) => setBackend(response.ok ? 'reachable' : 'unreachable'))
      .catch(() => setBackend('unreachable'))
  }, [])

  return (
    <main>
      <h1>Atlas Daily</h1>
      <p>{messages[backend]}</p>
    </main>
  )
}
