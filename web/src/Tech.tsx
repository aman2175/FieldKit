import { useEffect, useState } from 'react'

type Props = {
  tenant: string
  name: string
  techId: string
  onSignOut: () => void
}

type Shift = {
  id: string
  technician_id: string
  starts_at: string
  ends_at: string
}

type Job = {
  id: string
  title: string
  status: string
  customer_name?: string | null
  site_address?: string | null
}

type JobDetail = {
  id: string
  title: string
  status: string
  customer_name: string | null
  customer_phone: string | null
  site_address: string | null
  site_lat: number | null
  site_lon: number | null
  skill_name: string | null
  sla_due_at: string | null
  assigned_at: string | null
  started_at: string | null
}

type TechRow = {
  id: string
  truck_id: string | null
  lat: number | null
  lon: number | null
}

type Truck = {
  id: string
  label: string
}

function mapEmbed(
  techLat: number | null,
  techLon: number | null,
  jobLat: number | null,
  jobLon: number | null,
) {
  const points = [
    techLat != null && techLon != null ? { lat: techLat, lon: techLon } : null,
    jobLat != null && jobLon != null ? { lat: jobLat, lon: jobLon } : null,
  ].filter(Boolean) as { lat: number; lon: number }[]
  if (points.length === 0) return ''
  const lats = points.map((point) => point.lat)
  const lons = points.map((point) => point.lon)
  const pad = 0.02
  const marker = points[points.length - 1]
  return (
    'https://www.openstreetmap.org/export/embed.html?bbox=' +
    `${Math.min(...lons) - pad}%2C${Math.min(...lats) - pad}%2C` +
    `${Math.max(...lons) + pad}%2C${Math.max(...lats) + pad}` +
    `&layer=mapnik&marker=${marker.lat}%2C${marker.lon}`
  )
}

