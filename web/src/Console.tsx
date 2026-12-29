type Props = {
  
  tenant: string
  name: string
  onSignOut: () => void
}

export default function Console({ tenant, name, onSignOut }: Props) {
  return (
    <div className="shell">
      <aside className="rail">
        <div className="brand">
          <span className="brand-mark">FK</span>
          FIELDKIT
        </div>
        <p className="rail-label">Dispatch</p>
        <a className="nav-item active" href="#queue">Exception queue</a>
        <a className="nav-item" href="#jobs">Jobs</a>
        <a className="nav-item" href="#techs">Technicians</a>
        <p className="rail-label">Operations</p>
        <a className="nav-item" href="#stock">Stock</a>
        <a className="nav-item" href="#metrics">Metrics</a>

        <div className="rail-foot">
          <div className="who">{name}</div>
          <div>Tenant {tenant.slice(0, 8)}…</div>
          <button className="linkish" onClick={onSignOut}>Sign out</button>
        </div>
      </aside>

      <header className="topbar">
        <div className="muted">Northline HVAC</div>
        <span className="chip">Dispatcher</span>
      </header>

      <main className="work">
        <div className="work-head">
          <div>
            <h1>Exception queue</h1>
            <p className="muted">Jobs the engine will not finish alone.</p>
          </div>
          <span className="chip chip-warn">Needs a person</span>
        </div>

        <section className="board">
          <div className="board-head">
            <span>Job</span>
            <span>Status</span>
          </div>
          <p className="muted empty">Queue loads here.</p>
        </section>
      </main>
    </div>
  )
}
