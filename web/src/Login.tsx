import { useState } from 'react'

type Props = {
  onLogin: (tenant: string, name: string, role: string) => void
}

export default function Login({ onLogin }: Props) {
  const [tenant, setTenant] = useState('2a2975d4-472a-4748-bf58-66c9ce6649a4')
  const [name, setName] = useState('')
  const [role, setRole] = useState('dispatcher')

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!tenant || !name) return
    onLogin(tenant, name, role)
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
          <span className="field-label">Your name</span>
          <input
            className="input"
            value={name}
            placeholder="e.g. Amandeep"
            onChange={(e) => setName(e.target.value)}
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

        <button className="btn btn-primary" type="submit">
          Open Fieldkit
        </button>
      </form>
    </div>
  )
}
