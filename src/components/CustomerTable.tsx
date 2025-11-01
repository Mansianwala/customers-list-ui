import React, { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
// @ts-ignore - worker import
import SearchWorker from '../workers/search.worker?worker'
import { Customer, generateCustomer } from '../utils/generateData'

const PAGE_SIZE = 30
const ROW_HEIGHT = 64
const TOTAL = 1_000_000

type SortState = { key: keyof Customer | null; dir: 'asc' | 'desc' | null }

function formatDate(ts: number) {
  const d = new Date(ts)
  return d.toLocaleDateString() + ' ' + d.toLocaleTimeString()
}

export default function CustomerTable({ onSelectionChange }: { onSelectionChange?: (n: number) => void }) {
  const [scrollTop, setScrollTop] = useState(0)
  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [workerResults, setWorkerResults] = useState<any[] | null>(null)
  const [workerPage, setWorkerPage] = useState(1)
  const [searching, setSearching] = useState(false)
  const [searchProgress, setSearchProgress] = useState<{ processed: number; total: number; resultsCount: number } | null>(null)
  const workerRef = useRef<Worker | null>(null)
  const [selected, setSelected] = useState<Set<number>>(new Set())
  useEffect(() => { if (onSelectionChange) onSelectionChange(selected.size) }, [selected, onSelectionChange])
  const [sort, setSort] = useState<SortState>({ key: null, dir: null })
  const [showFilters, setShowFilters] = useState(false)
  const filterBtnRef = useRef<HTMLButtonElement | null>(null)
  const [filterPos, setFilterPos] = useState<{ top: number; left: number } | null>(null)

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query.trim().toLowerCase()), 250)
    return () => clearTimeout(t)
  }, [query])

  // run full-dataset worker search when debouncedQuery changes
  useEffect(() => {
    // when debouncedQuery changes, cancel any inflight worker and reset worker paging
    if (!debouncedQuery) {
      // clear worker mode and return to local paging
      setWorkerResults(null)
      setWorkerPage(1)
      setSearching(false)
      if (workerRef.current) {
        workerRef.current.postMessage({ type: 'cancel' })
        workerRef.current.terminate()
        workerRef.current = null
      }
      return
    }

    // start first worker page for the query
    setWorkerResults([])
    setWorkerPage(1)
    requestWorkerPage(1, debouncedQuery, sort)
    // cleanup
    return () => {
      if (workerRef.current) {
        workerRef.current.postMessage({ type: 'cancel' })
        workerRef.current.terminate()
        workerRef.current = null
      }
    }
  }, [debouncedQuery])

  const containerRef = useRef<HTMLDivElement | null>(null)
  const [page, setPage] = useState(1)
  const [loaded, setLoaded] = useState<Customer[]>(() => {
    const initial: Customer[] = []
    for (let i = 1; i <= PAGE_SIZE; i++) initial.push(generateCustomer(i))
    return initial
  })

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const onScroll = () => {
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - 150) {
        // load more: if we are using workerResults (search/sort mode) request next worker page,
        // otherwise load the next local generated page
        if (workerResults) {
          // request next page from worker
          setWorkerPage(p => {
            const next = p + 1
            requestWorkerPage(next, debouncedQuery || '', sort)
            return next
          })
        } else {
          setPage(p => p + 1)
        }
      }
    }
    el.addEventListener('scroll', onScroll)
    return () => el.removeEventListener('scroll', onScroll)
  }, [])

  // append new page when page increases
  useEffect(() => {
    if (page <= 1) return
    const start = (page - 1) * PAGE_SIZE + 1
    const end = Math.min(page * PAGE_SIZE, TOTAL)
    const chunk: Customer[] = []
    for (let i = start; i <= end; i++) chunk.push(generateCustomer(i))
    setLoaded(prev => prev.concat(chunk))
  }, [page])

  // helper: request a specific page from the worker (for global search/sort)
  function requestWorkerPage(pageToRequest: number, q: string, sortState: SortState) {
    // cancel any existing worker
    if (workerRef.current) {
      workerRef.current.postMessage({ type: 'cancel' })
      workerRef.current.terminate()
      workerRef.current = null
    }
    setSearching(true)
    setSearchProgress(null)
    const w = new SearchWorker()
    workerRef.current = w
    w.postMessage({ type: 'search', query: q, total: 1000000, page: pageToRequest, pageSize: PAGE_SIZE, sort: sortState })
    w.onmessage = (ev: MessageEvent) => {
      const msg = (ev.data as any)
      if (msg.type === 'progress') {
        setSearchProgress({ processed: msg.processed, total: msg.total, resultsCount: msg.resultsCount || 0 })
      }
      if (msg.type === 'result') {
        // append the returned page slice to existing workerResults
        setWorkerResults(prev => {
          const next = prev ? prev.concat(msg.results) : msg.results
          return next
        })
        setSearching(false)
        setSearchProgress(null)
        // keep the worker alive only during the request, then cleanup
        w.terminate()
        workerRef.current = null
      }
    }
  }

  // Simple client-side sorting and searching applied to the loaded pages or worker results.
  const processed = useMemo(() => {
    // When workerResults exists we treat that as the authoritative view (already searched/sorted/paged)
    let view: Customer[] = workerResults && workerResults.length ? workerResults : loaded
    // If we're in local mode but there is a debounced query, filter locally
    if (!workerResults && debouncedQuery) {
      const q = debouncedQuery
      view = view.filter(c => c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q))
    }
    // If workerResults is null (local), apply local sort if requested
    if (!workerResults && sort.key && sort.dir) {
      view = [...view].sort((a, b) => {
        const ak = a[sort.key!]
        const bk = b[sort.key!]
        if (ak == null || bk == null) return 0
        if (typeof ak === 'number' && typeof bk === 'number') return sort.dir === 'asc' ? ak - bk : bk - ak
        const as = String(ak).localeCompare(String(bk))
        return sort.dir === 'asc' ? as : -as
      })
    }
    return view
  }, [loaded, debouncedQuery, sort, workerResults])

  const toggleSort = (key: keyof Customer) => {
    setSort(s => {
      const next: SortState = (s.key !== key) ? { key, dir: 'asc' } : (s.dir === 'asc' ? { key, dir: 'desc' } : { key: null, dir: null })
      // If next sort is null, clear worker results and stop searching
      if (!next.key) {
        if (workerRef.current) { workerRef.current.postMessage({ type: 'cancel' }); workerRef.current.terminate(); workerRef.current = null }
        setWorkerResults(null)
        setWorkerPage(1)
        setSearching(false)
        setSearchProgress(null)
        return next
      }
      // For any active sort, start worker-driven paged retrieval (page 1)
      const q = debouncedQuery || ''
      setWorkerResults([])
      setWorkerPage(1)
      requestWorkerPage(1, q, next)
      return next
    })
  }

  return (
    <div className="table-wrapper">
      <div className="controls">
        <input placeholder="Search Customers" value={query} onChange={e => setQuery(e.target.value)} />
        <div className="filters">
          <button ref={filterBtnRef} onClick={() => {
            if (showFilters) {
              setShowFilters(false)
              setFilterPos(null)
            } else {
              const rect = filterBtnRef.current!.getBoundingClientRect()
              // align dropdown left with the table container's inner padding (16px)
              // anchor dropdown under the filter button (left aligned with button)
              const left = rect.left + window.scrollX
              setFilterPos({ top: rect.bottom + window.scrollY + 8, left })
              setShowFilters(true)
            }
          }}>
            <img src="/media/test_Filter.svg" alt="f" style={{height:18}} />
            Add Filters
          </button>
        </div>
      </div>

      <div style={{display:'flex',alignItems:'center',gap:12,marginBottom:8}}>
        {searching ? <div className="small">Searching...</div> : null}
        {searchProgress ? (
          <div style={{width:220}}>
            <div style={{height:6,background:'#f1f5f9',borderRadius:6,overflow:'hidden'}}>
              <div style={{width: `${Math.floor((searchProgress.processed/searchProgress.total)*100)}%`,height:6,background:'#60a5fa'}} />
            </div>
          </div>
        ) : null}
        {workerResults ? <div className="small">{workerResults.length} results</div> : null}
      </div>

      <div className="table-container" ref={containerRef}>
          <table className="customers">
            <thead>
              <tr>
                  <th style={{width:48}}><input type="checkbox" onChange={(e) => {
                    const checked = e.target.checked;
                    const newSelected = new Set<number>(checked ? processed.map(c => c.id) : []);
                    setSelected(newSelected);
                  }} /></th>
                <th onClick={() => toggleSort('name')}>Customer {sort.key === 'name' ? (sort.dir === 'asc' ? '▲' : '▼') : ''}</th>
                <th onClick={() => toggleSort('score')}>Score {sort.key === 'score' ? (sort.dir === 'asc' ? '▲' : '▼') : ''}</th>
                <th onClick={() => toggleSort('email')}>Email {sort.key === 'email' ? (sort.dir === 'asc' ? '▲' : '▼') : ''}</th>
                <th onClick={() => toggleSort('lastMessageAt')}>Last message sent at</th>
                <th>Added by</th>
              </tr>
            </thead>
            <tbody>
                {processed.map((c, index) => (
                <tr key={c.id} style={{ height: ROW_HEIGHT }}>
                    <td><input type="checkbox" checked={selected.has(c.id)} onChange={() => {
                      const newSelected = new Set(selected);
                      if (newSelected.has(c.id)) {
                        newSelected.delete(c.id);
                      } else {
                        newSelected.add(c.id);
                      }
                      setSelected(newSelected);
                    }} /></td>
                  <td className="name-cell">
                    <img src={c.avatar} alt="a" className="avatar" />
                    <div>
                      <div className="name">{c.name}</div>
                      <div className="email small">{c.phone}</div>
                    </div>
                  </td>
                  <td style={{textAlign:'center'}}>{c.score}</td>
                  <td className="small">{c.email}</td>
                  <td className="small">{formatDate(c.lastMessageAt)}</td>
                  <td className="small added-by-cell">
                    <img src={
                      // use addedByAvatar if available, otherwise fallback
                      // @ts-ignore
                      c.addedByAvatar || '/media/test_user-3 3.svg'
                    } alt={c.addedBy} className="by-avatar" />
                    <span>{c.addedBy}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {showFilters && filterPos && createPortal(
          <div className="filters-dropdown filters-dropdown-portal" style={{ position: 'absolute', top: filterPos.top, left: filterPos.left }}>
            <div>Filter 1</div>
            <div>Filter 2</div>
            <div>Filter 3</div>
            <div>Filter 4</div>
          </div>,
          document.body
        )}
      <div className="loading">Loaded {loaded.length} of {TOTAL} rows</div>
    </div>
  )
}
