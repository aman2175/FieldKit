import { useEffect, useState } from 'react'

type Props = {
  onLogin: (tenant: string, name: string, role: string, techId: string) => void
}

type TechOption = {
  id: string
  name: string
}

export default function Login({ onLogin }: Props) {
  const [tenant, setTenant] = useState('2a2975d4-472a-4748-bf58-66c9ce6649a4')
  const [name, setName] = useState('')
  const [role, setRole] = useState('dispatcher')
  const [techs, setTechs] = useState<TechOption[]>([])
  const [techId, setTechId] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (role !== 'tech' || !tenant) {
      setTechs([])
      setTechId('')
      return
    }
    fetch('http://localhost:8001/techs', {
      headers: { 'X-Tenant-Id': tenant },
    })
      .then((res) => {
        if (!res.ok) throw new Error('Could not load technicians')
        return res.json()
      })
      .then((data: TechOption[]) => {
        setError('')
        setTechs(data)
      })
      .catch(() => setError('Could not load technicians'))
  }, [role, tenant])

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!tenant) return
    if (role === 'tech') {
      const tech = techs.find((row) => row.id === techId)
      if (!tech) return
      onLogin(tenant, tech.name, role, tech.id)
      return
    }
    if (!name) return
    onLogin(tenant, name, role, '')
  }

  return (
    <div className="login">
      <form className="login-card" onSubmit={submit}>
        <div className="login-mark">FK</div>
        <h1 className="login-title">Sign in to Fieldkit</h1>
        <p className="login-sub">Choose dispatcher, technician, or warehouse</p>

        <label className="field">
          <span className="field-label">Tenant ID</span>
          <input
            className="input"
            value={tenant}
            onChange={(e) => setTenant(e.target.value)}
          />
        </label>

        <label className="field">
          <span className="field-label">Role</span>
          <select
            className="input"
            value={role}
            onChange={(e) => setRole(e.target.value)}
          >
            <option value="dispatcher">Dispatcher</option>
            <option value="tech">Technician</option>
            <option value="warehouse">Warehouse</option>
          </select>
        </label>

        {role === 'tech' ? (
          <label className="field">
            <span className="field-label">Who are you?</span>
            <select
              className="input"
              value={techId}
              onChange={(e) => setTechId(e.target.value)}
            >
              <option value="">Select technician…</option>
              {techs.map((tech) => (
                <option key={tech.id} value={tech.id}>{tech.name}</option>
              ))}
            </select>
          </label>
        ) : (
          <label className="field">
            <span className="field-label">Your name</span>
            <input
              className="input"
              value={name}
              placeholder="e.g. Amandeep"
              onChange={(e) => setName(e.target.value)}
            />
          </label>
        )}

        {error && <p className="login-sub">{error}</p>}

        <button
          className="btn btn-primary"
          type="submit"
          disabled={role === 'tech' ? !techId : !name}
        >
          Open Fieldkit
        </button>
      </form>
    </div>
  )
}
