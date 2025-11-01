import React, { useState } from 'react'
import CustomerTable from './components/CustomerTable'

export default function App() {
  const [selectedCount, setSelectedCount] = useState(0)
  return (
    <div className="app">
      <header className="app-header">
        <div className="brand">
          <img src="/media/Doubletick Logo.png" alt="logo" className="logo" />
        </div>
        <div className="sub">All Customers <span className="badge">{selectedCount}</span></div>
      </header>
      <main>
        <CustomerTable onSelectionChange={setSelectedCount} />
      </main>
    </div>
  )
}
