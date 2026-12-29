import { useEffect, useState } from 'react'

type Props = {
  tenant: string
  name: string
  onSignOut: () => void
}

type Job = {
  id: string
  title: string
  status?: string
  reason?: string | null
}

type Tech = {
  id: string
  name: string
  phone: string | null
  active: boolean
}

type Truck = {
  id: string
  label: string
}

type Part = {
  id: string
  name: string
}

type StockRow = {
  part_id: string
  qty: number
}

type AutoAssignMetric = {
  jobs: number
  auto_assigned_jobs: number
  pct_auto_assigned: number | null
}

type OnTimeMetric = {
  jobs_completed: number
  on_time: number
  pct_on_time: number | null
}

type Page = 'queue' | 'jobs' | 'techs' | 'stock' | 'metrics'

function showPct(value: number | null) {
  if (value === null) return '—'
  return `${value}%`
}

function chipClass(status: string) {
  if (status === 'exception') return 'chip chip-warn'
  if (status === 'assigned' || status === 'started' || status === 'completed') {
    return 'chip chip-ok'
  }
  return 'chip'
}

export default function Console({ tenant, name, onSignOut }: Props) {
  const [page, setPage] = useState<Page>('queue')
  const [jobs, setJobs] = useState<Job[]>([])
  const [allJobs, setAllJobs] = useState<Job[]>([])
  const [techs, setTechs] = useState<Tech[]>([])
  const [trucks, setTrucks] = useState<Truck[]>([])
  const [parts, setParts] = useState<Part[]>([])
  const [stock, setStock] = useState<StockRow[]>([])
  const [autoAssign, setAutoAssign] = useState<AutoAssignMetric | null>(null)
  const [onTime, setOnTime] = useState<OnTimeMetric | null>(null)
  const [selectedId, setSelectedId] = useState('')
  const [techId, setTechId] = useState('')
  const [truckId, setTruckId] = useState('')
  const [error, setError] = useState('')

  function loadQueue() {
    fetch('http://localhost:8001/jobs/exceptions', {
      headers: { 'X-Tenant-Id': tenant },
    })
      .then((res) => {
        if (!res.ok) throw new Error('Could not load queue')
        return res.json()
      })
      .then((data: Job[]) => {
        setError('')
        setJobs(data)
      })
      .catch(() => setError('Could not load queue'))
  }

  function loadJobs() {
    fetch('http://localhost:8001/jobs', {
      headers: { 'X-Tenant-Id': tenant },
    })
      .then((res) => {
        if (!res.ok) throw new Error('Could not load jobs')
        return res.json()
      })
      .then((data: Job[]) => {
        setError('')
        setAllJobs(data)
      })
      .catch(() => setError('Could not load jobs'))
  }

  function loadTechs() {
    fetch('http://localhost:8001/techs', {
      headers: { 'X-Tenant-Id': tenant },
    })
      .then((res) => {
        if (!res.ok) throw new Error('Could not load techs')
        return res.json()
      })
      .then((data: Tech[]) => {
        setError('')
        setTechs(data)
      })
      .catch(() => setError('Could not load techs'))
  }

  function loadTrucks() {
    fetch('http://localhost:8001/trucks', {
      headers: { 'X-Tenant-Id': tenant },
    })
      .then((res) => {
        if (!res.ok) throw new Error('Could not load trucks')
        return res.json()
      })
      .then((data: Truck[]) => {
        setError('')
        setTrucks(data)
      })
      .catch(() => setError('Could not load trucks'))
  }

  function loadParts() {
    fetch('http://localhost:8001/parts', {
      headers: { 'X-Tenant-Id': tenant },
    })
      .then((res) => {
        if (!res.ok) throw new Error('Could not load parts')
        return res.json()
      })
      .then((data: Part[]) => setParts(data))
      .catch(() => setError('Could not load parts'))
  }

  function loadStock(id: string) {
    fetch(`http://localhost:8001/trucks/${id}/stock`, {
      headers: { 'X-Tenant-Id': tenant },
    })
      .then((res) => {
        if (!res.ok) throw new Error('Could not load stock')
        return res.json()
      })
      .then((data: StockRow[]) => {
        setError('')
        setStock(data)
      })
      .catch(() => setError('Could not load stock'))
  }

  function loadMetrics() {
    fetch('http://localhost:8001/metrics/pct_auto_assign', {
      headers: { 'X-Tenant-Id': tenant },
    })
      .then((res) => {
        if (!res.ok) throw new Error('Could not load metrics')
        return res.json()
      })
      .then((data: AutoAssignMetric) => {
        setError('')
        setAutoAssign(data)
      })
      .catch(() => setError('Could not load metrics'))

    fetch('http://localhost:8001/metrics/pct_on_time', {
      headers: { 'X-Tenant-Id': tenant },
    })
      .then((res) => {
        if (!res.ok) throw new Error('Could not load metrics')
        return res.json()
      })
      .then((data: OnTimeMetric) => setOnTime(data))
      .catch(() => setError('Could not load metrics'))
  }

  useEffect(() => {
    loadQueue()
    loadJobs()
    loadTechs()
    loadTrucks()
    loadParts()
    loadMetrics()
  }, [tenant])

  function confirm() {
    if (!selectedId || !techId) return
    fetch(
      `http://localhost:8001/jobs/${selectedId}/confirm?technician_id=${techId}`,
      {
        method: 'POST',
        headers: { 'X-Tenant-Id': tenant },
      },
    )
      .then((res) => {
        if (!res.ok) throw new Error('Could not confirm')
        setSelectedId('')
        setTechId('')
        loadQueue()
        loadJobs()
      })
      .catch(() => setError('Could not confirm'))
  }

  function showQueue() {
    setPage('queue')
    setError('')
    loadQueue()
  }

  function showJobs() {
    setPage('jobs')
    setSelectedId('')
    setTechId('')
    setError('')
    loadJobs()
  }

  function showTechs() {
    setPage('techs')
    setSelectedId('')
    setTechId('')
    setError('')
    loadTechs()
  }

  function showStock() {
    setPage('stock')
    setSelectedId('')
    setTechId('')
    setTruckId('')
    setStock([])
    setError('')
    loadTrucks()
    loadParts()
  }

  function pickTruck(id: string) {
    setTruckId(id)
    loadStock(id)
  }

  function showMetrics() {
    setPage('metrics')
    setSelectedId('')
    setTechId('')
    setError('')
    loadMetrics()
  }

  return (
    <div className="shell">
      <aside className="rail">
        <div className="brand">
          <span className="brand-mark">FK</span>
          FIELDKIT
        </div>
        <p className="rail-label">Dispatch</p>
        <button
          className={page === 'queue' ? 'nav-item active' : 'nav-item'}
          onClick={showQueue}
        >
          Exception queue
        </button>
        <button
          className={page === 'jobs' ? 'nav-item active' : 'nav-item'}
          onClick={showJobs}
        >
          Jobs
        </button>
        <button
          className={page === 'techs' ? 'nav-item active' : 'nav-item'}
          onClick={showTechs}
        >
          Technicians
        </button>
        <p className="rail-label">Operations</p>
        <button
          className={page === 'stock' ? 'nav-item active' : 'nav-item'}
          onClick={showStock}
        >
          Stock
        </button>
        <button
          className={page === 'metrics' ? 'nav-item active' : 'nav-item'}
          onClick={showMetrics}
        >
          Metrics
        </button>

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
        {page === 'queue' && (
          <>
            <div className="work-head">
              <div>
                <h1>Exception queue</h1>
                <p className="muted">Jobs the engine will not finish alone.</p>
              </div>
              <span className="chip chip-warn">Needs a person</span>
            </div>

            <section className="board">
              <div className="board-head queue">
                <span>Job</span>
                <span>Reason</span>
                <span>Status</span>
              </div>
              {error && <p className="muted empty">{error}</p>}
              {!error && jobs.length === 0 && (
                <p className="muted empty">Queue is clear.</p>
              )}
              {jobs.map((job) => (
                <button
                  className={selectedId === job.id ? 'board-row queue selected' : 'board-row queue'}
                  key={job.id}
                  onClick={() => setSelectedId(job.id)}
                >
                  <span>{job.title}</span>
                  <span className="muted">{job.reason ?? '—'}</span>
                  <span className="chip chip-warn">exception</span>
                </button>
              ))}
            </section>

            {selectedId && (
              <section className="confirm">
                <p className="muted">
                  Choose a technician for{' '}
                  {jobs.find((job) => job.id === selectedId)?.title ?? 'this job'}
                </p>
                <select
                  className="input"
                  value={techId}
                  onChange={(e) => setTechId(e.target.value)}
                >
                  <option value="">Select…</option>
                  {techs.map((tech) => (
                    <option key={tech.id} value={tech.id}>{tech.name}</option>
                  ))}
                </select>
                <button
                  className="btn btn-primary"
                  onClick={confirm}
                  disabled={!techId}
                >
                  Confirm assignment
                </button>
              </section>
            )}
          </>
        )}

        {page === 'jobs' && (
          <>
            <div className="work-head">
              <div>
                <h1>Jobs</h1>
                <p className="muted">Every job for this company.</p>
              </div>
              <span className="chip">{allJobs.length} jobs</span>
            </div>

            <section className="board">
              <div className="board-head">
                <span>Job</span>
                <span>Status</span>
              </div>
              {error && <p className="muted empty">{error}</p>}
              {!error && allJobs.length === 0 && (
                <p className="muted empty">No jobs yet.</p>
              )}
              {allJobs.map((job) => (
                <div className="board-row" key={job.id}>
                  <span>{job.title}</span>
                  <span className={chipClass(job.status ?? '')}>
                    {job.status}
                  </span>
                </div>
              ))}
            </section>
          </>
        )}

        {page === 'techs' && (
          <>
            <div className="work-head">
              <div>
                <h1>Technicians</h1>
                <p className="muted">People who can take a job.</p>
              </div>
              <span className="chip">{techs.length} techs</span>
            </div>

            <section className="board">
              <div className="board-head cols-3">
                <span>Name</span>
                <span>Phone</span>
                <span>Status</span>
              </div>
              {error && <p className="muted empty">{error}</p>}
              {!error && techs.length === 0 && (
                <p className="muted empty">No technicians yet.</p>
              )}
              {techs.map((tech) => (
                <div className="board-row cols-3" key={tech.id}>
                  <span>{tech.name}</span>
                  <span className="muted">{tech.phone ?? '—'}</span>
                  <span className={tech.active ? 'chip chip-ok' : 'chip'}>
                    {tech.active ? 'active' : 'inactive'}
                  </span>
                </div>
              ))}
            </section>
          </>
        )}

        {page === 'stock' && (
          <>
            <div className="work-head">
              <div>
                <h1>Stock</h1>
                <p className="muted">Parts on each van.</p>
              </div>
              <span className="chip">{trucks.length} vans</span>
            </div>

            <section className="board">
              <div className="board-head">
                <span>Van</span>
                <span>Stock</span>
              </div>
              {error && <p className="muted empty">{error}</p>}
              {!error && trucks.length === 0 && (
                <p className="muted empty">No vans yet.</p>
              )}
              {trucks.map((truck) => (
                <button
                  className={truckId === truck.id ? 'board-row selected' : 'board-row'}
                  key={truck.id}
                  onClick={() => pickTruck(truck.id)}
                >
                  <span>{truck.label}</span>
                  <span className="chip">van</span>
                </button>
              ))}
            </section>

            {truckId && (
              <section className="board stock-board">
                <div className="board-head">
                  <span>
                    {trucks.find((truck) => truck.id === truckId)?.label ?? 'Van'} parts
                  </span>
                  <span>Qty</span>
                </div>
                {!error && stock.length === 0 && (
                  <p className="muted empty">This van is empty.</p>
                )}
                {stock.map((row) => (
                  <div className="board-row" key={row.part_id}>
                    <span>
                      {parts.find((part) => part.id === row.part_id)?.name ?? row.part_id}
                    </span>
                    <span className="chip">{row.qty}</span>
                  </div>
                ))}
              </section>
            )}
          </>
        )}

        {page === 'metrics' && (
          <>
            <div className="work-head">
              <div>
                <h1>Metrics</h1>
                <p className="muted">Warehouse numbers from dbt. The screen does not count jobs.</p>
              </div>
              <span className="chip">dbt</span>
            </div>

            {error && <p className="muted empty">{error}</p>}

            <section className="metrics">
              <article className="metric-card">
                <p className="muted">Auto-assigned</p>
                <p className="metric-value">{showPct(autoAssign?.pct_auto_assigned ?? null)}</p>
                <p className="muted">
                  {autoAssign
                    ? `${autoAssign.auto_assigned_jobs} of ${autoAssign.jobs} jobs`
                    : 'Loading…'}
                </p>
              </article>
              <article className="metric-card">
                <p className="muted">On time</p>
                <p className="metric-value">{showPct(onTime?.pct_on_time ?? null)}</p>
                <p className="muted">
                  {onTime
                    ? `${onTime.on_time} of ${onTime.jobs_completed} completed`
                    : 'Loading…'}
                </p>
              </article>
            </section>
          </>
        )}
      </main>
    </div>
  )
}
