// Worker: performs a chunked search over deterministic generated customers.
const firstNames = ['Arjun','Neha','Rohan','Anita','Priya','Kartik','Sana','Amit','Meera','Vikram','Rajat','Kavya','Ishaan','Ritu','Varun']
const lastNames = ['Sharma','Verma','Patel','Reddy','Khan','Gupta','Mehta','Kapoor','Nair','Das']

function hashNumber(seed: number) {
  let x = seed
  x = ((x >>> 16) ^ x) * 0x45d9f3b
  x = ((x >>> 16) ^ x) * 0x45d9f3b
  x = (x >>> 16) ^ x
  return Math.abs(x)
}

function initialsFor(name: string) {
  return name.split(' ').map(s => s[0]).slice(0,2).join('').toUpperCase()
}

function colorFor(seed: number) {
  const colors = ['#F59E0B','#EF4444','#06B6D4','#10B981','#7C3AED','#F97316','#3B82F6']
  return colors[hashNumber(seed) % colors.length]
}

function svgAvatarDataUrl(name: string, seed: number, size = 48) {
  const initials = initialsFor(name)
  const bg = colorFor(seed)
  const svg = `\n  <svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}' viewBox='0 0 ${size} ${size}'>\n    <rect width='100%' height='100%' fill='${bg}' rx='${size*0.2}' />\n    <text x='50%' y='55%' dominant-baseline='middle' text-anchor='middle' font-family='Arial, Helvetica, sans-serif' font-size='${Math.round(size*0.38)}' fill='white'>${initials}</text>\n  </svg>`
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg)
}

function generateCustomerMinimal(id: number) {
  const seed = id
  const fn = firstNames[seed % firstNames.length]
  const ln = lastNames[Math.floor(seed / firstNames.length) % lastNames.length]
  const name = `${fn} ${ln}`
  const local = 7000000000 + (hashNumber(seed) % 1000000000)
  const phone = `+91${String(local)}`
  const email = `${fn.toLowerCase()}.${ln.toLowerCase()}.${seed % 10000}@gmail.com`
  const score = Math.floor((hashNumber(seed) % 1000000) / 10000)
  const now = Date.now()
  const twoYears = 2 * 365 * 24 * 3600 * 1000
  const lastMessageAt = now - (hashNumber(seed) % twoYears)
  const addedByOptions = ['Kartikey Mishra','Priya Singh','Rahul Verma','Anita Desai']
  const addedBy = addedByOptions[hashNumber(seed) % addedByOptions.length]
  const avatar = svgAvatarDataUrl(name, seed, 48)
  const addedByAvatar = svgAvatarDataUrl(addedBy, seed + 9999, 20)
  return { id, name, phone, email, score, lastMessageAt, addedBy, avatar, addedByAvatar }
}

let aborted = false

onmessage = async (ev) => {
  const data = ev.data
  if (!data) return

  if (data.type === 'cancel') {
    aborted = true
    return
  }

  if (data.type === 'search') {
    aborted = false
    const q = (data.query || '').toLowerCase()
    const total = data.total || 1000000
    const page = data.page || 1
    const pageSize = data.pageSize || 30
    const desired = (data.maxResults) ? data.maxResults : page * pageSize
    const sort = data.sort || null // { key, dir }
    const chunk = data.chunk || 5000
    const collected = []
    let processed = 0

    for (let start = 1; start <= total; start += chunk) {
      if (aborted) break
      const end = Math.min(total, start + chunk - 1)
      for (let i = start; i <= end; i++) {
        if (aborted) break
        const c = generateCustomerMinimal(i)
        if (q.length === 0 || c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q)) {
          collected.push(c)
          if (collected.length >= desired) break
        }
      }
      processed = Math.min(end, total)
      postMessage({ type: 'progress', processed, total, resultsCount: collected.length })
      if (collected.length >= desired || aborted) break
      // yield to event loop so UI remains responsive
      await new Promise(r => setTimeout(r, 0))
    }

    // sort collected matches if requested
    if (sort && sort.key) {
      const key = sort.key as keyof typeof collected[0]
      const dir = sort.dir === 'asc' ? 1 : -1
      collected.sort((a, b) => {
        // @ts-ignore
        const ak = a[key]
        // @ts-ignore
        const bk = b[key]
        if (ak == null || bk == null) return 0
        if (typeof ak === 'number' && typeof bk === 'number') return (ak - bk) * dir
        return String(ak).localeCompare(String(bk)) * dir
      })
    }

    // compute page slice from collected matches
    const startIndex = (page - 1) * pageSize
    const endIndex = Math.min(page * pageSize, collected.length)
    const pageSlice = collected.slice(startIndex, endIndex)
    const hasMoreMatches = collected.length > endIndex

    postMessage({ type: 'result', page, pageSize, results: pageSlice, processed, totalScanned: processed, totalMatchesFound: collected.length, hasMoreMatches, done: !hasMoreMatches })
  }
}
