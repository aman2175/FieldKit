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
  customer_name?: string | null
  site_address?: string | null
  sla_due_at?: string | null
  assigned_tech_id?: string | null
  assigned_tech_name?: string | null
  assigned_by?: string | null
}

type Tech = {
  id: string
  name: string
  phone: string | null
  active: boolean
  truck_id: string | null
}

type Truck = {
  id: string
  label: string
  tech_id: string | null
  tech_name: string | null
  part_qty: number
}

type Customer = {
  id: string
  name: string
}

type Site = {
  id: string
  customer_id: string
  address: string
}

type Skill = {
  id: string
  name: string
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

type Shift = {
  id: string
  technician_id: string
  starts_at: string
  ends_at: string
}

type JobDetail = {
  id: string
  title: string
  status: string
  job_type: string
  customer_id: string | null
  site_id: string | null
  skill_id: string | null
  assigned_tech_id: string | null
  sla_due_at: string | null
  customer_name: string | null
  customer_phone: string | null
  customer_email: string | null
  site_address: string | null
  site_lat: number | null
  site_lon: number | null
  site_ready: boolean | null
  skill_name: string | null
  reason: string | null
  assigned_tech_name: string | null
  assigned_by: string | null
}

type JobNote = {
  id: string
  actor: string
  body: string
  created_at: string
}

type JobPartNeed = {
  id: string
  part_id: string
  part_name: string
  created_at: string
}

type Page = 'queue' | 'jobs' | 'techs' | 'customers' | 'shifts' | 'stock' | 'metrics'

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

function assignedByLabel(value: string | null | undefined) {
  if (value === 'engine') return 'Engine'
  if (value === 'dispatcher') return 'Dispatcher'
  return '—'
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
  const [customers, setCustomers] = useState<Customer[]>([])
  const [sites, setSites] = useState<Site[]>([])
  const [skills, setSkills] = useState<Skill[]>([])
  const [showNewJob, setShowNewJob] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newCustomerId, setNewCustomerId] = useState('')
  const [newSiteId, setNewSiteId] = useState('')
  const [newSkillId, setNewSkillId] = useState('')
  const [newSla, setNewSla] = useState('')
  const [showNewTech, setShowNewTech] = useState(false)
  const [newTechName, setNewTechName] = useState('')
  const [newTechEmail, setNewTechEmail] = useState('')
  const [newTechPhone, setNewTechPhone] = useState('')
  const [newTechTruckId, setNewTechTruckId] = useState('')
  const [newTechSkillId, setNewTechSkillId] = useState('')
  const [showNewVan, setShowNewVan] = useState(false)
  const [newVanLabel, setNewVanLabel] = useState('')
  const [selectedTechId, setSelectedTechId] = useState('')
  const [assignVanId, setAssignVanId] = useState('')
  const [assignTechId, setAssignTechId] = useState('')
  const [techSkills, setTechSkills] = useState<Record<string, string[]>>({})
  const [showNewSkill, setShowNewSkill] = useState(false)
  const [newSkillName, setNewSkillName] = useState('')
  const [showNewCustomer, setShowNewCustomer] = useState(false)
  const [newCustName, setNewCustName] = useState('')
  const [newCustPhone, setNewCustPhone] = useState('')
  const [newCustEmail, setNewCustEmail] = useState('')
  const [newCustAddress, setNewCustAddress] = useState('')
  const [shifts, setShifts] = useState<Shift[]>([])
  const [showNewShift, setShowNewShift] = useState(false)
  const [newShiftTechId, setNewShiftTechId] = useState('')
  const [newShiftStart, setNewShiftStart] = useState('')
  const [newShiftEnd, setNewShiftEnd] = useState('')
  const [jobStatusFilter, setJobStatusFilter] = useState('')
  const [detailJobId, setDetailJobId] = useState('')
  const [jobDetail, setJobDetail] = useState<JobDetail | null>(null)
  const [jobNotes, setJobNotes] = useState<JobNote[]>([])
  const [jobPartNeeds, setJobPartNeeds] = useState<JobPartNeed[]>([])
  const [newNoteBody, setNewNoteBody] = useState('')
  const [newPartNeedId, setNewPartNeedId] = useState('')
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

  function loadJobs(status = jobStatusFilter) {
    const url = status
      ? `http://localhost:8001/jobs?status=${status}`
      : 'http://localhost:8001/jobs'
    fetch(url, {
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
        return Promise.all(
          data.map((tech) =>
            fetch(`http://localhost:8001/techs/${tech.id}/skills`, {
              headers: { 'X-Tenant-Id': tenant },
            })
              .then((res) => (res.ok ? res.json() : []))
              .then((rows: { skill_id: string }[]) => [
                tech.id,
                rows.map((r) => r.skill_id),
              ] as [string, string[]]),
          ),
        )
      })
      .then((entries) => {
        if (!entries) return
        setTechSkills(Object.fromEntries(entries))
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

  function loadShifts() {
    fetch('http://localhost:8001/shifts', {
      headers: { 'X-Tenant-Id': tenant },
    })
      .then((res) => {
        if (!res.ok) throw new Error('Could not load shifts')
        return res.json()
      })
      .then((data: Shift[]) => setShifts(data))
      .catch(() => setError('Could not load shifts'))
  }

  function openJobDetail(id: string) {
    setDetailJobId(id)
    setJobDetail(null)
    setJobNotes([])
    setJobPartNeeds([])
    setNewNoteBody('')
    setNewPartNeedId('')
    Promise.all([
      fetch(`http://localhost:8001/jobs/${id}`, {
        headers: { 'X-Tenant-Id': tenant },
      }),
      fetch(`http://localhost:8001/jobs/${id}/notes`, {
        headers: { 'X-Tenant-Id': tenant },
      }),
      fetch(`http://localhost:8001/jobs/${id}/part-needs`, {
        headers: { 'X-Tenant-Id': tenant },
      }),
    ])
      .then(async ([detailRes, notesRes, needsRes]) => {
        if (!detailRes.ok || !notesRes.ok || !needsRes.ok) {
          throw new Error('Could not load job detail')
        }
        setJobDetail(await detailRes.json())
        setJobNotes(await notesRes.json())
        setJobPartNeeds(await needsRes.json())
      })
      .catch(() => setError('Could not load job detail'))
  }

  function closeJobDetail() {
    setDetailJobId('')
    setJobDetail(null)
    setJobNotes([])
    setJobPartNeeds([])
  }

  function addNote(e: React.FormEvent) {
    e.preventDefault()
    if (!detailJobId || !newNoteBody) return
    fetch(`http://localhost:8001/jobs/${detailJobId}/notes`, {
      method: 'POST',
      headers: {
        'X-Tenant-Id': tenant,
        'X-Actor': 'dispatcher',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ body: newNoteBody }),
    })
      .then((res) => {
        if (!res.ok) throw new Error('Could not add note')
        setNewNoteBody('')
        openJobDetail(detailJobId)
      })
      .catch(() => setError('Could not add note'))
  }

  function addPartNeed(e: React.FormEvent) {
    e.preventDefault()
    if (!detailJobId || !newPartNeedId) return
    fetch(`http://localhost:8001/jobs/${detailJobId}/part-needs`, {
      method: 'POST',
      headers: {
        'X-Tenant-Id': tenant,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ part_id: newPartNeedId }),
    })
      .then((res) => {
        if (!res.ok) throw new Error('Could not add part need')
        setNewPartNeedId('')
        openJobDetail(detailJobId)
      })
      .catch(() => setError('Could not add part need'))
  }

  function replan() {
    if (!detailJobId) return
    fetch(`http://localhost:8001/jobs/${detailJobId}/replan`, {
      method: 'POST',
      headers: { 'X-Tenant-Id': tenant },
    })
      .then((res) => {
        if (!res.ok) throw new Error('Could not replan')
        openJobDetail(detailJobId)
        loadQueue()
        loadJobs()
      })
      .catch(() => setError('Could not replan'))
  }

  function loadNewJobOptions() {
    fetch('http://localhost:8001/customers', {
      headers: { 'X-Tenant-Id': tenant },
    })
      .then((res) => res.json())
      .then((data: Customer[]) => setCustomers(data))
      .catch(() => setError('Could not load customers'))

    fetch('http://localhost:8001/sites', {
      headers: { 'X-Tenant-Id': tenant },
    })
      .then((res) => res.json())
      .then((data: Site[]) => setSites(data))
      .catch(() => setError('Could not load sites'))

    fetch('http://localhost:8001/skills', {
      headers: { 'X-Tenant-Id': tenant },
    })
      .then((res) => res.json())
      .then((data: Skill[]) => setSkills(data))
      .catch(() => setError('Could not load skills'))
  }

  useEffect(() => {
    loadQueue()
    loadJobs()
    loadTechs()
    loadTrucks()
    loadParts()
    loadMetrics()
    loadNewJobOptions()
    loadShifts()
  }, [tenant])

  function confirm() {
    const jobId = selectedId || detailJobId
    if (!jobId || !techId) return
    fetch(
      `http://localhost:8001/jobs/${jobId}/confirm?technician_id=${techId}`,
      {
        method: 'POST',
        headers: { 'X-Tenant-Id': tenant },
      },
    )
      .then((res) => {
        if (!res.ok) throw new Error('Could not confirm')
        setSelectedId('')
        setTechId('')
        closeJobDetail()
        loadQueue()
        loadJobs()
      })
      .catch(() => setError('Could not confirm'))
  }

  function showQueue() {
    setPage('queue')
    setSelectedId('')
    setTechId('')
    setError('')
    closeJobDetail()
    loadQueue()
    loadTechs()
  }

  function showJobs() {
    setPage('jobs')
    setSelectedId('')
    setTechId('')
    setError('')
    closeJobDetail()
    loadJobs(jobStatusFilter)
    loadTechs()
  }

  function pickJobStatus(status: string) {
    setJobStatusFilter(status)
    closeJobDetail()
    loadJobs(status)
  }

  function showTechs() {
    setPage('techs')
    setSelectedId('')
    setTechId('')
    setSelectedTechId('')
    setError('')
    loadTechs()
    loadTrucks()
  }

  function showCustomers() {
    setPage('customers')
    setError('')
    loadNewJobOptions()
  }

  function showShifts() {
    setPage('shifts')
    setError('')
    loadShifts()
    loadTechs()
  }

  function showStock() {
    setPage('stock')
    setSelectedId('')
    setTechId('')
    setTruckId('')
    setStock([])
    setAssignTechId('')
    setError('')
    loadTrucks()
    loadParts()
    loadTechs()
  }

  function pickTruck(id: string) {
    setTruckId(id)
    const truck = trucks.find((row) => row.id === id)
    setAssignTechId(truck?.tech_id ?? '')
    loadStock(id)
  }

  function createVan(e: React.FormEvent) {
    e.preventDefault()
    if (!newVanLabel) return
    fetch('http://localhost:8001/trucks', {
      method: 'POST',
      headers: {
        'X-Tenant-Id': tenant,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ label: newVanLabel }),
    })
      .then((res) => {
        if (!res.ok) throw new Error('Could not create van')
        setNewVanLabel('')
        setShowNewVan(false)
        loadTrucks()
      })
      .catch(() => setError('Could not create van'))
  }

  function assignVan(techId: string, vanId: string) {
    if (!techId) return
    fetch(`http://localhost:8001/techs/${techId}/van`, {
      method: 'POST',
      headers: {
        'X-Tenant-Id': tenant,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ truck_id: vanId || null }),
    })
      .then((res) => {
        if (!res.ok) throw new Error('Could not assign van')
        loadTechs()
        loadTrucks()
      })
      .catch(() => setError('Could not assign van'))
  }

  function showMetrics() {
    setPage('metrics')
    setSelectedId('')
    setTechId('')
    setError('')
    loadMetrics()
  }

  function createJob(e: React.FormEvent) {
    e.preventDefault()
    if (!newTitle || !newCustomerId || !newSiteId || !newSkillId || !newSla) return
    fetch('http://localhost:8001/jobs', {
      method: 'POST',
      headers: {
        'X-Tenant-Id': tenant,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title: newTitle,
        customer_id: newCustomerId,
        site_id: newSiteId,
        skill_id: newSkillId,
        sla_due_at: new Date(newSla).toISOString(),
        job_type: 'repair',
      }),
    })
      .then((res) => {
        if (!res.ok) throw new Error('Could not create job')
        return res.json()
      })
      .then((data: { job_id: string }) =>
        fetch(`http://localhost:8001/jobs/${data.job_id}/assign`, {
          method: 'POST',
          headers: { 'X-Tenant-Id': tenant },
        }),
      )
      .then((res) => {
        if (!res.ok) throw new Error('Could not assign job')
        setNewTitle('')
        setNewCustomerId('')
        setNewSiteId('')
        setNewSkillId('')
        setNewSla('')
        setShowNewJob(false)
        loadQueue()
        loadJobs()
      })
      .catch(() => setError('Could not create job'))
  }

  function createTech(e: React.FormEvent) {
    e.preventDefault()
    if (!newTechName || !newTechEmail || !newTechPhone) return
    fetch('http://localhost:8001/techs', {
      method: 'POST',
      headers: {
        'X-Tenant-Id': tenant,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: newTechName,
        email: newTechEmail,
        phone: newTechPhone,
        truck_id: newTechTruckId || null,
      }),
    })
      .then((res) => {
        if (!res.ok) throw new Error('Could not create tech')
        return res.json()
      })
      .then((data: { tech_id: string }) => {
        if (!newTechSkillId) return null
        return fetch(`http://localhost:8001/techs/${data.tech_id}/skills`, {
          method: 'POST',
          headers: {
            'X-Tenant-Id': tenant,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ skill_id: newTechSkillId }),
        }).then((res) => {
          if (!res.ok) throw new Error('Could not attach skill')
        })
      })
      .then(() => {
        setNewTechName('')
        setNewTechEmail('')
        setNewTechPhone('')
        setNewTechTruckId('')
        setNewTechSkillId('')
        setShowNewTech(false)
        loadTechs()
      })
      .catch(() => setError('Could not create tech'))
  }

  function createSkill(e: React.FormEvent) {
    e.preventDefault()
    if (!newSkillName) return
    fetch('http://localhost:8001/skills', {
      method: 'POST',
      headers: {
        'X-Tenant-Id': tenant,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: newSkillName }),
    })
      .then((res) => {
        if (!res.ok) throw new Error('Could not create skill')
        setNewSkillName('')
        setShowNewSkill(false)
        loadNewJobOptions()
      })
      .catch(() => setError('Could not create skill'))
  }

  function createCustomer(e: React.FormEvent) {
    e.preventDefault()
    if (!newCustName || !newCustAddress) return
    fetch('http://localhost:8001/customers', {
      method: 'POST',
      headers: {
        'X-Tenant-Id': tenant,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: newCustName,
        phone: newCustPhone || null,
        email: newCustEmail || null,
      }),
    })
      .then((res) => {
        if (!res.ok) throw new Error('Could not create customer')
        return res.json()
      })
      .then((data: { customer_id: string }) =>
        fetch('http://localhost:8001/sites', {
          method: 'POST',
          headers: {
            'X-Tenant-Id': tenant,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            customer_id: data.customer_id,
            address: newCustAddress,
          }),
        }),
      )
      .then((res) => {
        if (res.status === 422) throw new Error('Address not found')
        if (!res.ok) throw new Error('Could not create site')
        setNewCustName('')
        setNewCustPhone('')
        setNewCustEmail('')
        setNewCustAddress('')
        setShowNewCustomer(false)
        loadNewJobOptions()
      })
      .catch((err: Error) =>
        setError(err.message === 'Address not found' ? err.message : 'Could not create customer'),
      )
  }

  function createShift(e: React.FormEvent) {
    e.preventDefault()
    if (!newShiftTechId || !newShiftStart || !newShiftEnd) return
    fetch('http://localhost:8001/shifts', {
      method: 'POST',
      headers: {
        'X-Tenant-Id': tenant,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        technician_id: newShiftTechId,
        starts_at: new Date(newShiftStart).toISOString(),
        ends_at: new Date(newShiftEnd).toISOString(),
      }),
    })
      .then((res) => {
        if (!res.ok) throw new Error('Could not create shift')
        setNewShiftTechId('')
        setNewShiftStart('')
        setNewShiftEnd('')
        setShowNewShift(false)
        loadShifts()
      })
      .catch(() => setError('Could not create shift'))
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
        <button
          className={page === 'customers' ? 'nav-item active' : 'nav-item'}
          onClick={showCustomers}
        >
          Customers
        </button>
        <button
          className={page === 'shifts' ? 'nav-item active' : 'nav-item'}
          onClick={showShifts}
        >
          Shifts
        </button>
        <p className="rail-label">Operations</p>
        <button
          className={page === 'stock' ? 'nav-item active' : 'nav-item'}
          onClick={showStock}
        >
          Vans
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
                <span>Job ID</span>
                <span>Job</span>
                <span>Reason</span>
                <span>Customer</span>
                <span>Location</span>
              </div>
              {error && <p className="muted empty">{error}</p>}
              {!error && jobs.length === 0 && (
                <p className="muted empty">Queue is clear.</p>
              )}
              {jobs.map((job) => (
                <button
                  className={selectedId === job.id ? 'board-row queue selected' : 'board-row queue'}
                  key={job.id}
                  onClick={() => {
                    setSelectedId(job.id)
                    setTechId('')
                    openJobDetail(job.id)
                  }}
                >
                  <span className="job-id">{job.id.slice(0, 8)}</span>
                  <span>{job.title}</span>
                  <span className="chip chip-warn">{job.reason ?? '—'}</span>
                  <span>{job.customer_name ?? '—'}</span>
                  <span className="muted">{job.site_address ?? '—'}</span>
                </button>
              ))}
            </section>

            {selectedId && (
              <section className="detail">
                <div className="detail-head">
                  <div>
                    <h2>{jobDetail?.title ?? '…'}</h2>
                    <p className="muted">
                      {jobDetail
                        ? `${jobDetail.status} · ${jobDetail.job_type}`
                        : 'loading…'}
                    </p>
                  </div>
                  <div className="work-head-actions">
                    {jobDetail?.status === 'exception' && (
                      <button className="btn wh-add" onClick={replan}>
                        Replan
                      </button>
                    )}
                    <button
                      className="btn wh-add"
                      onClick={() => {
                        setSelectedId('')
                        setTechId('')
                        closeJobDetail()
                      }}
                    >
                      Close
                    </button>
                  </div>
                </div>

                {jobDetail && (
                  <dl className="detail-grid">
                    <dt>Job ID</dt>
                    <dd className="job-id">{jobDetail.id}</dd>
                    <dt>Customer</dt>
                    <dd>
                      {jobDetail.customer_name ?? '—'}
                      {jobDetail.customer_phone
                        ? ` · ${jobDetail.customer_phone}`
                        : ''}
                    </dd>
                    <dt>Location</dt>
                    <dd>
                      {jobDetail.site_address ?? '—'}
                      {jobDetail.site_lat != null && jobDetail.site_lon != null
                        ? ` · ${jobDetail.site_lat}, ${jobDetail.site_lon}`
                        : ''}
                    </dd>
                    <dt>Skill</dt>
                    <dd>{jobDetail.skill_name ?? '—'}</dd>
                    <dt>SLA</dt>
                    <dd>
                      {jobDetail.sla_due_at
                        ? new Date(jobDetail.sla_due_at).toLocaleString()
                        : '—'}
                    </dd>
                    <dt>Reason</dt>
                    <dd>
                      <span className="chip chip-warn">
                        {jobDetail.reason ?? '—'}
                      </span>
                    </dd>
                    <dt>Assigned tech</dt>
                    <dd>
                      {jobDetail.assigned_tech_name
                        ?? (jobDetail.assigned_tech_id
                          ? techs.find((t) => t.id === jobDetail.assigned_tech_id)
                              ?.name ?? jobDetail.assigned_tech_id.slice(0, 8)
                          : '—')}
                    </dd>
                    <dt>Assigned by</dt>
                    <dd>{assignedByLabel(jobDetail.assigned_by)}</dd>
                  </dl>
                )}

                <h3>Assign a technician</h3>
                <div className="confirm">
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
                </div>

                <h3>Notes</h3>
                {jobNotes.length === 0 && (
                  <p className="muted empty">No notes yet.</p>
                )}
                {jobNotes.map((note) => (
                  <div className="note" key={note.id}>
                    <p className="muted small">
                      {note.actor} · {new Date(note.created_at).toLocaleString()}
                    </p>
                    <p>{note.body}</p>
                  </div>
                ))}
                <form className="confirm" onSubmit={addNote}>
                  <input
                    className="input"
                    placeholder="Add a note"
                    value={newNoteBody}
                    onChange={(e) => setNewNoteBody(e.target.value)}
                  />
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={!newNoteBody}
                  >
                    Add note
                  </button>
                </form>

                <h3>Part needs</h3>
                {jobPartNeeds.length === 0 && (
                  <p className="muted empty">Nothing needed.</p>
                )}
                {jobPartNeeds.map((need) => (
                  <div className="note" key={need.id}>
                    <p>
                      {need.part_name}
                      <span className="muted small">
                        {' '}
                        · {new Date(need.created_at).toLocaleString()}
                      </span>
                    </p>
                  </div>
                ))}
                <form className="confirm" onSubmit={addPartNeed}>
                  <select
                    className="input"
                    value={newPartNeedId}
                    onChange={(e) => setNewPartNeedId(e.target.value)}
                  >
                    <option value="">Part…</option>
                    {parts.map((part) => (
                      <option key={part.id} value={part.id}>
                        {part.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={!newPartNeedId}
                  >
                    Add need
                  </button>
                </form>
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
              <button
                className="btn btn-primary wh-add"
                onClick={() => setShowNewJob((prev) => !prev)}
              >
                {showNewJob ? 'Close' : 'New job'}
              </button>
            </div>

            <div className="filters">
              {['', 'open', 'exception', 'assigned', 'started', 'completed'].map(
                (status) => (
                  <button
                    key={status || 'all'}
                    className={
                      jobStatusFilter === status
                        ? 'filter-chip active'
                        : 'filter-chip'
                    }
                    onClick={() => pickJobStatus(status)}
                  >
                    {status || 'All'}
                  </button>
                ),
              )}
            </div>

            {showNewJob && (
              <form className="confirm" onSubmit={createJob}>
                <input
                  className="input"
                  placeholder="Title, e.g. AC not cooling"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                />
                <select
                  className="input"
                  value={newCustomerId}
                  onChange={(e) => {
                    setNewCustomerId(e.target.value)
                    setNewSiteId('')
                  }}
                >
                  <option value="">Customer…</option>
                  {customers.map((cust) => (
                    <option key={cust.id} value={cust.id}>{cust.name}</option>
                  ))}
                </select>
                <select
                  className="input"
                  value={newSiteId}
                  onChange={(e) => setNewSiteId(e.target.value)}
                >
                  <option value="">Site…</option>
                  {sites
                    .filter((site) => !newCustomerId || site.customer_id === newCustomerId)
                    .map((site) => (
                      <option key={site.id} value={site.id}>{site.address}</option>
                    ))}
                </select>
                <select
                  className="input"
                  value={newSkillId}
                  onChange={(e) => setNewSkillId(e.target.value)}
                >
                  <option value="">Skill…</option>
                  {skills.map((skill) => (
                    <option key={skill.id} value={skill.id}>{skill.name}</option>
                  ))}
                </select>
                <input
                  className="input"
                  type="datetime-local"
                  value={newSla}
                  onChange={(e) => setNewSla(e.target.value)}
                />
                <button
                  className="btn btn-primary"
                  type="submit"
                  disabled={
                    !newTitle ||
                    !newCustomerId ||
                    !newSiteId ||
                    !newSkillId ||
                    !newSla
                  }
                >
                  Create and run engine
                </button>
              </form>
            )}

            <section className="board">
              <div className="board-head jobs">
                <span>Job ID</span>
                <span>Job</span>
                <span>Status</span>
                <span>Assigned by</span>
                <span>Customer</span>
                <span>Location</span>
              </div>
              {error && <p className="muted empty">{error}</p>}
              {!error && allJobs.length === 0 && (
                <p className="muted empty">No jobs yet.</p>
              )}
              {allJobs.map((job) => (
                <button
                  className={
                    detailJobId === job.id
                      ? 'board-row jobs selected'
                      : 'board-row jobs'
                  }
                  key={job.id}
                  onClick={() => {
                    setSelectedId(job.id)
                    setTechId('')
                    openJobDetail(job.id)
                  }}
                >
                  <span className="job-id">{job.id.slice(0, 8)}</span>
                  <span>{job.title}</span>
                  <span className={chipClass(job.status ?? '')}>
                    {job.status}
                  </span>
                  <span className="muted">{assignedByLabel(job.assigned_by)}</span>
                  <span>{job.customer_name ?? '—'}</span>
                  <span className="muted">{job.site_address ?? '—'}</span>
                </button>
              ))}
            </section>

            {detailJobId && page === 'jobs' && (
              <section className="detail">
                <div className="detail-head">
                  <div>
                    <h2>{jobDetail?.title ?? '…'}</h2>
                    <p className="muted">
                      {jobDetail
                        ? `${jobDetail.status} · ${jobDetail.job_type}`
                        : 'loading…'}
                    </p>
                  </div>
                  <div className="work-head-actions">
                    {jobDetail?.status === 'exception' && (
                      <button className="btn wh-add" onClick={replan}>
                        Replan
                      </button>
                    )}
                    <button
                      className="btn wh-add"
                      onClick={() => {
                        setSelectedId('')
                        setTechId('')
                        closeJobDetail()
                      }}
                    >
                      Close
                    </button>
                  </div>
                </div>

                {jobDetail && (
                  <dl className="detail-grid">
                    <dt>Job ID</dt>
                    <dd className="job-id">{jobDetail.id}</dd>
                    <dt>Customer</dt>
                    <dd>
                      {jobDetail.customer_name ?? '—'}
                      {jobDetail.customer_phone
                        ? ` · ${jobDetail.customer_phone}`
                        : ''}
                      {jobDetail.customer_email
                        ? ` · ${jobDetail.customer_email}`
                        : ''}
                    </dd>
                    <dt>Location</dt>
                    <dd>
                      {jobDetail.site_address ?? '—'}
                      {jobDetail.site_lat != null && jobDetail.site_lon != null
                        ? ` · ${jobDetail.site_lat}, ${jobDetail.site_lon}`
                        : ''}
                      {jobDetail.site_ready === false ? ' · site not ready' : ''}
                    </dd>
                    <dt>Skill</dt>
                    <dd>{jobDetail.skill_name ?? '—'}</dd>
                    <dt>SLA</dt>
                    <dd>
                      {jobDetail.sla_due_at
                        ? new Date(jobDetail.sla_due_at).toLocaleString()
                        : '—'}
                    </dd>
                    <dt>Reason</dt>
                    <dd>
                      {jobDetail.reason ? (
                        <span className="chip chip-warn">{jobDetail.reason}</span>
                      ) : (
                        '—'
                      )}
                    </dd>
                    <dt>Assigned tech</dt>
                    <dd>{jobDetail.assigned_tech_name ?? '—'}</dd>
                    <dt>Assigned by</dt>
                    <dd>{assignedByLabel(jobDetail.assigned_by)}</dd>
                  </dl>
                )}

                {jobDetail?.status === 'exception' && (
                  <>
                    <h3>Assign a technician</h3>
                    <div className="confirm">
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
                    </div>
                  </>
                )}

                <h3>Notes</h3>
                {jobNotes.length === 0 && (
                  <p className="muted empty">No notes yet.</p>
                )}
                {jobNotes.map((note) => (
                  <div className="note" key={note.id}>
                    <p className="muted small">
                      {note.actor} · {new Date(note.created_at).toLocaleString()}
                    </p>
                    <p>{note.body}</p>
                  </div>
                ))}
                <form className="confirm" onSubmit={addNote}>
                  <input
                    className="input"
                    placeholder="Add a note"
                    value={newNoteBody}
                    onChange={(e) => setNewNoteBody(e.target.value)}
                  />
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={!newNoteBody}
                  >
                    Add note
                  </button>
                </form>

                <h3>Part needs</h3>
                {jobPartNeeds.length === 0 && (
                  <p className="muted empty">Nothing needed.</p>
                )}
                {jobPartNeeds.map((need) => (
                  <div className="note" key={need.id}>
                    <p>
                      {need.part_name}
                      <span className="muted small">
                        {' '}
                        · {new Date(need.created_at).toLocaleString()}
                      </span>
                    </p>
                  </div>
                ))}
                <form className="confirm" onSubmit={addPartNeed}>
                  <select
                    className="input"
                    value={newPartNeedId}
                    onChange={(e) => setNewPartNeedId(e.target.value)}
                  >
                    <option value="">Part…</option>
                    {parts.map((part) => (
                      <option key={part.id} value={part.id}>
                        {part.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={!newPartNeedId}
                  >
                    Add need
                  </button>
                </form>
              </section>
            )}
          </>
        )}

        {page === 'techs' && (
          <>
            <div className="work-head">
              <div>
                <h1>Technicians</h1>
                <p className="muted">People who can take a job.</p>
              </div>
              <div className="work-head-actions">
                <button
                  className="btn wh-add"
                  onClick={() => setShowNewSkill((prev) => !prev)}
                >
                  {showNewSkill ? 'Close' : 'New skill'}
                </button>
                <button
                  className="btn btn-primary wh-add"
                  onClick={() => setShowNewTech(!showNewTech)}
                >
                  {showNewTech ? 'Close' : 'New tech'}
                </button>
              </div>
            </div>

            {showNewSkill && (
              <form className="confirm" onSubmit={createSkill}>
                <input
                  className="input"
                  placeholder="Skill, e.g. plumbing"
                  value={newSkillName}
                  onChange={(e) => setNewSkillName(e.target.value)}
                />
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={!newSkillName}
                >
                  Create skill
                </button>
              </form>
            )}

            {showNewTech && (
              <form className="confirm" onSubmit={createTech}>
                <input
                  placeholder="Name, e.g. Pat Smith"
                  value={newTechName}
                  onChange={(e) => setNewTechName(e.target.value)}
                />
                <input
                  placeholder="Email"
                  value={newTechEmail}
                  onChange={(e) => setNewTechEmail(e.target.value)}
                />
                <input
                  placeholder="Phone"
                  value={newTechPhone}
                  onChange={(e) => setNewTechPhone(e.target.value)}
                />
                <select
                  value={newTechTruckId}
                  onChange={(e) => setNewTechTruckId(e.target.value)}
                >
                  <option value="">Van (optional)…</option>
                  {trucks.map((truck) => (
                    <option key={truck.id} value={truck.id}>
                      {truck.label}
                    </option>
                  ))}
                </select>
                <select
                  value={newTechSkillId}
                  onChange={(e) => setNewTechSkillId(e.target.value)}
                >
                  <option value="">Skill (optional)…</option>
                  {skills.map((skill) => (
                    <option key={skill.id} value={skill.id}>
                      {skill.name}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="primary"
                  disabled={!newTechName || !newTechEmail || !newTechPhone}
                >
                  Create tech
                </button>
              </form>
            )}

            <section className="board">
              <div className="board-head techs-grid">
                <span>Name</span>
                <span>Phone</span>
                <span>Van</span>
                <span>Skills</span>
                <span>Status</span>
              </div>
              {error && <p className="muted empty">{error}</p>}
              {!error && techs.length === 0 && (
                <p className="muted empty">No technicians yet.</p>
              )}
              {techs.map((tech) => {
                const myIds = techSkills[tech.id] ?? []
                const myNames = myIds
                  .map((id) => skills.find((s) => s.id === id)?.name)
                  .filter(Boolean) as string[]
                const van = trucks.find((truck) => truck.id === tech.truck_id)
                return (
                  <button
                    className={
                      selectedTechId === tech.id
                        ? 'board-row techs-grid selected'
                        : 'board-row techs-grid'
                    }
                    key={tech.id}
                    onClick={() => {
                      setSelectedTechId(tech.id)
                      setAssignVanId(tech.truck_id ?? '')
                    }}
                  >
                    <span>{tech.name}</span>
                    <span className="muted">{tech.phone ?? '—'}</span>
                    <span className="muted">{van?.label ?? '—'}</span>
                    <span className="muted">
                      {myNames.length === 0 ? '—' : myNames.join(', ')}
                    </span>
                    <span className={tech.active ? 'chip chip-ok' : 'chip'}>
                      {tech.active ? 'active' : 'inactive'}
                    </span>
                  </button>
                )
              })}
            </section>

            {selectedTechId && (
              <section className="confirm">
                <p className="muted">
                  Assign a van to{' '}
                  {techs.find((tech) => tech.id === selectedTechId)?.name ?? 'this tech'}
                </p>
                <select
                  className="input"
                  value={assignVanId}
                  onChange={(e) => setAssignVanId(e.target.value)}
                >
                  <option value="">No van</option>
                  {trucks.map((truck) => (
                    <option key={truck.id} value={truck.id}>
                      {truck.label}
                    </option>
                  ))}
                </select>
                <button
                  className="btn btn-primary"
                  onClick={() => assignVan(selectedTechId, assignVanId)}
                >
                  Save van
                </button>
              </section>
            )}
          </>
        )}

        {page === 'customers' && (
          <>
            <div className="work-head">
              <div>
                <h1>Customers</h1>
                <p className="muted">
                  People you serve, and the sites they own.
                </p>
              </div>
              <button
                className="btn btn-primary wh-add"
                onClick={() => setShowNewCustomer((prev) => !prev)}
              >
                {showNewCustomer ? 'Close' : 'New customer'}
              </button>
            </div>

            {showNewCustomer && (
              <form className="confirm" onSubmit={createCustomer}>
                <input
                  className="input"
                  placeholder="Customer name"
                  value={newCustName}
                  onChange={(e) => setNewCustName(e.target.value)}
                />
                <input
                  className="input"
                  placeholder="Phone (optional)"
                  value={newCustPhone}
                  onChange={(e) => setNewCustPhone(e.target.value)}
                />
                <input
                  className="input"
                  placeholder="Email (optional)"
                  value={newCustEmail}
                  onChange={(e) => setNewCustEmail(e.target.value)}
                />
                <input
                  className="input"
                  placeholder="Site address, e.g. 100 Queen St W, Toronto"
                  value={newCustAddress}
                  onChange={(e) => setNewCustAddress(e.target.value)}
                />
                <button
                  className="btn btn-primary"
                  type="submit"
                  disabled={!newCustName || !newCustAddress}
                >
                  Create customer
                </button>
              </form>
            )}

            <section className="board">
              <div className="board-head">
                <span>Customer</span>
                <span>Sites</span>
              </div>
              {error && <p className="muted empty">{error}</p>}
              {!error && customers.length === 0 && (
                <p className="muted empty">
                  No customers yet. Add one with New customer.
                </p>
              )}
              {customers.map((cust) => {
                const custSites = sites.filter(
                  (s) => s.customer_id === cust.id,
                )
                return (
                  <div className="board-row" key={cust.id}>
                    <span>{cust.name}</span>
                    <span className="muted">
                      {custSites.length === 0
                        ? '—'
                        : custSites.map((s) => s.address).join(' · ')}
                    </span>
                  </div>
                )
              })}
            </section>
          </>
        )}

        {page === 'shifts' && (
          <>
            <div className="work-head">
              <div>
                <h1>Shifts</h1>
                <p className="muted">
                  When each tech is available. The engine only assigns jobs
                  during a tech's current shift.
                </p>
              </div>
              <button
                className="btn btn-primary wh-add"
                onClick={() => setShowNewShift((prev) => !prev)}
              >
                {showNewShift ? 'Close' : 'New shift'}
              </button>
            </div>

            {showNewShift && (
              <form className="confirm" onSubmit={createShift}>
                <select
                  className="input"
                  value={newShiftTechId}
                  onChange={(e) => setNewShiftTechId(e.target.value)}
                >
                  <option value="">Technician…</option>
                  {techs.map((tech) => (
                    <option key={tech.id} value={tech.id}>{tech.name}</option>
                  ))}
                </select>
                <input
                  className="input"
                  type="datetime-local"
                  value={newShiftStart}
                  onChange={(e) => setNewShiftStart(e.target.value)}
                />
                <input
                  className="input"
                  type="datetime-local"
                  value={newShiftEnd}
                  onChange={(e) => setNewShiftEnd(e.target.value)}
                />
                <button
                  className="btn btn-primary"
                  type="submit"
                  disabled={!newShiftTechId || !newShiftStart || !newShiftEnd}
                >
                  Create shift
                </button>
              </form>
            )}

            <section className="board">
              <div className="board-head cols-3">
                <span>Technician</span>
                <span>Starts</span>
                <span>Ends</span>
              </div>
              {error && <p className="muted empty">{error}</p>}
              {!error && shifts.length === 0 && (
                <p className="muted empty">No shifts yet.</p>
              )}
              {shifts.map((shift) => {
                const tech = techs.find((t) => t.id === shift.technician_id)
                return (
                  <div className="board-row cols-3" key={shift.id}>
                    <span>{tech?.name ?? shift.technician_id.slice(0, 8)}</span>
                    <span className="muted">
                      {new Date(shift.starts_at).toLocaleString()}
                    </span>
                    <span className="muted">
                      {new Date(shift.ends_at).toLocaleString()}
                    </span>
                  </div>
                )
              })}
            </section>
          </>
        )}

        {page === 'stock' && (
          <>
            <div className="work-head">
              <div>
                <h1>Vans</h1>
                <p className="muted">Van number, assigned tech, and parts on board.</p>
              </div>
              <button
                className="btn btn-primary wh-add"
                onClick={() => setShowNewVan((prev) => !prev)}
              >
                {showNewVan ? 'Close' : 'New van'}
              </button>
            </div>

            {showNewVan && (
              <form className="confirm" onSubmit={createVan}>
                <input
                  className="input"
                  placeholder="Van number, e.g. Van 3"
                  value={newVanLabel}
                  onChange={(e) => setNewVanLabel(e.target.value)}
                />
                <button
                  className="btn btn-primary"
                  type="submit"
                  disabled={!newVanLabel}
                >
                  Create van
                </button>
              </form>
            )}

            <section className="board">
              <div className="board-head vans-grid">
                <span>Van number</span>
                <span>Technician</span>
                <span>Parts qty</span>
              </div>
              {error && <p className="muted empty">{error}</p>}
              {!error && trucks.length === 0 && (
                <p className="muted empty">No vans yet.</p>
              )}
              {trucks.map((truck) => (
                <button
                  className={
                    truckId === truck.id
                      ? 'board-row vans-grid selected'
                      : 'board-row vans-grid'
                  }
                  key={truck.id}
                  onClick={() => pickTruck(truck.id)}
                >
                  <span>{truck.label}</span>
                  <span className="muted">{truck.tech_name ?? '—'}</span>
                  <span className="chip">{truck.part_qty}</span>
                </button>
              ))}
            </section>

            {truckId && (
              <>
              <section className="confirm">
                <p className="muted">
                  Assign a technician to{' '}
                  {trucks.find((truck) => truck.id === truckId)?.label ?? 'this van'}
                </p>
                <select
                  className="input"
                  value={assignTechId}
                  onChange={(e) => setAssignTechId(e.target.value)}
                >
                  <option value="">Select tech…</option>
                  {techs.map((tech) => (
                    <option key={tech.id} value={tech.id}>
                      {tech.name}
                    </option>
                  ))}
                </select>
                <button
                  className="btn btn-primary"
                  onClick={() => assignVan(assignTechId, truckId)}
                  disabled={!assignTechId}
                >
                  Save assignment
                </button>
              </section>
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
              </>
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
