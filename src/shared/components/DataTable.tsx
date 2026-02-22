import type { ReactNode } from 'react'
import { useEffect, useMemo, useState } from 'react'

interface Column<T> {
  key: string
  header: string
  cell: (item: T) => ReactNode
  exportValue?: (item: T) => string | number | boolean | null
  hideable?: boolean
  exportable?: boolean
}

interface DataTableProps<T> {
  columns: Column<T>[]
  data: T[]
  emptyText: string
  tableId?: string
  isLoading?: boolean
  loadingRows?: number
}

export function DataTable<T>({ columns, data, emptyText, tableId, isLoading = false, loadingRows = 5 }: DataTableProps<T>) {
  const storageKey = tableId ? `nelbac_table_columns_${tableId}` : null
  const [showColumnMenu, setShowColumnMenu] = useState(false)
  const [visibleColumnKeys, setVisibleColumnKeys] = useState<string[]>(() => columns.map((column) => column.key))

  useEffect(() => {
    if (!storageKey) {
      setVisibleColumnKeys(columns.map((column) => column.key))
      return
    }

    const persistedColumns = localStorage.getItem(storageKey)

    if (persistedColumns) {
      try {
        const parsed = JSON.parse(persistedColumns) as string[]
        setVisibleColumnKeys(parsed)
        return
      } catch {
        localStorage.removeItem(storageKey)
      }
    }

    setVisibleColumnKeys(columns.map((column) => column.key))
  }, [columns, storageKey])

  const visibleColumns = useMemo(() => {
    return columns.filter((column) => visibleColumnKeys.includes(column.key))
  }, [columns, visibleColumnKeys])

  const toggleColumn = (columnKey: string) => {
    setVisibleColumnKeys((previous) => {
      const exists = previous.includes(columnKey)
      const next = exists ? previous.filter((key) => key !== columnKey) : [...previous, columnKey]

      if (storageKey) {
        localStorage.setItem(storageKey, JSON.stringify(next))
      }

      return next
    })
  }

  const exportCsv = () => {
    const exportableColumns = visibleColumns.filter((column) => column.exportable !== false)
    const header = exportableColumns.map((column) => `"${column.header}"`).join(',')

    const rows = data.map((item) => {
      return exportableColumns
        .map((column) => {
          const value = column.exportValue?.(item)
          const fallback = (item as Record<string, unknown>)[column.key]
          const normalizedValue = value ?? fallback ?? ''
          return `"${String(normalizedValue).replaceAll('"', '""')}"`
        })
        .join(',')
    })

    const csv = [header, ...rows].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${tableId ?? 'table-export'}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  if (isLoading) {
    return (
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column.key}>{column.header}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: loadingRows }).map((_, index) => (
              <tr key={index}>
                {columns.map((column) => (
                  <td key={column.key}>
                    <span className="skeleton-line" />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }

  if (!data.length) {
    return <div className="table-empty">{emptyText}</div>
  }

  return (
    <div>
      <div className="table-toolbar">
        <button type="button" className="ghost-btn" onClick={() => setShowColumnMenu((previous) => !previous)}>
          Columns
        </button>
        <button type="button" className="ghost-btn" onClick={exportCsv}>
          Export CSV
        </button>
      </div>

      {showColumnMenu ? (
        <div className="column-menu">
          {columns.map((column) => (
            <label key={column.key} className="inline-check">
              <input
                type="checkbox"
                checked={visibleColumnKeys.includes(column.key)}
                onChange={() => toggleColumn(column.key)}
                disabled={column.hideable === false}
              />
              {column.header}
            </label>
          ))}
        </div>
      ) : null}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              {visibleColumns.map((column) => (
                <th key={column.key}>{column.header}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((item, rowIndex) => (
              <tr key={rowIndex}>
                {visibleColumns.map((column) => (
                  <td key={column.key}>{column.cell(item)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
