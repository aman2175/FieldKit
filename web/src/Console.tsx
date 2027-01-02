import { Fragment, useEffect, useState } from 'react'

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
  started_at?: string | null
  completed_at?: string | null
  assigned_at?: string | null
}

type Tech = {
  id: string
  name: string
  email: string | null
  phone: string | null
  active: boolean
  lat: number | null
  lon: number | null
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
  phone: string | null
  email: string | null
}

type Site = {
  id: string
  customer_id: string
  address: string
  lat: number | null
  lon: number | null
  ready: boolean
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
  planned_hours: number | null
  worked_hours: number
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
  top_3: string[]
  assigned_tech_name: string | null
  assigned_by: string | null
  started_at: string | null
  completed_at: string | null
  assigned_at: string | null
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

function showCoord(lat: number | null | undefined, lon: number | null | undefined) {
  if (lat == null || lon == null) return '—'
  return `${lat}, ${lon}`
}

function showTime(value: string | null | undefined) {
  if (!value) return '—'
  return new Date(value).toLocaleString()
}

function showShortTime(value: string | null | undefined) {
  if (!value) return '—'
  return new Date(value).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function showHours(value: number | null | undefined) {
  if (value == null) return '—'
  const hours = Math.floor(value)
  const minutes = Math.round((value - hours) * 60)
  if (hours === 0) return `${minutes}m`
  if (minutes === 0) return `${hours}h`
  return `${hours}h ${minutes}m`
}

function toLocalInput(iso: string) {
  const date = new Date(iso)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

type Segment = { label: string; value: number; color: string }

function Donut({
  pct,
  color,
  size = 160,
}: {
  pct: number | null
  color: string
  size?: number
}) {
  const stroke = 16
  const r = size / 2 - stroke / 2 - 2
  const c = 2 * Math.PI * r
  const dash = pct == null ? 0 : (Math.min(100, Math.max(0, pct)) / 100) * c
  const center = size / 2
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
      <circle cx={center} cy={center} r={r} stroke="#e8ebf3" strokeWidth={stroke} fill="none" />
      <circle
        cx={center}
        cy={center}
        r={r}
        stroke={color}
        strokeWidth={stroke}
        fill="none"
        strokeDasharray={`${dash} ${c - dash}`}
        strokeLinecap="round"
        transform={`rotate(-90 ${center} ${center})`}
        style={{ transition: 'stroke-dasharray 400ms ease' }}
      />
      <text
        x={center}
        y={center - 2}
        textAnchor="middle"
        fontSize={28}
        fontWeight={700}
        fill="#1f2638"
      >
        {pct == null ? '—' : `${Math.round(pct)}%`}
      </text>
    </svg>
  )
}

function StackedBar({ segments, height = 18 }: { segments: Segment[]; height?: number }) {
  const total = segments.reduce((s, x) => s + x.value, 0)
  return (
    <div className="stackbar-wrap">
      <div
        className="stackbar"
        style={{ height, background: total === 0 ? '#e8ebf3' : undefined }}
      >
        {total > 0 &&
          segments
            .filter((s) => s.value > 0)
            .map((s) => (
              <div
                key={s.label}
                className="stackbar-seg"
                title={`${s.label}: ${s.value}`}
                style={{
                  width: `${(s.value / total) * 100}%`,
                  background: s.color,
                }}
              />
            ))}
      </div>
      <ul className="legend">
        {segments.map((s) => (
          <li key={s.label}>
            <span className="legend-dot" style={{ background: s.color }} />
            <span>{s.label}</span>
            <span className="legend-val">{s.value}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function countBy<T>(rows: T[], key: (row: T) => string | null | undefined): Record<string, number> {
  const out: Record<string, number> = {}
  for (const row of rows) {
    const k = key(row) ?? '—'
    out[k] = (out[k] ?? 0) + 1
  }
  return out
}

/**
 * A job is "over SLA" when its SLA deadline has passed and the job is
 * not yet completed. Completed-late jobs are a separate historical metric
 * (pct_on_time) and are not counted here.
 */
function isOverSla(job: { sla_due_at?: string | null; status?: string; completed_at?: string | null }) {
  if (!job.sla_due_at) return false
  if (job.status === 'completed' || job.completed_at) return false
  return new Date(job.sla_due_at).getTime() < Date.now()
}

function slaRelative(iso: string | null | undefined): string {
  if (!iso) return '—'
  const diffMs = new Date(iso).getTime() - Date.now()
  const mins = Math.round(diffMs / 60000)
  const absH = Math.abs(mins) / 60
  const label = absH >= 24 ? `${(absH / 24).toFixed(1)}d` : `${absH.toFixed(1)}h`
  return mins < 0 ? `${label} over` : `in ${label}`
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
  const [partNeedsCount, setPartNeedsCount] = useState<number | null>(null)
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
  const [selectedCustomerId, setSelectedCustomerId] = useState('')
  const [personJobs, setPersonJobs] = useState<Job[]>([])
  const [personShifts, setPersonShifts] = useState<Shift[]>([])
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
  const [selectedShiftId, setSelectedShiftId] = useState('')
  const [fixStart, setFixStart] = useState('')
  const [fixEnd, setFixEnd] = useState('')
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
    // 'over_sla' is a client-side computed filter (SLA past + not completed).
    // Fetch all jobs and let the render narrow it down.
    const apiStatus = status === 'over_sla' ? '' : status
    const url = apiStatus
      ? `http://localhost:8001/jobs?status=${apiStatus}`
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

  function loadPersonJobs(query: string) {
    fetch(`http://localhost:8001/jobs?${query}`, {
      headers: { 'X-Tenant-Id': tenant },
    })
      .then((res) => {
        if (!res.ok) throw new Error('Could not load jobs')
        return res.json()
      })
      .then((data: Job[]) => {
        setError('')
        setPersonJobs(data)
      })
      .catch(() => setError('Could not load jobs'))
  }

  function loadPersonShifts(technicianId: string) {
    fetch(`http://localhost:8001/shifts?technician_id=${technicianId}`, {
      headers: { 'X-Tenant-Id': tenant },
    })
      .then((res) => {
        if (!res.ok) throw new Error('Could not load shifts')
        return res.json()
      })
      .then((data: Shift[]) => setPersonShifts(data))
      .catch(() => setError('Could not load shifts'))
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

    fetch('http://localhost:8001/warehouse/part-needs', {
      headers: { 'X-Tenant-Id': tenant },
    })
      .then((res) => (res.ok ? res.json() : []))
      .then((data: unknown[]) => setPartNeedsCount(data.length))
      .catch(() => setPartNeedsCount(null))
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
    setPersonJobs([])
    setPersonShifts([])
    setError('')
    loadTechs()
    loadTrucks()
  }

  function showCustomers() {
    setPage('customers')
    setSelectedCustomerId('')
    setPersonJobs([])
    setError('')
    loadNewJobOptions()
  }

  function pickTech(tech: Tech) {
    setSelectedTechId(tech.id)
    setPersonJobs([])
    setPersonShifts([])
    loadPersonJobs(`technician_id=${tech.id}`)
    loadPersonShifts(tech.id)
  }

  function pickCustomer(customerId: string) {
    setSelectedCustomerId(customerId)
    setPersonJobs([])
    loadPersonJobs(`customer_id=${customerId}`)
  }

  function showShifts() {
    setPage('shifts')
    setSelectedShiftId('')
    setFixStart('')
    setFixEnd('')
    setError('')
    loadShifts()
    loadTechs()
  }

  function pickShift(shift: Shift) {
    setSelectedShiftId(shift.id)
    setFixStart(toLocalInput(shift.starts_at))
    setFixEnd(toLocalInput(shift.ends_at))
  }

  function saveShiftFix(e: React.FormEvent) {
    e.preventDefault()
    if (!selectedShiftId || !fixStart || !fixEnd) return
    fetch(`http://localhost:8001/shifts/${selectedShiftId}`, {
      method: 'PATCH',
      headers: {
        'X-Tenant-Id': tenant,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        starts_at: new Date(fixStart).toISOString(),
        ends_at: new Date(fixEnd).toISOString(),
      }),
    })
      .then((res) => {
        if (!res.ok) throw new Error('Could not fix shift')
        setError('')
        loadShifts()
      })
      .catch(() => setError('Could not fix shift'))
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
                <Fragment key={job.id}>
                <button
                  className={selectedId === job.id ? 'board-row queue selected' : 'board-row queue'}
                  onClick={() => {
                    setSelectedId(job.id)
                    setTechId('')
                    openJobDetail(job.id)
                  }}
                >
                  <span className="job-id">{job.id.slice(0, 8)}</span>
                  <span>
                    {job.title}
                    {isOverSla(job) && (
                      <span
                        className="chip chip-danger"
                        style={{ marginLeft: 6 }}
                        title={`SLA was due ${job.sla_due_at ? new Date(job.sla_due_at).toLocaleString() : ''}`}
                      >
                        OVER SLA
                      </span>
                    )}
                  </span>
                  <span className="chip chip-warn">{job.reason ?? '—'}</span>
                  <span>{job.customer_name ?? '—'}</span>
                  <span className="muted">
                    {job.site_address ?? '—'}
                    {job.sla_due_at && (
                      <span style={{ marginLeft: 6 }}>
                        · SLA {slaRelative(job.sla_due_at)}
                      </span>
                    )}
                  </span>
                </button>
            {selectedId === job.id && (
              <section className="detail detail-inline queue-detail">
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
                    {(jobDetail?.status === 'exception' ||
                      (jobDetail?.status === 'started' && jobPartNeeds.length > 0)) && (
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
                    <dt>Assigned</dt>
                    <dd>{showTime(jobDetail.assigned_at)}</dd>
                    <dt>Started</dt>
                    <dd>{showTime(jobDetail.started_at)}</dd>
                    <dt>Completed</dt>
                    <dd>{showTime(jobDetail.completed_at)}</dd>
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
                    {(jobDetail?.top_3 ?? []).map((id) => {
                      const tech = techs.find((row) => row.id === id)
                      return (
                        <option key={id} value={id}>
                          {tech?.name ?? id.slice(0, 8)}
                        </option>
                      )
                    })}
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
                </Fragment>
              ))}
            </section>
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
              {['', 'open', 'exception', 'assigned', 'started', 'completed', 'over_sla'].map(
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
                    {status === 'over_sla' ? 'Over SLA' : (status || 'All')}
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
                <span>Assigned</span>
                <span>Started</span>
                <span>Completed</span>
                <span>Assigned by</span>
                <span>Customer</span>
                <span>Location</span>
              </div>
              {error && <p className="muted empty">{error}</p>}
              {(() => {
                const visibleJobs = jobStatusFilter === 'over_sla'
                  ? allJobs.filter(isOverSla)
                  : allJobs
                return (<>
                {!error && visibleJobs.length === 0 && (
                  <p className="muted empty">
                    {jobStatusFilter === 'over_sla' ? 'No jobs over SLA.' : 'No jobs yet.'}
                  </p>
                )}
                {visibleJobs.map((job) => (
                <Fragment key={job.id}>
                <button
                  className={
                    detailJobId === job.id
                      ? 'board-row jobs selected'
                      : 'board-row jobs'
                  }
                  onClick={() => {
                    setSelectedId(job.id)
                    setTechId('')
                    openJobDetail(job.id)
                  }}
                >
                  <span className="job-id">{job.id.slice(0, 8)}</span>
                  <span>{job.title}</span>
                  <span>
                    <span className={chipClass(job.status ?? '')}>
                      {job.status}
                    </span>
                    {isOverSla(job) && (
                      <span
                        className="chip chip-danger"
                        style={{ marginLeft: 6 }}
                        title={`SLA was due ${new Date(job.sla_due_at!).toLocaleString()}`}
                      >
                        OVER SLA
                      </span>
                    )}
                  </span>
                  <span className="muted">{showShortTime(job.assigned_at)}</span>
                  <span className="muted">{showShortTime(job.started_at)}</span>
                  <span className="muted">{showShortTime(job.completed_at)}</span>
                  <span className="muted">{assignedByLabel(job.assigned_by)}</span>
                  <span>{job.customer_name ?? '—'}</span>
                  <span className="muted">{job.site_address ?? '—'}</span>
                </button>
            {detailJobId === job.id && page === 'jobs' && (
              <section className="detail detail-inline">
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
                    {(jobDetail?.status === 'exception' ||
                      (jobDetail?.status === 'started' && jobPartNeeds.length > 0)) && (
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
                    <dt>Assigned</dt>
                    <dd>{showTime(jobDetail.assigned_at)}</dd>
                    <dt>Started</dt>
                    <dd>{showTime(jobDetail.started_at)}</dd>
                    <dt>Completed</dt>
                    <dd>{showTime(jobDetail.completed_at)}</dd>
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
                        {(jobDetail.top_3 ?? []).map((id) => {
                          const tech = techs.find((row) => row.id === id)
                          return (
                            <option key={id} value={id}>
                              {tech?.name ?? id.slice(0, 8)}
                            </option>
                          )
                        })}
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
                </Fragment>
              ))}
              </>)
              })()}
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
                  <Fragment key={tech.id}>
                  <button
                    className={
                      selectedTechId === tech.id
                        ? 'board-row techs-grid selected'
                        : 'board-row techs-grid'
                    }
                    onClick={() => pickTech(tech)}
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
            {selectedTechId === tech.id && (() => {
              const tech = techs.find((row) => row.id === selectedTechId)
              const van = trucks.find((truck) => truck.id === tech?.truck_id)
              const myIds = techSkills[selectedTechId] ?? []
              const myNames = myIds
                .map((id) => skills.find((s) => s.id === id)?.name)
                .filter(Boolean) as string[]
              return (
                <section className="detail detail-inline tech-detail-panel">
                  <div className="detail-head">
                    <div>
                      <h2>{tech?.name ?? 'Technician'}</h2>
                      <p className="muted">
                        {tech?.active ? 'active' : 'inactive'}
                        {van ? ` · ${van.label}` : ' · no van'}
                      </p>
                    </div>
                    <button
                      className="btn wh-add"
                      onClick={() => {
                        setSelectedTechId('')
                        setPersonJobs([])
                        setPersonShifts([])
                      }}
                    >
                      Close
                    </button>
                  </div>
                  <dl className="detail-grid">
                    <dt>Tech ID</dt>
                    <dd className="job-id">{selectedTechId}</dd>
                    <dt>Email</dt>
                    <dd>{tech?.email ?? '—'}</dd>
                    <dt>Phone</dt>
                    <dd>{tech?.phone ?? '—'}</dd>
                    <dt>Live location</dt>
                    <dd>{showCoord(tech?.lat, tech?.lon)}</dd>
                    <dt>Van</dt>
                    <dd>{van?.label ?? '—'}</dd>
                    <dt>Skills</dt>
                    <dd>{myNames.length === 0 ? '—' : myNames.join(', ')}</dd>
                  </dl>

                  <h3>Jobs</h3>
                  <section className="board person-jobs">
                    <div className="board-head tech-jobs-grid">
                      <span>Job ID</span>
                      <span>Title</span>
                      <span>Status</span>
                      <span>Customer</span>
                      <span>Assigned</span>
                      <span>Started</span>
                      <span>Completed</span>
                    </div>
                    {personJobs.length === 0 && (
                      <p className="muted empty">No jobs for this technician.</p>
                    )}
                    {personJobs.map((job) => (
                      <div className="board-row tech-jobs-grid" key={job.id}>
                        <span className="job-id">{job.id.slice(0, 8)}</span>
                        <span>{job.title}</span>
                        <span className={chipClass(job.status ?? '')}>
                          {job.status ?? '—'}
                        </span>
                        <span>{job.customer_name ?? '—'}</span>
                        <span className="muted">{showShortTime(job.assigned_at)}</span>
                        <span className="muted">{showShortTime(job.started_at)}</span>
                        <span className="muted">{showShortTime(job.completed_at)}</span>
                      </div>
                    ))}
                  </section>

                  <h3>Shifts</h3>
                  <p className="muted">
                    Total worked:{' '}
                    {showHours(
                      personShifts.reduce((sum, shift) => sum + (shift.worked_hours ?? 0), 0),
                    )}
                  </p>
                  <section className="board">
                    <div className="board-head person-shifts-grid">
                      <span>Planned</span>
                      <span>Starts</span>
                      <span>Ends</span>
                      <span>Worked</span>
                    </div>
                    {personShifts.length === 0 && (
                      <p className="muted empty">No shifts yet.</p>
                    )}
                    {personShifts.map((shift) => (
                      <div className="board-row person-shifts-grid" key={shift.id}>
                        <span>{showHours(shift.planned_hours)}</span>
                        <span className="muted">
                          {new Date(shift.starts_at).toLocaleString()}
                        </span>
                        <span className="muted">
                          {new Date(shift.ends_at).toLocaleString()}
                        </span>
                        <span>{showHours(shift.worked_hours)}</span>
                      </div>
                    ))}
                  </section>
                </section>
              )
            })()}
                  </Fragment>
                )
              })}
            </section>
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
                  <Fragment key={cust.id}>
                  <button
                    className={
                      selectedCustomerId === cust.id
                        ? 'board-row customer-row selected'
                        : 'board-row customer-row'
                    }
                    onClick={() => pickCustomer(cust.id)}
                  >
                    <span>{cust.name}</span>
                    <span className="muted">
                      {custSites.length === 0
                        ? '—'
                        : custSites.map((s) => s.address).join(' · ')}
                    </span>
                  </button>
            {selectedCustomerId === cust.id && (() => {
              const cust = customers.find((row) => row.id === selectedCustomerId)
              const custSites = sites.filter(
                (s) => s.customer_id === selectedCustomerId,
              )
              return (
                <section className="detail detail-inline customer-detail">
                  <div className="detail-head">
                    <div>
                      <h2>{cust?.name ?? 'Customer'}</h2>
                      <p className="muted">
                        {custSites.length} site{custSites.length === 1 ? '' : 's'}
                        {' · '}
                        {personJobs.length} job{personJobs.length === 1 ? '' : 's'}
                      </p>
                    </div>
                    <button
                      className="btn wh-add"
                      onClick={() => {
                        setSelectedCustomerId('')
                        setPersonJobs([])
                      }}
                    >
                      Close
                    </button>
                  </div>
                  <dl className="detail-grid">
                    <dt>Customer ID</dt>
                    <dd className="job-id">{selectedCustomerId}</dd>
                    <dt>Phone</dt>
                    <dd>{cust?.phone ?? '—'}</dd>
                    <dt>Email</dt>
                    <dd>{cust?.email ?? '—'}</dd>
                  </dl>

                  <h3>Sites</h3>
                  <section className="board person-jobs">
                    <div className="board-head person-sites-grid">
                      <span>Address</span>
                      <span>Lat, lon</span>
                      <span>Ready</span>
                    </div>
                    {custSites.length === 0 && (
                      <p className="muted empty">No sites yet.</p>
                    )}
                    {custSites.map((site) => (
                      <div className="board-row person-sites-grid" key={site.id}>
                        <span>{site.address}</span>
                        <span className="muted">{showCoord(site.lat, site.lon)}</span>
                        <span className={site.ready ? 'chip chip-ok' : 'chip'}>
                          {site.ready ? 'ready' : 'not ready'}
                        </span>
                      </div>
                    ))}
                  </section>

                  <h3>Jobs</h3>
                  <section className="board person-jobs">
                    <div className="board-head person-jobs-grid">
                      <span>Job ID</span>
                      <span>Title</span>
                      <span>Status</span>
                      <span>Technician</span>
                      <span>Location</span>
                    </div>
                    {personJobs.length === 0 && (
                      <p className="muted empty">No jobs for this customer.</p>
                    )}
                    {personJobs.map((job) => (
                      <div className="board-row person-jobs-grid" key={job.id}>
                        <span className="job-id">{job.id.slice(0, 8)}</span>
                        <span>{job.title}</span>
                        <span className={chipClass(job.status ?? '')}>
                          {job.status ?? '—'}
                        </span>
                        <span>{job.assigned_tech_name ?? '—'}</span>
                        <span className="muted">{job.site_address ?? '—'}</span>
                      </div>
                    ))}
                  </section>
                </section>
              )
            })()}
                  </Fragment>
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
                  Clock-ins from technician phones. The engine only assigns
                  jobs during a tech's current shift.
                </p>
              </div>
              <span className="chip">{shifts.length} shifts</span>
            </div>

            <section className="board">
              <div className="board-head shift-totals-grid">
                <span>Technician</span>
                <span>Shifts</span>
                <span>Total worked</span>
              </div>
              {techs.map((tech) => {
                const techShifts = shifts.filter((shift) => shift.technician_id === tech.id)
                if (techShifts.length === 0) return null
                const total = techShifts.reduce((sum, shift) => sum + (shift.worked_hours ?? 0), 0)
                return (
                  <div className="board-row shift-totals-grid" key={tech.id}>
                    <span>{tech.name}</span>
                    <span className="muted">{techShifts.length}</span>
                    <span>{showHours(total)}</span>
                  </div>
                )
              })}
            </section>

            <section className="board">
              <div className="board-head shifts-grid">
                <span>Technician</span>
                <span>Planned</span>
                <span>Starts</span>
                <span>Ends</span>
                <span>Worked</span>
              </div>
              {error && <p className="muted empty">{error}</p>}
              {!error && shifts.length === 0 && (
                <p className="muted empty">No shifts yet.</p>
              )}
              {shifts.map((shift) => {
                const tech = techs.find((t) => t.id === shift.technician_id)
                return (
                  <Fragment key={shift.id}>
                    <button
                      className={
                        selectedShiftId === shift.id
                          ? 'board-row shifts-grid selected'
                          : 'board-row shifts-grid'
                      }
                      onClick={() => pickShift(shift)}
                    >
                      <span>{tech?.name ?? shift.technician_id.slice(0, 8)}</span>
                      <span>{showHours(shift.planned_hours)}</span>
                      <span className="muted">
                        {new Date(shift.starts_at).toLocaleString()}
                      </span>
                      <span className="muted">
                        {new Date(shift.ends_at).toLocaleString()}
                      </span>
                      <span>{showHours(shift.worked_hours)}</span>
                    </button>
                    {selectedShiftId === shift.id && (
                      <section className="detail detail-inline tech-detail-panel">
                        <h2>{tech?.name ?? 'Shift'} · fix clock time</h2>
                        <p className="muted">
                          Planned hours stay the same. Only the clock-in and clock-out timestamps change.
                        </p>
                        <form className="confirm" onSubmit={saveShiftFix}>
                          <input
                            className="input"
                            type="datetime-local"
                            step="1"
                            value={fixStart}
                            onChange={(e) => setFixStart(e.target.value)}
                          />
                          <input
                            className="input"
                            type="datetime-local"
                            step="1"
                            value={fixEnd}
                            onChange={(e) => setFixEnd(e.target.value)}
                          />
                          <button
                            className="btn btn-primary"
                            type="submit"
                            disabled={!fixStart || !fixEnd}
                          >
                            Save time
                          </button>
                        </form>
                      </section>
                    )}
                  </Fragment>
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
                <Fragment key={truck.id}>
                  <button
                    className={
                      truckId === truck.id
                        ? 'board-row vans-grid selected'
                        : 'board-row vans-grid'
                    }
                    onClick={() => pickTruck(truck.id)}
                  >
                    <span>{truck.label}</span>
                    <span className="muted">{truck.tech_name ?? '—'}</span>
                    <span className="chip">{truck.part_qty}</span>
                  </button>
                  {truckId === truck.id && (
                    <section className="detail detail-inline van-detail">
                      <h2>{truck.label}</h2>
                      <dl className="detail-grid">
                        <dt>Assigned to</dt>
                        <dd>{truck.tech_name ?? 'No technician'}</dd>
                        <dt>Parts on board</dt>
                        <dd>{truck.part_qty}</dd>
                      </dl>

                      <h3>Assign technician</h3>
                      <section className="confirm">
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
                          onClick={() => assignVan(assignTechId, truck.id)}
                          disabled={!assignTechId}
                        >
                          Save assignment
                        </button>
                      </section>

                      <h3>Parts on this van</h3>
                      <section className="board stock-board">
                        <div className="board-head">
                          <span>Part</span>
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
                    </section>
                  )}
                </Fragment>
              ))}
            </section>
          </>
        )}

        {page === 'metrics' && (() => {
          // Job status breakdown (from /jobs)
          const statusCounts = countBy(allJobs, (j) => j.status)
          const statusSegments: Segment[] = [
            { label: 'Assigned',  value: statusCounts['assigned']  ?? 0, color: 'var(--mon-blue)' },
            { label: 'Started',   value: statusCounts['started']   ?? 0, color: 'var(--mon-purple)' },
            { label: 'Completed', value: statusCounts['completed'] ?? 0, color: 'var(--mon-green)' },
            { label: 'Exception', value: statusCounts['exception'] ?? 0, color: 'var(--mon-red)' },
            { label: 'Scheduled', value: statusCounts['scheduled'] ?? 0, color: 'var(--mon-teal)' },
          ]

          // Exception reason breakdown (from /jobs/exceptions — already in `jobs`)
          const reasonCounts = countBy(jobs, (j) => j.reason)
          const reasonSegments: Segment[] = [
            { label: 'Part missing',  value: reasonCounts['part_missing']  ?? 0, color: 'var(--mon-red)' },
            { label: 'Shift missing', value: reasonCounts['shift_missing'] ?? 0, color: 'var(--mon-yellow)' },
            { label: 'Score gap',     value: reasonCounts['score_gap_too_small'] ?? 0, color: 'var(--mon-purple)' },
            { label: 'Other',         value: Object.entries(reasonCounts)
                .filter(([k]) => !['part_missing','shift_missing','score_gap_too_small'].includes(k))
                .reduce((s, [, v]) => s + v, 0),
              color: 'var(--muted)' },
          ]

          // Techs on shift now (from /shifts)
          const nowMs = Date.now()
          const onShiftCount = shifts.filter((s) => {
            const a = new Date(s.starts_at).getTime()
            const b = new Date(s.ends_at).getTime()
            return a <= nowMs && nowMs <= b
          }).length

          // Over SLA right now (from /jobs) — computed client-side
          const overSlaJobs = allJobs.filter(isOverSla)

          return (
            <>
              <div className="work-head">
                <div>
                  <h1>Metrics</h1>
                  <p className="muted">
                    dbt marts and live counters. The screen never recounts —
                    percentages come from the warehouse, counters come from the API.
                  </p>
                </div>
                <span className="chip">dbt + live</span>
              </div>

              {error && <p className="muted empty">{error}</p>}

              {/* Primary dbt gauges */}
              <section className="chart-grid">
                <article className="chart-card">
                  <h3>Auto-assigned</h3>
                  <p className="chart-sub">Share of jobs the engine assigned with no dispatcher click.</p>
                  <div className="donut-row">
                    <Donut pct={autoAssign?.pct_auto_assigned ?? null} color="var(--mon-blue)" />
                    <div className="donut-meta">
                      <span className="donut-big">
                        {autoAssign ? `${autoAssign.auto_assigned_jobs} of ${autoAssign.jobs}` : 'Loading…'}
                      </span>
                      <span className="donut-small">jobs auto-assigned</span>
                    </div>
                  </div>
                </article>

                <article className="chart-card">
                  <h3>On time</h3>
                  <p className="chart-sub">Completed jobs delivered before SLA.</p>
                  <div className="donut-row">
                    <Donut pct={onTime?.pct_on_time ?? null} color="var(--mon-green)" />
                    <div className="donut-meta">
                      <span className="donut-big">
                        {onTime ? `${onTime.on_time} of ${onTime.jobs_completed}` : 'Loading…'}
                      </span>
                      <span className="donut-small">completed on time</span>
                    </div>
                  </div>
                </article>
              </section>

              {/* Breakdown bars from live API */}
              <section className="chart-grid">
                <article className="chart-card">
                  <h3>Jobs by status</h3>
                  <p className="chart-sub">Live from /jobs. Every job in the system today.</p>
                  <StackedBar segments={statusSegments} />
                </article>

                <article className="chart-card">
                  <h3>Exceptions by reason</h3>
                  <p className="chart-sub">Live from /jobs/exceptions. Why the engine couldn't auto-assign.</p>
                  <StackedBar segments={reasonSegments} />
                </article>
              </section>

              {/* Live counters */}
              <section className="mini-cards">
                <article className="mini-card mini-red">
                  <span className="mini-label">Over SLA now</span>
                  <span className="mini-value">{overSlaJobs.length}</span>
                  <span className="mini-sub">deadline passed, not completed</span>
                </article>
                <article className="mini-card mini-red">
                  <span className="mini-label">Open exceptions</span>
                  <span className="mini-value">{jobs.length}</span>
                  <span className="mini-sub">waiting on dispatcher</span>
                </article>
                <article className="mini-card mini-purple">
                  <span className="mini-label">Techs on shift now</span>
                  <span className="mini-value">{onShiftCount}</span>
                  <span className="mini-sub">of {techs.length} total</span>
                </article>
                <article className="mini-card mini-green">
                  <span className="mini-label">Part needs open</span>
                  <span className="mini-value">
                    {partNeedsCount == null ? '—' : partNeedsCount}
                  </span>
                  <span className="mini-sub">jobs blocked on parts</span>
                </article>
              </section>
            </>
          )
        })()}
      </main>
    </div>
  )
}
