import { useState } from 'react'
import Login from './Login.tsx'
import Console from './Console.tsx'

export default function App() {
  const [tenant, setTenant] = useState<string>(
    () => localStorage.getItem('fk.tenant') ?? ''
  )
  const [name, setName] = useState<string>(
    () => localStorage.getItem('fk.name') ?? ''
  )

  function handleLogin(t: string, n: string) {
    localStorage.setItem('fk.tenant', t)
    localStorage.setItem('fk.name', n)
    setTenant(t)
    setName(n)
  }

  function handleSignOut() {
    localStorage.removeItem('fk.tenant')
    localStorage.removeItem('fk.name')
    setTenant('')
    setName('')
  }

  if (!tenant || !name) {
    return <Login onLogin={handleLogin} />
  }

  return <Console tenant={tenant} name={name} onSignOut={handleSignOut} />
}