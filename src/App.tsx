import { useEffect, useMemo, useRef, useState } from 'react'
import { addItem, checkIn, checkOut, countsOf, dropItem, dropLog, findByCode, updateLocation } from './engine'
import { QrMark } from './qr.tsx'
import { sampleState } from './sample'
import { loadState, saveState, STORAGE_KEY } from './storage'
import {
  emptyState,
  formatWhen,
  isNonempty,
  qrPayload,
  suggestCode,
  uid,
  type Item,
} from './types'
import './App.css'

type Pending =
  | { kind: 'none' }
  | { kind: 'clear' }
  | { kind: 'sample' }
  | { kind: 'remove-item'; id: string }
  | { kind: 'remove-log'; id: string }

type Notice = { text: string; tone: 'warn' | 'ok' } | null
type Draft = { id: string; mode: 'location' | 'out' | 'in'; location: string; borrower: string }

function Mark() {
  return (
    <svg className="mark" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#16110c" />
      <rect x="4.4" y="14.2" width="14.4" height="11.2" rx="1.5" fill="#c4a574" />
      <path
        d="M7.6 14.2V11.5c0-1.25 1.05-2.25 2.3-2.25h3.4c1.25 0 2.3 1 2.3 2.25v2.7"
        stroke="#c4a574"
        strokeWidth="1.7"
        strokeLinecap="round"
        fill="none"
      />
      <rect x="4.4" y="17.4" width="14.4" height="2.15" fill="#16110c" opacity="0.38" />
      <rect x="20.6" y="6.8" width="6.2" height="6.2" rx="0.7" fill="#e0b04a" />
      <rect x="22" y="8.2" width="3.4" height="3.4" fill="#16110c" />
      <rect x="22.7" y="8.9" width="2" height="2" fill="#e0b04a" />
      <rect x="20.6" y="19" width="6.2" height="6.2" rx="0.7" fill="#e0b04a" />
      <rect x="22" y="20.4" width="3.4" height="3.4" fill="#16110c" />
      <rect x="22.7" y="21.1" width="2" height="2" fill="#e0b04a" />
      <rect x="20.6" y="13.8" width="2.5" height="2.2" fill="#e0b04a" />
      <rect x="24.3" y="13.8" width="2.5" height="2.2" fill="#e0b04a" />
    </svg>
  )
}

