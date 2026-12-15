/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useMemo, useState } from 'react'

import { useQuery } from '@tanstack/react-query'

import { download, generateCsv, mkConfig } from 'export-to-csv'

import { GetTransactionHistoryResponseType } from '@/app/api/transactions-history/route'

import { Transaction } from '@prisma/client'

import DeleteTransactionDialog from './delete-transaction-dialog'

import {
  ColumnDef,
  ColumnFiltersState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  SortingState,
  useReactTable,
} from '@tanstack/react-table'

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import SkeletonWrapper from '@/components/skeleton-wrapper'
import { DataTableColumnHeader } from '@/components/datatable/column-header'
import { DataTableFacetedFilter } from '@/components/datatable/faceted-filters'
import { DataTableViewOptions } from '@/components/datatable/column-toggle'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

import ComparePrices from '../../_components/compare-prices'
import { translate } from '../../_components/create-transaction-dialog'

import { DateToUTCDate, GetFormatterForCurrency } from '@/lib/helpers'
import { cn } from '@/lib/utils'
import { TransactionType } from '@/lib/types'

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'

import {
  DownloadIcon,
  ListChecks,
  MoreHorizontal,
  TrashIcon,
} from 'lucide-react'

interface TransactionTableProps {
  from: Date
  to: Date
}

const emptyData: [] = []
type TransactionHistoryRow = GetTransactionHistoryResponseType[0]

export const columns: ColumnDef<TransactionHistoryRow>[] = [
  {
    accessorKey: 'category',
    accessorFn: (row) => row.category?.id, // 🔥 MELHOR QUE accessorKey
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Categoria" />
    ),
    filterFn: (row, id, value) => {
      return value.includes(row.original.category?.id)
    },
    cell: ({ row }) => {
      const category = row.original.category

      if (!category) return null

      return (
        <div className="flex gap-2 capitalize">
          <span>{category.icon}</span>
          <span className="capitalize">{category.name}</span>
        </div>
      )
    },
  },
  {
    accessorKey: 'description',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Descrição" />
    ),
    cell: ({ row }) => {
      const items = row.original.items || []

      return (
        <div className="flex items-center gap-2">
          <span className="capitalize">{row.original.description}</span>
          {items.length > 0 && <TransactionItemsHover row={row.original} />}
        </div>
      )
    },
  },
  {
    id: 'account',
    accessorFn: (row) => row.account?.name ?? 'Sem conta',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Conta" />
    ),
    cell: ({ row }) => {
      const account = row.original.account

      if (!account) {
        return <span className="text-xs text-muted-foreground">—</span>
      }

      return (
        <div className="flex items-center gap-2 text-sm">
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: account.color }}
          />
          {account.name}
        </div>
      )
    },
  },
  {
    accessorKey: 'date',
    header: 'Data',
    cell: ({ row }) => {
      const date = new Date(row.original.date)
      const formattedDate = date.toLocaleDateString('default', {
        timeZone: 'UTC',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      })

      return <div className="text-muted-foreground">{formattedDate}</div>
    },
  },
  {
    accessorKey: 'type',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Tipo" />
    ),
    filterFn: (row, id, value) => {
      return value.includes(row.getValue(id))
    },
    cell: ({ row }) => (
      <div
        className={cn(
          'rounded-lg p-2 text-center capitalize',
          row.original.type === 'income' &&
            'bg-emerald-400/10 text-emerald-500',
          row.original.type === 'expanse' && 'bg-rose-400/10 text-rose-500',
        )}
      >
        {translate[row.original.type as TransactionType]}
      </div>
    ),
  },
  {
    accessorKey: 'amount',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Total" />
    ),
    cell: ({ row }) => (
      <p className="text-md rounded-lg bg-gray-400/5 p-2 text-center font-medium">
        {row.original.formattedAmount}
      </p>
    ),
  },
  {
    id: 'actions',
    enableHiding: false,
    cell: ({ row }) => <RowActions transaction={row.original} />,
  },
]

