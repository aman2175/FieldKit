import { useState } from 'react'
import Login from './Login.tsx'
import Console from './Console.tsx'
import Tech from './Tech.tsx'
import Warehouse from './Warehouse.tsx'

export default function App() {
  const [tenant, setTenant] = useState<string>(
    () => localStorage.getItem('fk.tenant') ?? ''
  )
  const [name, setName] = useState<string>(
    () => localStorage.getItem('fk.name') ?? ''
  )
  const [role, setRole] = useState<string>(
    () => localStorage.getItem('fk.role') ?? 'dispatcher'
  )

  function handleLogin(t: string, n: string, r: string) {
    localStorage.setItem('fk.tenant', t)
    localStorage.setItem('fk.name', n)
    localStorage.setItem('fk.role', r)
    setTenant(t)
    setName(n)
    setRole(r)
  }

  function handleSignOut() {
    localStorage.removeItem('fk.tenant')
    localStorage.removeItem('fk.name')
    localStorage.removeItem('fk.role')
    setTenant('')
    setName('')
    setRole('dispatcher')
  }

  if (!tenant || !name) {
    return <Login onLogin={handleLogin} />
  }

  if (role === 'tech') {
    return <Tech tenant={tenant} name={name} onSignOut={handleSignOut} />
  }

  if (role === 'warehouse') {
    return <Warehouse tenant={tenant} name={name} onSignOut={handleSignOut} />
  }

  return <Console tenant={tenant} name={name} onSignOut={handleSignOut} />
}
