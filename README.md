# Customers List UI

A high-performance React + TypeScript application that efficiently handles and displays 1,000,000 customer records with features like infinite scrolling, real-time search, and sorting.

## Developer
- **Name:** Mansi Choudhary
- **Email:** mansianwla@gmail.com

## Features

### Data Handling
- Handles 1,000,000 customer records using a deterministic generator
- Each customer has unique:
  - ID, name, phone, email
  - Score (0-100)
  - Last message timestamp
  - Added by (with avatar)
  - Unique avatar (generated SVG based on name)

### UI Components
- Infinite scroll table with 30 rows per page
- Fixed height container (640px) with sticky header
- Column sorting (click headers to toggle asc/desc)
- Checkbox selection with count badge in header
- Responsive layout (max-width 1200px, centered)

### Search & Filter
- Real-time search across name/email/phone
- 250ms debounced input
- Background Web Worker search for non-blocking performance
- Progress indicator during search
- Results count display

### Performance Features
- Worker-based global search and sort
- Chunked scanning with progress updates
- Cancellable operations
- Efficient page-based loading (30 rows/page)
- Deterministic data generation (no backend needed)

### Visual Design
- Clean, modern interface
- Inline SVG avatars with consistent colors
- Smooth hover effects
- Custom dropdown styling
- Loading indicators and progress bars

## Quick Start

1. Install dependencies:
   ```bash
   npm install
   ```

2. Start the development server:
   ```bash
   npm run dev
   ```

3. Open http://localhost:5173 in your browser

## Technical Details

### Implementation Highlights
- Uses React 18 with TypeScript and Vite 4.x
- Web Workers for heavy operations (search/sort)
- Pure CSS styling (no external UI libraries)
- Deterministic data generation
- Efficient DOM updates via React memo

### Core Features
- Search:
  - Debounced by 250ms
  - Worker-based for non-blocking performance
  - Real-time progress updates
  - Supports partial matches on name/email/phone
  
- Sorting:
  - Global worker-based sorting across all 1M records
  - Toggle asc/desc on any column
  - Progress indicator during sort
  - Maintains page size of 30 rows
  
- Infinite Scroll:
  - Loads 30 rows per page
  - Smooth scrolling in fixed container
  - Lazy row generation
  - Memory efficient
  
- Selection:
  - Individual row checkboxes
  - "Select all" for visible rows
  - Real-time selection count in header
  
- Visual Features:
  - Sticky header while scrolling
  - Custom SVG avatars generated from names
  - Smooth hover states
  - Loading indicators
  - Progress bars for long operations

### Architecture Notes
- Table virtualization: Uses 30-row pages with infinite scroll
- Search implementation: Web Worker chunks through data, reports progress
- Sort behavior: Worker sorts matches globally, returns pages
- UI updates: React handles efficient re-renders
- Styling: Pure CSS with modern features (sticky, flex, grid)