type Part = {
  id: string
  name: string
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

export default function Tech({ tenant, name, techId, onSignOut }: Props) {
  const [jobs, setJobs] = useState<Job[]>([])
  const [parts, setParts] = useState<Part[]>([])
  const [expandedId, setExpandedId] = useState('')
  const [jobNotes, setJobNotes] = useState<JobNote[]>([])
  const [jobPartNeeds, setJobPartNeeds] = useState<JobPartNeed[]>([])
  const [newNoteBody, setNewNoteBody] = useState('')
  const [newPartNeedId, setNewPartNeedId] = useState('')
  const [shift, setShift] = useState<Shift | null>(null)
  const [shiftHours, setShiftHours] = useState('8')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [vanId, setVanId] = useState('')
  const [vanLabel, setVanLabel] = useState('—')
  const [techLat, setTechLat] = useState<number | null>(null)
  const [techLon, setTechLon] = useState<number | null>(null)
  const [jobDetail, setJobDetail] = useState<JobDetail | null>(null)
  const [replanNote, setReplanNote] = useState('')

  function activeShift(rows: Shift[]) {
    const now = Date.now()
    return (
      rows.find((row) => {
        const start = new Date(row.starts_at).getTime()
        const end = new Date(row.ends_at).getTime()
        return start <= now && now <= end
      }) ?? null
    )
  }

  function loadShift() {
    fetch(`http://localhost:8001/shifts?technician_id=${techId}`, {
      headers: { 'X-Tenant-Id': tenant },
    })
      .then((res) => {
        if (!res.ok) throw new Error('Could not load shift')
        return res.json()
      })
      .then((data: Shift[]) => setShift(activeShift(data)))
      .catch(() => setError('Could not load shift'))
  }

  function loadJobs() {
    Promise.all([
      fetch(`http://localhost:8001/jobs?status=assigned&technician_id=${techId}`, {
        headers: { 'X-Tenant-Id': tenant },
      }),
      fetch(`http://localhost:8001/jobs?status=started&technician_id=${techId}`, {
        headers: { 'X-Tenant-Id': tenant },
      }),
    ])
      .then(async ([assignedRes, startedRes]) => {
        if (!assignedRes.ok || !startedRes.ok) {
          throw new Error('Could not load jobs')
        }
        const assigned: Job[] = await assignedRes.json()
        const started: Job[] = await startedRes.json()
        setError('')
        setJobs([...assigned, ...started])
      })
      .catch(() => setError('Could not load jobs'))
  }

  function loadParts() {
    fetch('http://localhost:8001/parts', {
      headers: { 'X-Tenant-Id': tenant },
    })
      .then((res) => (res.ok ? res.json() : []))
      .then((data: Part[]) => setParts(data))
      .catch(() => {})
  }

  function loadVan() {
    Promise.all([
      fetch('http://localhost:8001/techs', {
        headers: { 'X-Tenant-Id': tenant },
      }),
      fetch('http://localhost:8001/trucks', {
        headers: { 'X-Tenant-Id': tenant },
      }),
    ])
      .then(async ([techRes, truckRes]) => {
        if (!techRes.ok || !truckRes.ok) throw new Error('Could not load van')
        const techs: TechRow[] = await techRes.json()
        const trucks: Truck[] = await truckRes.json()
        const me = techs.find((tech) => tech.id === techId)
        const van = trucks.find((truck) => truck.id === me?.truck_id)
        setVanId(van?.id ?? '')
        setVanLabel(van?.label ?? '—')
        setTechLat(me?.lat ?? null)
        setTechLon(me?.lon ?? null)
      })
      .catch(() => {
        setVanId('')
        setVanLabel('—')
        setTechLat(null)
        setTechLon(null)
      })
  }

  function loadDetail(id: string) {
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
      .then(async ([jobRes, notesRes, needsRes]) => {
        if (!jobRes.ok || !notesRes.ok || !needsRes.ok) {
          throw new Error('Could not load detail')
        }
        setJobDetail(await jobRes.json())
        setJobNotes(await notesRes.json())
        setJobPartNeeds(await needsRes.json())
      })
      .catch(() => setError('Could not load detail'))
  }

  function toggleExpand(id: string) {
    if (expandedId === id) {
      setExpandedId('')
      setJobDetail(null)
      setJobNotes([])
      setJobPartNeeds([])
      setNewNoteBody('')
      setNewPartNeedId('')
      setReplanNote('')
      return
    }
    setExpandedId(id)
    setJobDetail(null)
    setNewNoteBody('')
    setNewPartNeedId('')
    setReplanNote('')
    loadDetail(id)
  }

  function replan(id: string) {
    setBusy(true)
    fetch(`http://localhost:8001/jobs/${id}/replan`, {
      method: 'POST',
      headers: { 'X-Tenant-Id': tenant },
    })
      .then((res) => {
        if (!res.ok) throw new Error('Could not replan')
        return res.json()
      })
      .then((data: { auto_assign: boolean; reason: string }) => {
        setReplanNote(
          data.auto_assign
            ? 'Replanned. Engine assigned a technician.'
            : `Replanned. Engine held the job: ${data.reason}`,
        )
        loadJobs()
        loadDetail(id)
      })
      .catch(() => setError('Could not replan'))
      .finally(() => setBusy(false))
  }

  function addNote(e: React.FormEvent) {
    e.preventDefault()
    if (!expandedId || !newNoteBody) return
    fetch(`http://localhost:8001/jobs/${expandedId}/notes`, {
      method: 'POST',
      headers: {
        'X-Tenant-Id': tenant,
        'X-Actor': 'technician',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ body: newNoteBody }),
    })
      .then((res) => {
        if (!res.ok) throw new Error('Could not add note')
        setNewNoteBody('')
        loadDetail(expandedId)
      })
      .catch(() => setError('Could not add note'))
  }

  function addPartNeed(e: React.FormEvent) {
    e.preventDefault()
    if (!expandedId || !newPartNeedId) return
    fetch(`http://localhost:8001/jobs/${expandedId}/part-needs`, {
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
        loadDetail(expandedId)
      })
      .catch(() => setError('Could not add part need'))
  }

  function readLocation(): Promise<{ lat: number; lon: number }> {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('Location is not available on this device'))
        return
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
        () => reject(new Error('Allow location to start shift')),
        { enableHighAccuracy: true, timeout: 10000 },
      )
    })
  }

  function startShift() {
    setBusy(true)
    setError('')
    readLocation()
      .then((loc) =>
        fetch(`http://localhost:8001/techs/${techId}/location`, {
          method: 'POST',
          headers: {
            'X-Tenant-Id': tenant,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ lat: loc.lat, lon: loc.lon }),
        }),
      )
      .then((res) => {
        if (!res.ok) throw new Error('Could not save location')
        const starts = new Date()
        const ends = new Date(starts.getTime() + Number(shiftHours) * 60 * 60 * 1000)
        return fetch('http://localhost:8001/shifts', {
          method: 'POST',
          headers: {
            'X-Tenant-Id': tenant,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            technician_id: techId,
            starts_at: starts.toISOString(),
            ends_at: ends.toISOString(),
            planned_hours: Number(shiftHours),
          }),
        })
      })
      .then((res) => {
        if (!res.ok) throw new Error('Could not start shift')
        loadShift()
        loadJobs()
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setBusy(false))
  }

  function endShift() {
    if (!shift) return
    setBusy(true)
    fetch(`http://localhost:8001/shifts/${shift.id}/end`, {
      method: 'POST',
      headers: { 'X-Tenant-Id': tenant },
    })
      .then((res) => {
        if (!res.ok) throw new Error('Could not end shift')
        setShift(null)
        setJobs([])
      })
      .catch(() => setError('Could not end shift'))
      .finally(() => setBusy(false))
  }

  useEffect(() => {
    loadShift()
    loadParts()
    loadVan()
  }, [tenant, techId])

  useEffect(() => {
    if (shift) loadJobs()
    else setJobs([])
  }, [tenant, techId, shift])

  function start(id: string) {
    fetch(`http://localhost:8001/jobs/${id}/start`, {
      method: 'POST',
      headers: { 'X-Tenant-Id': tenant },
    })
      .then((res) => {
        if (!res.ok) throw new Error('Could not start')
        loadJobs()
      })
      .catch(() => setError('Could not start'))
  }

  function complete(id: string) {
    fetch(`http://localhost:8001/jobs/${id}/complete`, {
      method: 'POST',
      headers: { 'X-Tenant-Id': tenant },
    })
      .then((res) => {
        if (!res.ok) throw new Error('Could not complete')
        loadJobs()
      })
      .catch(() => setError('Could not complete'))
  }

  return (
    <div className="tech">
      <header className="tech-top">
        <div>
          <div className="tech-brand">FIELDKIT</div>
          <div className="muted">{name}</div>
          <div className="muted">
            Van {vanLabel}
            {vanId ? ` · ${vanId.slice(0, 8)}` : ''}
          </div>
        </div>
        <button className="linkish" onClick={onSignOut}>Sign out</button>
      </header>

      <main className="tech-work">
        <section className="shift-bar">
          {shift ? (
            <>
              <div>
                <div className="tech-title">On shift</div>
                <p className="muted">
                  Until {new Date(shift.ends_at).toLocaleTimeString()}
                </p>
              </div>
              <button className="btn" onClick={endShift} disabled={busy}>
                End shift
              </button>
            </>
          ) : (
            <>
              <div>
                <div className="tech-title">Start your shift</div>
                <p className="muted">Location is saved so dispatch can score distance.</p>
              </div>
              <select
                className="input"
                value={shiftHours}
                onChange={(e) => setShiftHours(e.target.value)}
              >
                <option value="4">4 hours</option>
                <option value="8">8 hours</option>
                <option value="12">12 hours</option>
              </select>
              <button className="btn btn-primary" onClick={startShift} disabled={busy}>
                Start shift
              </button>
            </>
          )}
        </section>

        <h1>My jobs</h1>
        <p className="muted">Start a visit, then complete it.</p>

        {error && <p className="muted empty">{error}</p>}
        {!shift && <p className="muted empty">Start a shift to see your jobs.</p>}
        {shift && !error && jobs.length === 0 && (
          <p className="muted empty">No jobs waiting.</p>
        )}

        {jobs.map((job) => (
          <article className="tech-card" key={job.id}>
            <div className="tech-card-main">
              <div className="tech-title">{job.title}</div>
              <p className="job-id">{job.id}</p>
              <p className="muted">{job.customer_name ?? '—'}</p>
              <p className="muted">{job.site_address ?? '—'}</p>
              <span className={job.status === 'started' ? 'chip chip-ok' : 'chip'}>
                {job.status}
              </span>
            </div>
            <div className="tech-card-actions">
              {job.status === 'assigned' && (
                <button className="btn btn-primary" onClick={() => start(job.id)}>
                  Start
                </button>
              )}
              {job.status === 'started' && (
                <button className="btn btn-primary" onClick={() => complete(job.id)}>
                  Complete
                </button>
              )}
              <button className="btn" onClick={() => toggleExpand(job.id)}>
                {expandedId === job.id ? 'Hide details' : 'Details'}
              </button>
            </div>

            {expandedId === job.id && (
              <div className="tech-detail">
                {jobDetail && jobDetail.id === job.id && (
                  <>
                    <h3>Job file</h3>
                    <p>Customer: {jobDetail.customer_name ?? '—'}</p>
                    <p>Phone: {jobDetail.customer_phone ?? '—'}</p>
                    <p>Address: {jobDetail.site_address ?? '—'}</p>
                    <p>
                      Job location:{' '}
                      {jobDetail.site_lat != null && jobDetail.site_lon != null
                        ? `${jobDetail.site_lat}, ${jobDetail.site_lon}`
                        : '—'}
                    </p>
                    <p>
                      Your location:{' '}
                      {techLat != null && techLon != null
                        ? `${techLat}, ${techLon}`
                        : '—'}
                    </p>
                    <p>Skill: {jobDetail.skill_name ?? '—'}</p>
                    <p>
                      SLA:{' '}
                      {jobDetail.sla_due_at
                        ? new Date(jobDetail.sla_due_at).toLocaleString()
                        : '—'}
                    </p>
                    <p>
                      Assigned:{' '}
                      {jobDetail.assigned_at
                        ? new Date(jobDetail.assigned_at).toLocaleString()
                        : '—'}
                    </p>
                    <p>
                      Started:{' '}
                      {jobDetail.started_at
                        ? new Date(jobDetail.started_at).toLocaleString()
                        : '—'}
                    </p>
                    {mapEmbed(techLat, techLon, jobDetail.site_lat, jobDetail.site_lon) && (
                      <iframe
                        className="tech-map"
                        title="Job and technician map"
                        src={mapEmbed(techLat, techLon, jobDetail.site_lat, jobDetail.site_lon)}
                      />
                    )}
                  </>
                )}
                <h3>Notes</h3>
                {jobNotes.length === 0 && (
                  <p className="muted empty">No notes yet.</p>
                )}
                {jobNotes.map((note) => (
                  <div className="note" key={note.id}>
                    <p className="muted small">
                      {note.actor} ·{' '}
                      {new Date(note.created_at).toLocaleString()}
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
                    Save note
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
                    Request part
                  </button>
                </form>

                {job.status === 'started' && (
                  <>
                    <h3>Replan</h3>
                    <p className="muted">
                      Add a note or request a part, then replan. The engine
                      assigns. You do not pick the technician.
                    </p>
                    <button
                      className="btn btn-primary"
                      onClick={() => replan(job.id)}
                      disabled={busy}
                    >
                      Replan
                    </button>
                    {replanNote && <p className="muted">{replanNote}</p>}
                  </>
                )}
              </div>
            )}
          </article>
        ))}
      </main>
    </div>
  )
}
