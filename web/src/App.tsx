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
  const [techId, setTechId] = useState<string>(
    () => localStorage.getItem('fk.techId') ?? ''
  )

  function handleLogin(t: string, n: string, r: string, id: string) {
    localStorage.setItem('fk.tenant', t)
    localStorage.setItem('fk.name', n)
    localStorage.setItem('fk.role', r)
    localStorage.setItem('fk.techId', id)
    setTenant(t)
    setName(n)
    setRole(r)
    setTechId(id)
  }

  function handleSignOut() {
    localStorage.removeItem('fk.tenant')
    localStorage.removeItem('fk.name')
    localStorage.removeItem('fk.role')
    localStorage.removeItem('fk.techId')
    setTenant('')
    setName('')
    setRole('dispatcher')
    setTechId('')
  }

  if (!tenant || !name) {
    return <Login onLogin={handleLogin} />
  }

  if (role === 'tech') {
    if (!techId) return <Login onLogin={handleLogin} />
    return (
      <Tech
        tenant={tenant}
        name={name}
        techId={techId}
        onSignOut={handleSignOut}
      />
    )
  }

  if (role === 'warehouse') {
    return <Warehouse tenant={tenant} name={name} onSignOut={handleSignOut} />
  }

  return <Console tenant={tenant} name={name} onSignOut={handleSignOut} />
}