type TransactionCsvRow = {
  categoryId: string
  categoryIcon: string
  description: string
  type: 'income' | 'expense'
  amount: number
  formattedAmount: string
  date: string
}
function TransactionTable({ from, to }: TransactionTableProps) {
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([])

  const [sorting, setSorting] = useState<SortingState>([])

  const history = useQuery<GetTransactionHistoryResponseType>({
    queryKey: ['transactions', 'history', from, to],
    queryFn: () =>
      fetch(
        `/api/transactions-history?from=${DateToUTCDate(from)}&to=${DateToUTCDate(to)}`,
      ).then((res) => res.json()),
  })

  const csvConfig = mkConfig({
    fieldSeparator: ';',
    decimalSeparator: ',',
    useKeysAsHeaders: true,
    useBom: true,
    filename: `transacoes-${new Date().toISOString().slice(0, 10)}`,
  })

  const handleExportCsv = (rows: any[]) => {
    if (!rows.length) return

    const csv = generateCsv(csvConfig)(rows)
    download(csvConfig)(csv)
  }

  const table = useReactTable({
    data: history.data || emptyData,
    columns,
    initialState: {
      pagination: {
        pageSize: 3,
      },
    },
    state: {
      sorting,
      columnFilters,
    },
    getCoreRowModel: getCoreRowModel(),
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  })

  const categoriesOptions = useMemo(() => {
    const categoriesMap = new Map<string, { value: string; label: string }>()

    history.data?.forEach((transaction) => {
      categoriesMap.set(transaction.categoryId, {
        value: transaction.categoryId,
        label: `${transaction.categoryIcon}`,
      })
    })

    return Array.from(categoriesMap.values())
  }, [history.data])

  return (
    <div className="w-full">
      <MerchantSummary rows={history.data || emptyData} />
      <div className="flex flex-wrap items-center justify-between gap-2 py-4">
        <div className="flex gap-2">
          {table.getColumn('category') && (
            <DataTableFacetedFilter
              title="Categoria"
              column={table.getColumn('category')}
              options={categoriesOptions}
            />
          )}
          {table.getColumn('type') && (
            <DataTableFacetedFilter
              title="Tipo"
              column={table.getColumn('type')}
              options={[
                { label: 'Depósito', value: 'income' },
                { label: 'Retirada', value: 'expanse' },
              ]}
            />
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            className="ml-auto h-8 lg:flex"
            onClick={() => {
              const data = table.getFilteredRowModel().rows.map((row) => ({
                categoryId: row.original.categoryId,
                categoryIcon: row.original.categoryIcon,
                description: row.original.description,
                type: row.original.type,
                amount: row.original.amount,
                formattedAmount: row.original.formattedAmount,
                date: row.original.date,
                account: row.original.account?.name ?? '',
                items: (row.original.items || [])
                  .map(
                    (item) =>
                      `${item.quantity}x ${item.name} (${item.totalPrice})`,
                  )
                  .join(' | '),
              }))

              handleExportCsv(data)
            }}
          >
            <DownloadIcon className="mr-2 h-2 w-2" />
            Exportar csv
          </Button>

          <DataTableViewOptions table={table} />
        </div>
      </div>
      <SkeletonWrapper isLoading={history.isFetching}>
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id}>
                  {headerGroup.headers.map((header) => {
                    return (
                      <TableHead key={header.id}>
                        {header.isPlaceholder
                          ? null
                          : flexRender(
                              header.column.columnDef.header,
                              header.getContext(),
                            )}
                      </TableHead>
                    )
                  })}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {table.getRowModel().rows?.length ? (
                table.getRowModel().rows.map((row) => (
                  <TableRow
                    key={row.id}
                    data-state={row.getIsSelected() && 'selected'}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <TableCell key={cell.id}>
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext(),
                        )}
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell
                    colSpan={columns.length}
                    className="h-24 text-center"
                  >
                    Nenhum resultado.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
        <div className="flex items-center justify-end space-x-2 py-4">
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
          >
            Anterior
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
          >
            Próximo
          </Button>
        </div>
      </SkeletonWrapper>
    </div>
  )
}

export default TransactionTable

function RowActions({ transaction }: { transaction: Transaction }) {
  const [showDeleteDialog, setShowDeleteDialog] = useState<boolean>(false)

  return (
    <>
      <DeleteTransactionDialog
        open={showDeleteDialog}
        setOpen={setShowDeleteDialog}
        transactionId={transaction.id}
      />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant={'ghost'} className="h-8 w-8 p-0">
            <span className="sr-only">Abrir menu</span>
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuLabel>Ações</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onSelect={() => {
              setShowDeleteDialog((prev) => !prev)
            }}
            className="flex items-center gap-2"
          >
            <TrashIcon className="h-4 w-4 text-muted-foreground" />
            Deletar
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  )
}

function TransactionItemsHover({ row }: { row: TransactionHistoryRow }) {
  const items = row.items
  // mesma moeda usada no total da linha
  const settingsQuery = useQuery<{ currency?: string }>({
    queryKey: ['userSettings'],
    queryFn: () => fetch('/api/user-settings').then((res) => res.json()),
  })
  const formatter = GetFormatterForCurrency(
    settingsQuery.data?.currency || 'BRL',
  )
  const total = items.reduce((acc, item) => acc + item.totalPrice, 0)

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-xs text-muted-foreground hover:text-foreground"
        >
          <ListChecks className="h-3 w-3" />
          {items.length} itens
        </button>
      </PopoverTrigger>
      <PopoverContent className="max-h-[75vh] w-80 space-y-2 overflow-y-auto">
        <p className="mb-2 text-sm font-semibold">Itens da nota</p>
        {row.sourceApp === 'receipt' && (
          <>
            <p className="text-xs">
              {row.sourceRefLabel}{' '}
              {row.sourceRefId && '· CNPJ ' + row.sourceRefId}
            </p>
            {row.type === 'expanse' && row.sourceRefId && (
              <ComparePrices
                cnpj={row.sourceRefId}
                items={items}
                date={row.date}
                transactionId={row.id}
              />
            )}
          </>
        )}
        <div className="max-h-64 space-y-1 overflow-y-auto text-xs">
          {items.map((item) => (
            <div key={item.id} className="flex justify-between gap-2">
              <span className="break-words">
                {item.name}
                <span className="block text-muted-foreground">
                  {item.quantity} × {formatter.format(item.unitPrice)}
                </span>
              </span>
              <span className="shrink-0">
                {formatter.format(item.totalPrice)}
              </span>
            </div>
          ))}
        </div>
        <div className="mt-2 flex justify-between border-t pt-2 text-xs font-semibold">
          <span>Soma</span>
          <span>{formatter.format(total)}</span>
        </div>
      </PopoverContent>
    </Popover>
  )
}

function MerchantSummary({ rows }: { rows: TransactionHistoryRow[] }) {
  const { data } = useQuery<{ currency?: string }>({
    queryKey: ['userSettings'],
    queryFn: () => fetch('/api/user-settings').then((res) => res.json()),
  })
  const money = GetFormatterForCurrency(data?.currency || 'BRL')
  const frequent = useMemo(() => {
    const stores = new Map<
      string,
      { name: string; count: number; amount: number }
    >()
    for (const row of rows) {
      if (row.type !== 'expanse') continue
      const receipt = row.sourceApp === 'receipt'
      if (!receipt && !row.invoiceImportId) continue
      const name = ((receipt && row.sourceRefLabel) || row.description)
        .replace(/\s*\(\d+\/\d+\)$/, '')
        .trim()
      if (!name) continue
      const key =
        receipt && row.sourceRefId
          ? 'cnpj:' + row.sourceRefId
          : name
              .normalize('NFD')
              .replace(/[\u0300-\u036f]/g, '')
              .toLowerCase()
              .replace(/\s+/g, ' ')
      const store = stores.get(key) || { name, count: 0, amount: 0 }
      store.count++
      store.amount += row.amount
      stores.set(key, store)
    }
    return Array.from(stores.values())
      .filter((s) => s.count > 1)
      .sort((a, b) => b.count - a.count || b.amount - a.amount)
      .slice(0, 5)
  }, [rows])
  if (!frequent.length) return null
  return (
    <section className="my-4 rounded-lg border p-4">
      <h2 className="font-semibold">
        Estabelecimentos mais frequentes no período
      </h2>
      <p className="mb-3 text-xs text-muted-foreground">
        Cupons por CNPJ e faturas por descrição. Parcelas e assinaturas contam
        como lançamentos, não necessariamente visitas.
      </p>
      {frequent.map((store, i) => (
        <div
          key={i}
          className="flex flex-wrap justify-between gap-2 border-t py-2 text-sm"
        >
          <span>
            {store.name} · {store.count} lançamentos
          </span>
          <span>
            {money.format(store.amount)} · média de{' '}
            {money.format(store.amount / store.count)}
          </span>
        </div>
      ))}
    </section>
  )
}
