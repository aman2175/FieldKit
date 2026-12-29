import { useEffect, useState } from 'react'

type Props = {
  tenant: string
  name: string
  onSignOut: () => void
}

type Job = {
  id: string
  title: string
  status: string
}

export default function Tech({ tenant, name, onSignOut }: Props) {
  const [jobs, setJobs] = useState<Job[]>([])
  const [error, setError] = useState('')

  function loadJobs() {
    Promise.all([
      fetch('http://localhost:8001/jobs?status=assigned', {
        headers: { 'X-Tenant-Id': tenant },
      }),
      fetch('http://localhost:8001/jobs?status=started', {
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

  useEffect(() => {
    loadJobs()
  }, [tenant])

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
        </div>
        <button className="linkish" onClick={onSignOut}>Sign out</button>
      </header>

      <main className="tech-work">
        <h1>My jobs</h1>
        <p className="muted">Start a visit, then complete it.</p>

        {error && <p className="muted empty">{error}</p>}
        {!error && jobs.length === 0 && (
          <p className="muted empty">No jobs waiting.</p>
        )}

        {jobs.map((job) => (
          <article className="tech-card" key={job.id}>
            <div>
              <div className="tech-title">{job.title}</div>
              <span className={job.status === 'started' ? 'chip chip-ok' : 'chip'}>
                {job.status}
              </span>
            </div>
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
          </article>
        ))}
      </main>
    </div>
  )
}
