import { useEffect, useState } from 'react'
import { CrewApp } from './app/Crew'
import { Landing } from './components/Landing'

function useRoute() {
  const [hash, setHash] = useState(window.location.hash)
  useEffect(() => {
    const on = () => setHash(window.location.hash)
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return hash.startsWith('#/app') ? 'app' : 'home'
}

export default function App() {
  const route = useRoute()
  if (route === 'app') return <CrewApp />
  return <Landing />
}