export default function App() {
  const [state, setState] = useState(loadState)
  const [pending, setPending] = useState<Pending>({ kind: 'none' })
  const [notice, setNotice] = useState<Notice>(null)
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [location, setLocation] = useState('')
  const [enterCode, setEnterCode] = useState('')
  const [enterWho, setEnterWho] = useState('')
  const [enterWhere, setEnterWhere] = useState('')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [qrItem, setQrItem] = useState<Item | null>(null)
  const pendingRef = useRef<Pending>({ kind: 'none' })
  const counts = useMemo(() => countsOf(state.items), [state.items])

  useEffect(() => {
    saveState(state)
  }, [state])

  useEffect(() => {
    if (pending.kind === 'none') return
    const timer = window.setTimeout(() => {
      pendingRef.current = { kind: 'none' }
      setPending({ kind: 'none' })
    }, 8000)
    return () => window.clearTimeout(timer)
  }, [pending])

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(null), 5000)
    return () => window.clearTimeout(timer)
  }, [notice])

  function flash(text: string, tone: 'warn' | 'ok' = 'warn') {
    setNotice({ text, tone })
  }

  function resetPending() {
    pendingRef.current = { kind: 'none' }
    setPending({ kind: 'none' })
  }

  function requestSample() {
    if (!isNonempty(state)) {
      setState(sampleState())
      resetPending()
      flash('Sample crib loaded. Drill is out to Alex in the Garage.', 'ok')
      return
    }
    if (pendingRef.current.kind === 'sample') {
      setState(sampleState())
      resetPending()
      flash('Sample crib loaded. Drill is out to Alex in the Garage.', 'ok')
      return
    }
    pendingRef.current = { kind: 'sample' }
    setPending({ kind: 'sample' })
  }

  function confirmSample(event?: { preventDefault?: () => void }) {
    event?.preventDefault?.()
    if (pendingRef.current.kind !== 'sample') return
    setState(sampleState())
    resetPending()
    flash('Sample crib loaded. Drill is out to Alex in the Garage.', 'ok')
  }

  function requestClear() {
    if (!isNonempty(state)) return
    pendingRef.current = { kind: 'clear' }
    setPending({ kind: 'clear' })
    flash('Click Empty crib to clear.')
  }

  function confirmClear(event?: { preventDefault?: () => void }) {
    event?.preventDefault?.()
    if (pendingRef.current.kind !== 'clear') return
    setState(emptyState())
    setDraft(null)
    setQrItem(null)
    resetPending()
    flash('Crib emptied.', 'ok')
  }

  function requestRemoveItem(id: string) {
    if (pendingRef.current.kind === 'remove-item' && pendingRef.current.id === id) {
      setState(dropItem(state, id))
      if (qrItem?.id === id) setQrItem(null)
      if (draft?.id === id) setDraft(null)
      resetPending()
      return
    }
    pendingRef.current = { kind: 'remove-item', id }
    setPending({ kind: 'remove-item', id })
  }

  function requestRemoveLog(id: string) {
    if (pendingRef.current.kind === 'remove-log' && pendingRef.current.id === id) {
      setState(dropLog(state, id))
      resetPending()
      return
    }
    pendingRef.current = { kind: 'remove-log', id }
    setPending({ kind: 'remove-log', id })
  }

  function submitItem() {
    const trimmed = name.trim()
    if (!trimmed) {
      flash('Name the tool first.')
      return
    }
    const taken = new Set(state.items.map((item) => item.code.toUpperCase()))
    const nextCode = (code.trim() || suggestCode(trimmed, taken)).toUpperCase()
    if (taken.has(nextCode)) {
      flash(`Code ${nextCode} is already on a tool.`)
      return
    }
    const item: Item = {
      id: uid(),
      name: trimmed,
      code: nextCode,
      location: location.trim() || 'Crib',
      status: 'in',
      borrower: null,
      checkedOutAt: null,
    }
    setState(addItem(state, item))
    setName('')
    setCode('')
    setLocation('')
    resetPending()
    flash(`${item.name} (${item.code}) is in the crib.`, 'ok')
  }

  function applyDraft() {
    if (!draft) return
    if (draft.mode === 'location') {
      const next = draft.location.trim()
      if (!next) {
        flash('Set a shelf, bin, or last-seen spot.')
        return
      }
      setState(updateLocation(state, draft.id, next))
      setDraft(null)
      flash('Location updated.', 'ok')
      return
    }
    if (draft.mode === 'out') {
      const who = draft.borrower.trim()
      if (!who) {
        flash('Who is borrowing it?')
        return
      }
      const next = checkOut(state, draft.id, who, draft.location)
      const item = next.items.find((row) => row.id === draft.id)
      setState(next)
      setDraft(null)
      flash(`${item?.name ?? 'Item'} is out to ${who}.`, 'ok')
      return
    }
    const next = checkIn(state, draft.id, draft.location)
    const item = next.items.find((row) => row.id === draft.id)
    setState(next)
    setDraft(null)
    flash(`${item?.name ?? 'Item'} is back in the crib.`, 'ok')
  }

  function applyCode() {
    const item = findByCode(state, enterCode)
    if (!item) {
      flash('No tool matches that code.')
      return
    }
    if (item.status === 'in') {
      const who = enterWho.trim()
      if (!who) {
        flash(`Enter who is taking ${item.name}.`)
        return
      }
      const next = checkOut(state, item.id, who, enterWhere)
      setState(next)
      setEnterCode('')
      setEnterWho('')
      setEnterWhere('')
      resetPending()
      flash(`${item.name} is out to ${who}.`, 'ok')
      return
    }
    const next = checkIn(state, item.id, enterWhere)
    setState(next)
    setEnterCode('')
    setEnterWho('')
    setEnterWhere('')
    resetPending()
    flash(`${item.name} is back in the crib.`, 'ok')
  }

  const enterMatch = findByCode(state, enterCode)

  return (
    <div className="app">
      <header className="top">
        <div className="brand">
          <Mark />
          <div>
            <h1>CribQR</h1>
            <p className="tag">Who borrowed what.</p>
          </div>
        </div>
        <div className="tools">
          {pending.kind === 'sample' ? (
            <button type="button" className="ghost warn" onClick={requestSample}>
              Sure?
            </button>
          ) : (
            <button type="button" className="ghost" onClick={requestSample}>
              Sample
            </button>
          )}
          <button
            type="button"
            className="ghost danger"
            disabled={!isNonempty(state)}
            onClick={requestClear}
          >
            Clear
          </button>
        </div>
      </header>

      <p className="blurb">
        Shared property and tool inventory. Check a drill out, park the last shelf or job-site, and print a
        <code> cribqr:&lt;id&gt; </code>
        sticker. State stays in this browser under {STORAGE_KEY}. No camera required — type the short code.
      </p>

      {pending.kind === 'clear' ? (
        <button
          type="button"
          className="empty-bar"
          data-testid="empty-crib"
          onMouseDown={confirmClear}
          onPointerDown={confirmClear}
          onClick={confirmClear}
        >
          Empty crib
        </button>
      ) : pending.kind === 'sample' ? (
        <button type="button" className="empty-bar sample" onClick={confirmSample}>
          Load sample
        </button>
      ) : notice ? (
        <div className={`notice ${notice.tone}`}>{notice.text}</div>
      ) : null}

      {pending.kind !== 'none' && notice && pending.kind === 'clear' ? (
        <div className={`notice ${notice.tone}`}>{notice.text}</div>
      ) : null}

      <ul className="counts">
        <li className="hot">
          <strong>{counts.inn}</strong> in crib
        </li>
        <li className="now">
          <strong>{counts.out}</strong> out
        </li>
        <li>
          <strong>{counts.items}</strong> items
        </li>
      </ul>

      <section className="composer">
        <p className="kicker">Enter code</p>
        <div className="composer-grid code-grid">
          <label>
            Code
            <input
              type="text"
              value={enterCode}
              onChange={(event) => setEnterCode(event.target.value)}
              placeholder="DRL or cribqr:drl"
              autoCapitalize="characters"
            />
          </label>
          <label>
            Borrower
            <input
              type="text"
              value={enterWho}
              onChange={(event) => setEnterWho(event.target.value)}
              placeholder="Needed to check out"
            />
          </label>
          <label>
            Location
            <input
              type="text"
              value={enterWhere}
              onChange={(event) => setEnterWhere(event.target.value)}
              placeholder="Optional last seen"
            />
          </label>
          <button type="button" className="solid" onClick={applyCode} disabled={!enterCode.trim()}>
            {enterMatch?.status === 'out' ? 'Return' : 'Check out'}
          </button>
        </div>
        {enterMatch ? (
          <p className="hint">
            {enterMatch.name} · {enterMatch.code} · {enterMatch.status === 'out' ? `out to ${enterMatch.borrower}` : `in at ${enterMatch.location}`}
          </p>
        ) : null}
      </section>

      <section className="composer">
        <p className="kicker">Add item</p>
        <form
          className="composer-grid add-grid"
          onSubmit={(event) => {
            event.preventDefault()
            submitItem()
          }}
        >
          <label>
            Name
            <input type="text" value={name} onChange={(event) => setName(event.target.value)} placeholder="Impact driver" />
          </label>
          <label>
            Code
            <input type="text" value={code} onChange={(event) => setCode(event.target.value)} placeholder="Auto if blank" />
          </label>
          <label>
            Location
            <input type="text" value={location} onChange={(event) => setLocation(event.target.value)} placeholder="Shelf / bin" />
          </label>
          <button type="submit" className="solid" disabled={!name.trim()}>
            Add
          </button>
        </form>
      </section>

      <section className="section">
        <p className="kicker">Crib</p>
        {state.items.length === 0 ? (
          <p className="empty">Load the sample or add a tool. Each item gets a printable cribqr sticker.</p>
        ) : (
          <div className="list">
            {state.items.map((item) => {
              const armed = pending.kind === 'remove-item' && pending.id === item.id
              const open = draft?.id === item.id ? draft : null
              return (
                <article key={item.id} className={`card ${item.status}`}>
                  <div>
                    <div className="card-head">
                      <h2>{item.name}</h2>
                      <span className="badge code">{item.code}</span>
                      <span className={`badge ${item.status}`}>{item.status === 'out' ? 'out' : 'in crib'}</span>
                    </div>
                    <p className="meta">
                      <span>{item.location || 'No location'}</span>
                      {item.status === 'out' && item.borrower ? <span>with {item.borrower}</span> : null}
                      {item.checkedOutAt ? <span>{formatWhen(item.checkedOutAt)}</span> : null}
                    </p>
                    {open ? (
                      <div className="draft">
                        {open.mode !== 'location' ? (
                          <label>
                            Borrower
                            <input
                              type="text"
                              value={open.borrower}
                              onChange={(event) => setDraft({ ...open, borrower: event.target.value })}
                              placeholder="Name"
                              disabled={open.mode === 'in'}
                            />
                          </label>
                        ) : null}
                        <label>
                          Location
                          <input
                            type="text"
                            value={open.location}
                            onChange={(event) => setDraft({ ...open, location: event.target.value })}
                            placeholder="Shelf / bin / last seen"
                          />
                        </label>
                        <div className="card-actions">
                          <button type="button" className="tiny solid" onClick={applyDraft}>
                            {open.mode === 'location' ? 'Save location' : open.mode === 'out' ? 'Check out' : 'Return'}
                          </button>
                          <button type="button" className="tiny" onClick={() => setDraft(null)}>
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </div>
                  <div className="card-actions">
                    <button type="button" className="tiny" onClick={() => setQrItem(item)}>
                      Show QR
                    </button>
                    <button
                      type="button"
                      className="tiny"
                      onClick={() => setDraft({ id: item.id, mode: 'location', location: item.location, borrower: item.borrower ?? '' })}
                    >
                      Edit location
                    </button>
                    {item.status === 'out' ? (
                      <button
                        type="button"
                        className="tiny solid"
                        onClick={() =>
                          setDraft({ id: item.id, mode: 'in', location: item.location, borrower: item.borrower ?? '' })
                        }
                      >
                        Return
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="tiny solid"
                        onClick={() => setDraft({ id: item.id, mode: 'out', location: item.location, borrower: '' })}
                      >
                        Check out
                      </button>
                    )}
                    <button
                      type="button"
                      className={`tiny danger${armed ? ' warn' : ''}`}
                      onClick={() => requestRemoveItem(item.id)}
                    >
                      {armed ? 'Sure?' : 'Remove'}
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      <section className="section">
        <p className="kicker">Log</p>
        {state.log.length === 0 ? (
          <p className="empty">Checkout and return events land here. Last 40 stay in this browser.</p>
        ) : (
          <div className="list">
            {state.log.map((entry) => {
              const armed = pending.kind === 'remove-log' && pending.id === entry.id
              return (
                <article key={entry.id} className="pick-row">
                  <div>
                    <h3>
                      {entry.itemName} · {entry.code}
                    </h3>
                    <p className="pick-meta">
                      <span className={`choice ${entry.kind}`}>{entry.kind === 'out' ? 'checked out' : 'returned'}</span>
                      {entry.borrower ? <span>{entry.borrower}</span> : null}
                      <span>{entry.location}</span>
                      <span className="when">{formatWhen(entry.at)}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    className={`tiny danger${armed ? ' warn' : ''}`}
                    onClick={() => requestRemoveLog(entry.id)}
                  >
                    {armed ? 'Sure?' : 'Remove'}
                  </button>
                </article>
              )
            })}
          </div>
        )}
      </section>

      {qrItem ? (
        <div className="qr-card-wrap">
          <div className="qr-card" role="dialog" aria-label={`QR for ${qrItem.name}`}>
            <p className="kicker">Printable QR</p>
            <h2>
              {qrItem.name} · {qrItem.code}
            </h2>
            <QrMark value={qrPayload(qrItem)} label={`QR ${qrPayload(qrItem)}`} />
            <p className="qr-payload">{qrPayload(qrItem)}</p>
            <p className="hint">Screenshot or print this card. Encode is local. No camera scan in the app — type the code.</p>
            <button type="button" className="ghost" onClick={() => setQrItem(null)}>
              Close
            </button>
          </div>
        </div>
      ) : null}

      <p className="foot">Local only. No login, no cloud, no camera. Who borrowed what. · cribqr-v1</p>
    </div>
  )
}
