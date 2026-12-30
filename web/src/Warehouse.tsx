import { useEffect, useState } from 'react'

type Props = {
  tenant: string
  name: string
  onSignOut: () => void
}

type Truck = {
  id: string
  label: string
  tech_name?: string | null
  part_qty?: number
}

type Part = {
  id: string
  name: string
}

type StockRow = {
  part_id: string
  qty: number
}

type PartNeed = {
  id: string
  job_id: string
  job_title: string
  job_status: string
  part_id: string
  part_name: string
  tech_name: string | null
  truck_id: string | null
  van_label: string | null
  reason: string | null
}

export default function Warehouse({ tenant, name, onSignOut }: Props) {
  const [trucks, setTrucks] = useState<Truck[]>([])
  const [parts, setParts] = useState<Part[]>([])
  const [stock, setStock] = useState<StockRow[]>([])
  const [truckId, setTruckId] = useState('')
  const [partId, setPartId] = useState('')
  const [qty, setQty] = useState('1')
  const [showNewVan, setShowNewVan] = useState(false)
  const [newVanLabel, setNewVanLabel] = useState('')
  const [showNewPart, setShowNewPart] = useState(false)
  const [newPartName, setNewPartName] = useState('')
  const [needs, setNeeds] = useState<PartNeed[]>([])
  const [error, setError] = useState('')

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

  function loadNeeds() {
    fetch('http://localhost:8001/warehouse/part-needs', {
      headers: { 'X-Tenant-Id': tenant },
    })
      .then((res) => {
        if (!res.ok) throw new Error('Could not load part needs')
        return res.json()
      })
      .then((data: PartNeed[]) => setNeeds(data))
      .catch(() => setError('Could not load part needs'))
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

  useEffect(() => {
    loadTrucks()
    loadParts()
    loadNeeds()
  }, [tenant])

  function pickTruck(id: string) {
    setTruckId(id)
    loadStock(id)
  }

  function pickNeed(need: PartNeed) {
    setPartId(need.part_id)
    if (need.truck_id) {
      setTruckId(need.truck_id)
      loadStock(need.truck_id)
    }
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

  function createPart(e: React.FormEvent) {
    e.preventDefault()
    if (!newPartName) return
    fetch('http://localhost:8001/parts', {
      method: 'POST',
      headers: {
        'X-Tenant-Id': tenant,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: newPartName }),
    })
      .then((res) => {
        if (!res.ok) throw new Error('Could not create part')
        setNewPartName('')
        setShowNewPart(false)
        loadParts()
      })
      .catch(() => setError('Could not create part'))
  }

  function restock(e: React.FormEvent) {
    e.preventDefault()
    const amount = Number(qty)
    if (!truckId || !partId || amount < 1) return
    fetch(`http://localhost:8001/trucks/${truckId}/stock`, {
      method: 'POST',
      headers: {
        'X-Tenant-Id': tenant,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ part_id: partId, qty: amount }),
    })
      .then((res) => {
        if (!res.ok) throw new Error('Could not restock')
        setPartId('')
        setQty('1')
        loadStock(truckId)
        loadTrucks()
        loadNeeds()
      })
      .catch(() => setError('Could not restock'))
  }

  return (
    <div className="tech">
      <header className="tech-top">
        <div>
          <div className="tech-brand">FIELDKIT</div>
          <div className="muted">{name} · Warehouse</div>
        </div>
        <button className="linkish" onClick={onSignOut}>Sign out</button>
      </header>

      <main className="wh-work">
        <div className="work-head">
          <div>
            <h1>Van stock</h1>
            <p className="muted">Pick a van, then add parts.</p>
          </div>
          <div className="work-head-actions">
            <button
              className="btn wh-add"
              onClick={() => setShowNewPart((prev) => !prev)}
            >
              {showNewPart ? 'Close' : 'New part'}
            </button>
            <button
              className="btn btn-primary wh-add"
              onClick={() => setShowNewVan((prev) => !prev)}
            >
              {showNewVan ? 'Close' : 'New van'}
            </button>
          </div>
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

        {showNewPart && (
          <form className="confirm" onSubmit={createPart}>
            <input
              className="input"
              placeholder="Part name, e.g. 40uF capacitor"
              value={newPartName}
              onChange={(e) => setNewPartName(e.target.value)}
            />
            <button
              className="btn btn-primary"
              type="submit"
              disabled={!newPartName}
            >
              Create part
            </button>
          </form>
        )}

        {error && <p className="muted empty">{error}</p>}

        <section className="board">
          <div className="board-head needs-grid">
            <span>Job</span>
            <span>Part</span>
            <span>Van</span>
            <span>Reason</span>
          </div>
          {needs.length === 0 && (
            <p className="muted empty">No parts needed for replan.</p>
          )}
          {needs.map((need) => (
            <button
              className="board-row needs-grid"
              key={need.id}
              onClick={() => pickNeed(need)}
            >
              <span>
                {need.job_title}
                <span className="muted"> · {need.job_status}</span>
              </span>
              <span>{need.part_name}</span>
              <span className="muted">
                {need.van_label ?? 'No van'}
                {need.tech_name ? ` · ${need.tech_name}` : ''}
              </span>
              <span className={need.reason === 'part_missing' ? 'chip chip-warn' : 'chip'}>
                {need.reason ?? need.job_status}
              </span>
            </button>
          ))}
        </section>

        <section className="board">
          <div className="board-head vans-grid">
            <span>Van number</span>
            <span>Technician</span>
            <span>Parts qty</span>
          </div>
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
              <span className="chip">{truck.part_qty ?? 0}</span>
            </button>
          ))}
        </section>

        {truckId && (
          <>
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

            <form className="wh-form" onSubmit={restock}>
              <select
                className="input"
                value={partId}
                onChange={(e) => setPartId(e.target.value)}
              >
                <option value="">Select part…</option>
                {parts.map((part) => (
                  <option key={part.id} value={part.id}>{part.name}</option>
                ))}
              </select>
              <input
                className="input"
                type="number"
                min="1"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
              />
              <button className="btn btn-primary" type="submit" disabled={!partId}>
                Add to van
              </button>
            </form>
          </>
        )}
      </main>
    </div>
  )
}
