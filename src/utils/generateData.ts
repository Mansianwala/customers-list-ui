export type Customer = {
  id: number
  name: string
  phone: string
  email: string
  score: number
  lastMessageAt: number
  addedBy: string
  avatar: string
  addedByAvatar?: string
}
const firstNames = ['Arjun','Neha','Rohan','Anita','Priya','Kartik','Sana','Amit','Meera','Vikram','Rajat','Kavya','Ishaan','Ritu','Varun']
const lastNames = ['Sharma','Verma','Patel','Reddy','Khan','Gupta','Mehta','Kapoor','Nair','Das']

function hashNumber(seed: number) {
  // simple deterministic hash
  let x = seed
  x = ((x >>> 16) ^ x) * 0x45d9f3b
  x = ((x >>> 16) ^ x) * 0x45d9f3b
  x = (x >>> 16) ^ x
  return Math.abs(x)
}

function seededRandom(seed: number) {
  const h = hashNumber(seed)
  return (h % 1000000) / 1000000
}

function initialsFor(name: string) {
  return name.split(' ').map(s => s[0]).slice(0,2).join('').toUpperCase()
}

function colorFor(seed: number) {
  const colors = ['#F59E0B','#EF4444','#06B6D4','#10B981','#7C3AED','#F97316','#3B82F6']
  return colors[hashNumber(seed) % colors.length]
}

function svgAvatarDataUrl(name: string, seed: number, size = 64) {
  const initials = initialsFor(name)
  const bg = colorFor(seed)
  const svg = `
  <svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}' viewBox='0 0 ${size} ${size}'>
    <rect width='100%' height='100%' fill='${bg}' rx='${size*0.2}' />
    <text x='50%' y='55%' dominant-baseline='middle' text-anchor='middle' font-family='Arial, Helvetica, sans-serif' font-size='${Math.round(size*0.38)}' fill='white'>${initials}</text>
  </svg>`
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg)
}

export function generateCustomers(count: number, startId = 1): Customer[] {
  const out: Customer[] = new Array(count)
  for (let i = 0; i < count; i++) out[i] = generateCustomer(startId + i)
  return out
}

export function generateCustomer(id: number): Customer {
  const seed = id
  // pick names deterministically
  const fn = firstNames[seed % firstNames.length]
  const ln = lastNames[Math.floor(seed / firstNames.length) % lastNames.length]
  const name = `${fn} ${ln}`
  // phone: Indian-like mobile number starting with +91 7xxxx
  const local = 7000000000 + (hashNumber(seed) % 1000000000)
  const phone = `+91${String(local)}`
  const email = `${fn.toLowerCase()}.${ln.toLowerCase()}.${seed % 10000}@gmail.com`
  const score = Math.floor(seededRandom(seed) * 100)
  // spread timestamps over ~2 years
  const now = Date.now()
  const twoYears = 2 * 365 * 24 * 3600 * 1000
  const lastMessageAt = now - (hashNumber(seed) % twoYears)
  const addedByOptions = ['Kartikey Mishra','Priya Singh','Rahul Verma','Anita Desai']
  const addedBy = addedByOptions[hashNumber(seed) % addedByOptions.length]
  const avatar = svgAvatarDataUrl(name, seed, 48)
  const addedByAvatar = svgAvatarDataUrl(addedBy, seed + 9999, 20)
  return { id, name, phone, email, score, lastMessageAt, addedBy: addedBy, avatar: avatar, addedByAvatar }
}
