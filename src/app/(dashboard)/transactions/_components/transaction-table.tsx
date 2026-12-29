/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import React, { useEffect, useMemo, useRef, useState } from 'react'

import {
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'

import ExportShareMenu from '@/components/export/export-share-menu'
import { ExportRow } from '@/lib/export/share-export'

import { GetTransactionHistoryResponseType } from '@/app/api/transactions-history/route'

import { Transaction } from '@prisma/client'

import { toast } from 'sonner'
import { Switch } from '@/components/ui/switch'
import { SetItemKind, SetItemMeasure } from '../../_actions/shared-prices'
import { SetTransactionStatus } from '../_actions/delete-transaction'
import DeleteTransactionDialog from './delete-transaction-dialog'
import { TransactionCharts } from './transaction-charts'

import {
  ColumnDef,
  ColumnFiltersState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  SortingState,
  PaginationState,
  RowSelectionState,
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
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

import ComparePrices from '../../_components/compare-prices'
import ItemKindSelect from '../../_components/item-kind-select'
import ItemMeasureField from '../../_components/item-measure-field'

import { DateToUTCDate, GetFormatterForCurrency } from '@/lib/helpers'
import { itemKindSchema, type ItemKind } from '@/lib/item-kinds'
import {
  itemSize,
  itemSizeSchema,
  itemUnit,
  measuredName,
  pricePerMeasure,
} from '@/lib/item-measures'
import type { Translate } from '@/i18n/types'
import { useCategoryName } from '@/hooks/use-category-name'
import { keepOrder } from '@/lib/transaction-view'
import { cn } from '@/lib/utils'
import { TransactionType } from '@/lib/types'

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'

import {
  ListChecks,
  MoreHorizontal,
  Search,
  TrashIcon,
  UsersRound,
} from 'lucide-react'

interface TransactionTableProps {
  from: Date
  to: Date
  /** Null: todas as contas. */
  accountId: string | null
}

const emptyData: [] = []
type TransactionHistoryRow = GetTransactionHistoryResponseType[0]

const historyKey = ['transactions', 'history'] as const
const statusKey = ['transaction-status'] as const

/** Ordens da lista. "recent" é a do servidor: a última edição primeiro. */
const ORDERS = {
  recent: [],
  newest: [{ id: 'date', desc: true }],
  oldest: [{ id: 'date', desc: false }],
  largest: [{ id: 'amount', desc: true }],
} satisfies Record<string, SortingState>
type Order = keyof typeof ORDERS
const orderNames = Object.keys(ORDERS) as Order[]

const localDay = (date: Date) =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')

const buildColumns = (
  t: Translate<'TransactionTable'>,
  tType: Translate<'TransactionType'>,
  locale: string,
  categoryName: (name: string) => string,
): ColumnDef<TransactionHistoryRow>[] => [
  {
    id: 'select',
    enableHiding: false,
    header: ({ table }) => (
      <Checkbox
        aria-label={t('selectAllTransactionsOnThisPage')}
        checked={
          table.getIsAllPageRowsSelected() ||
          (table.getIsSomePageRowsSelected() && 'indeterminate')
        }
        onCheckedChange={(value) =>
          table.toggleAllPageRowsSelected(value === true)
        }
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        aria-label={t('selectTransaction', {
          description: row.original.description || row.original.formattedAmount,
        })}
        checked={row.getIsSelected()}
        onCheckedChange={(value) => row.toggleSelected(value === true)}
      />
    ),
  },
  {
    accessorKey: 'category',
    accessorFn: (row) => row.category?.id, // 🔥 MELHOR QUE accessorKey
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title={t('category')} />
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
          <span className="capitalize">{categoryName(category.name)}</span>
        </div>
      )
    },
  },
  {
    accessorKey: 'description',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title={t('description')} />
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
    accessorFn: (row) => row.account?.name ?? t('noAccount'),
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title={t('account')} />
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
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title={t('date')} />
    ),
    cell: ({ row }) => {
      const date = new Date(row.original.date)
      const formattedDate = date.toLocaleDateString(locale, {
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
      <DataTableColumnHeader column={column} title={t('type')} />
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
        {tType(row.original.type as TransactionType)}
      </div>
    ),
  },
  {
    accessorKey: 'amount',
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title={t('total')} />
    ),
    cell: ({ row }) => (
      <p className="text-md rounded-lg bg-gray-400/5 p-2 text-center font-medium">
        {row.original.formattedAmount}
      </p>
    ),
  },
  {
    id: 'status',
    accessorFn: (row) => (row.isActive ? 'active' : 'inactive'),
    header: t('status'),
    filterFn: (row, id, values: string[]) => values.includes(row.getValue(id)),
    cell: ({ row }) => <TransactionStatus transaction={row.original} />,
  },
  {
    id: 'actions',
    enableHiding: false,
    cell: ({ row }) => <RowActions transaction={row.original} />,
  },
]

function TransactionTable({ from, to, accountId }: TransactionTableProps) {
  const t = useTranslations('TransactionTable')
  const tType = useTranslations('TransactionType')
  const tColumns = useTranslations('ExportColumns')
  const locale = useLocale()
  const categoryName = useCategoryName()
  const columns = useMemo(
    () => buildColumns(t, tType, locale, categoryName),
    [t, tType, locale, categoryName],
  )
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([])
  const [search, setSearch] = useState('')

  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})
  const [pendingDeletion, setPendingDeletion] = useState<string[]>([])
  useEffect(() => {
    setRowSelection({})
    setPendingDeletion([])
  }, [from, to, accountId])

  const [sorting, setSorting] = useState<SortingState>([])
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: 10,
  })
  // só o que muda a lista de verdade volta ao começo, e não cada atualização
  useEffect(() => {
    setPagination((current) => ({ ...current, pageIndex: 0 }))
  }, [from, to, accountId, search, columnFilters, sorting])

  const history = useQuery<GetTransactionHistoryResponseType>({
    queryKey: [...historyKey, from, to, accountId],
    queryFn: () =>
      fetch(
        `/api/transactions-history?from=${DateToUTCDate(from)}&to=${DateToUTCDate(to)}${accountId ? `&accountId=${accountId}` : ''}`,
      ).then((res) => res.json()),
  })

  const settingsQuery = useQuery<{ currency?: string }>({
    queryKey: ['userSettings'],
    queryFn: () => fetch('/api/user-settings').then((res) => res.json()),
  })

  // fora da primeira página, a transação editada fica onde está: se fosse para
  // o começo na hora, sumiria da frente de quem está mexendo nela
  const holding = pagination.pageIndex > 0
  const shown = useRef<string[]>([])
  const rows = useMemo(() => {
    const data: GetTransactionHistoryResponseType = history.data ?? emptyData
    return holding ? keepOrder(data, shown.current) : data
  }, [history.data, holding])
  useEffect(() => {
    shown.current = rows.map(({ id }) => id)
  }, [rows])

  const table = useReactTable({
    data: rows,
    columns,
    autoResetPageIndex: false,
    onPaginationChange: setPagination,
    state: {
      pagination,
      sorting,
      columnFilters,
      globalFilter: search,
      rowSelection,
    },
    getCoreRowModel: getCoreRowModel(),
    onSortingChange: setSorting,
    getRowId: (row) => row.id,
    onRowSelectionChange: setRowSelection,
    onColumnFiltersChange: (update) => {
      setColumnFilters(update)
      setRowSelection({})
    },
    onGlobalFilterChange: setSearch,
    globalFilterFn: (row, _columnId, filterValue: string) => {
      const term = filterValue.trim().toLocaleLowerCase(locale)
      return [
        row.original.description,
        row.original.sourceRefLabel,
        row.original.account?.name,
      ].some((value) => value?.toLocaleLowerCase(locale).includes(term))
    },
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  })

  const selectedIds = table
    .getFilteredSelectedRowModel()
    .rows.map((row) => row.id)
  const { pageIndex, pageSize } = pagination
  const pageCount = table.getPageCount()
  // excluir o que havia na última página leva para a anterior
  useEffect(() => {
    if (pageIndex > 0 && pageIndex >= pageCount && history.data)
      setPagination((current) => ({
        ...current,
        pageIndex: Math.max(0, pageCount - 1),
      }))
  }, [pageIndex, pageCount, history.data])

  const filteredRows = table.getFilteredRowModel().rows
  const chartRows = useMemo(
    () => filteredRows.map(({ original }) => original),
    [filteredRows],
  )
  const money = GetFormatterForCurrency(settingsQuery.data?.currency || 'BRL')
  const order = orderNames.find(
    (name) => JSON.stringify(ORDERS[name]) === JSON.stringify(sorting),
  )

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
    <div className="w-full min-w-0">
      <DeleteTransactionDialog
        open={pendingDeletion.length > 0}
        setOpen={(open) => {
          if (!open) setPendingDeletion([])
        }}
        transactionIds={pendingDeletion}
        onDeleted={() => table.resetRowSelection()}
      />
      <SkeletonWrapper isLoading={history.isLoading}>
        <TransactionCharts
          rows={chartRows}
          from={localDay(from)}
          to={localDay(to)}
          money={(value) => money.format(value)}
        />
      </SkeletonWrapper>
      <MerchantSummary rows={history.data || emptyData} />
      <div className="flex flex-wrap items-center justify-between gap-3 py-5">
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative min-w-[220px] flex-1 sm:flex-none">
            <Search
              aria-hidden="true"
              className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t('searchDescriptionOrStore')}
              aria-label={t('searchDescriptionOrStore')}
              className="pl-9"
            />
          </label>
          {table.getColumn('category') && (
            <DataTableFacetedFilter
              title={t('category')}
              column={table.getColumn('category')}
              options={categoriesOptions}
            />
          )}
          {table.getColumn('type') && (
            <DataTableFacetedFilter
              title={t('type')}
              column={table.getColumn('type')}
              options={[
                { label: t('deposit'), value: 'income' },
                { label: t('withdrawal'), value: 'expanse' },
              ]}
            />
          )}
          {table.getColumn('status') && (
            <DataTableFacetedFilter
              title={t('status')}
              column={table.getColumn('status')}
              options={[
                { label: t('active'), value: 'active' },
                { label: t('inactive'), value: 'inactive' },
              ]}
            />
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            // vazio quando a ordem veio do cabeçalho de outra coluna
            value={order ?? ''}
            onValueChange={(value) => setSorting(ORDERS[value as Order])}
          >
            <SelectTrigger
              className="h-11 w-auto min-w-52 gap-2 md:h-9"
              aria-label={t('order')}
            >
              <SelectValue placeholder={t('order')} />
            </SelectTrigger>
            <SelectContent>
              {orderNames.map((name) => (
                <SelectItem key={name} value={name}>
                  {t(`order_${name}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <ExportShareMenu
            className="ml-auto lg:flex"
            disabled={!history.data?.length}
            title={t('transactions')}
            subtitle={`${from.toLocaleDateString(locale)} – ${to.toLocaleDateString(locale)}`}
            filename={`transacoes-${new Date().toISOString().slice(0, 10)}`}
            currency={settingsQuery.data?.currency || 'BRL'}
            locale={locale}
            currencyColumns={[tColumns('amount')]}
            rows={(): ExportRow[] =>
              table.getFilteredRowModel().rows.map(({ original }) => ({
                [tColumns('date')]: new Date(original.date).toLocaleDateString(
                  locale,
                  {
                    timeZone: 'UTC',
                  },
                ),
                [tColumns('description')]: original.description,
                [tColumns('category')]: original.category
                  ? categoryName(original.category.name)
                  : '',
                [tColumns('status')]: original.isActive
                  ? t('active')
                  : t('inactive'),
                [tColumns('type')]: tType(original.type as TransactionType),
                [tColumns('account')]: original.account?.name ?? '',
                [tColumns('amount')]:
                  original.type === 'expanse'
                    ? -original.amount
                    : original.amount,
                [tColumns('items')]: (original.items || [])
                  .map(
                    (item) =>
                      `${item.quantity}${itemUnit(item) === 'un' ? 'x' : ` ${itemUnit(item)}`} ${measuredName(item)} (${item.totalPrice})`,
                  )
                  .join(' | '),
              }))
            }
          />

          <DataTableViewOptions
            table={table}
            columnLabels={{
              category: t('category'),
              description: t('description'),
              account: t('account'),
              date: t('date'),
              type: t('type'),
              amount: t('total'),
              status: t('status'),
            }}
          />
        </div>
      </div>
      {selectedIds.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span role="status" className="text-sm">
            {selectedIds.length}{' '}
            {selectedIds.length === 1
              ? t('transactionSelected')
              : t('transactionsSelected')}
          </span>
          <Button
            variant="destructive"
            size="sm"
            onClick={() => setPendingDeletion(selectedIds)}
          >
            {t('deleteSelected')}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => table.resetRowSelection()}
          >
            {t('clearSelection')}
          </Button>
        </div>
      )}
      <SkeletonWrapper isLoading={history.isLoading}>
        <div className="space-y-2 md:hidden">
          {table.getRowModel().rows.length ? (
            table.getRowModel().rows.map((row) => (
              <article
                key={row.id}
                className="rounded-2xl border bg-card p-4"
                data-state={row.getIsSelected() && 'selected'}
              >
                <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-2">
                  {row.getVisibleCells().map((cell) => (
                    <div
                      key={cell.id}
                      className={cn(
                        'min-w-0 text-sm',
                        cell.column.id === 'description' &&
                          'col-span-2 font-semibold',
                        cell.column.id === 'amount' &&
                          'text-right font-semibold tabular-nums',
                      )}
                    >
                      <span className="sr-only">
                        {(
                          {
                            select: 'Selecionar',
                            category: 'Categoria',
                            description: 'Descrição',
                            account: 'Conta',
                            date: 'Data',
                            type: 'Tipo',
                            amount: 'Total',
                            status: 'Status',
                          } as Record<string, string>
                        )[cell.column.id] ?? cell.column.id}
                        :{' '}
                      </span>
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      )}
                    </div>
                  ))}
                </div>
              </article>
            ))
          ) : (
            <p className="rounded-2xl border bg-card p-6 text-center text-muted-foreground">
              {t('noResults')}
            </p>
          )}
        </div>
        <div className="hidden overflow-x-auto rounded-xl border border-border/80 bg-card shadow-sm md:block">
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
                    className={cn(
                      !row.original.isActive && 'text-muted-foreground',
                    )}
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
                    colSpan={table.getVisibleLeafColumns().length}
                    className="h-24 text-center"
                  >
                    {t('noResults')}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2 py-4">
          <span className="text-sm">{t('transactionsPerPage')}</span>
          <Select
            value={String(pageSize)}
            onValueChange={(value) =>
              setPagination({ pageIndex: 0, pageSize: Number(value) })
            }
          >
            <SelectTrigger
              className="h-8 w-20"
              aria-label={t('transactionsPerPage')}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[10, 25, 50, 100].map((size) => (
                <SelectItem key={size} value={String(size)}>
                  {size}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <span className="text-sm">
            {t('page')} {pageCount ? pageIndex + 1 : 0}{' '}
            {t('ofPages', { pageCount })}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
          >
            {t('previous')}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
          >
            {t('next')}
          </Button>
        </div>
      </SkeletonWrapper>
    </div>
  )
}

export default TransactionTable

function TransactionStatus({ transaction }: { transaction: Transaction }) {
  const t = useTranslations('TransactionTable')
  const queryClient = useQueryClient()
  const mutationKey = [...statusKey, transaction.id]
  const show = (isActive: boolean) =>
    queryClient.setQueriesData<GetTransactionHistoryResponseType>(
      { queryKey: historyKey },
      (rows) =>
        rows?.map((row) =>
          row.id === transaction.id ? { ...row, isActive } : row,
        ),
    )
  const mutation = useMutation({
    mutationKey,
    mutationFn: (active: boolean) =>
      SetTransactionStatus(transaction.id, active),
    onMutate: async (active) => {
      // uma busca que já estava em andamento traria o status antigo
      await queryClient.cancelQueries({ queryKey: historyKey })
      show(active)
    },
    onSuccess: (_, active) => {
      toast.success(
        active ? t('transactionActivated') : t('transactionDeactivated'),
      )
    },
    onError: (_, active) => {
      show(!active)
      toast.error(t('couldntChangeTheStatusTryAgain'))
    },
    onSettled: () => {
      // com outra mudança a caminho, quem busca de novo é a última
      if (queryClient.isMutating({ mutationKey: statusKey }) > 1) return
      for (const key of ['transactions', 'accounts', 'overview'])
        void queryClient.invalidateQueries({ queryKey: [key] })
    },
  })
  // a linha pode mudar de lugar enquanto salva
  const saving = useIsMutating({ mutationKey }) > 0

  return (
    <label className="flex items-center gap-2 text-sm">
      <Switch
        aria-label={t('transactionActive', {
          description: transaction.description || transaction.id,
        })}
        checked={transaction.isActive}
        disabled={saving}
        onCheckedChange={(active) => mutation.mutate(active)}
      />
      {transaction.isActive ? t('active') : t('inactive')}
    </label>
  )
}

function RowActions({ transaction }: { transaction: Transaction }) {
  const t = useTranslations('TransactionTable')
  const [showDeleteDialog, setShowDeleteDialog] = useState<boolean>(false)

  return (
    <>
      <DeleteTransactionDialog
        open={showDeleteDialog}
        setOpen={setShowDeleteDialog}
        transactionIds={[transaction.id]}
      />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant={'ghost'} className="h-8 w-8 p-0">
            <span className="sr-only">{t('openMenu')}</span>
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuLabel>{t('actions')}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {transaction.type === 'expanse' && (
            <DropdownMenuItem asChild className="flex items-center gap-2">
              <Link href={`/amigos?dividir=${transaction.id}`}>
                <UsersRound className="h-4 w-4 text-muted-foreground" />
                {t('split')}
              </Link>
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            onSelect={() => {
              setShowDeleteDialog((prev) => !prev)
            }}
            className="flex items-center gap-2"
          >
            <TrashIcon className="h-4 w-4 text-muted-foreground" />
            {t('delete')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  )
}

/** "0,174 kg × R$ 26,90/kg" ou "1 × R$ 7,95 · 1 L · R$ 7,95/L". */
function ItemPrice({
  item,
  format,
}: {
  item: TransactionHistoryRow['items'][number]
  format: (value: number) => string
}) {
  const locale = useLocale()
  const quantity = item.quantity.toLocaleString(locale, {
    maximumFractionDigits: 3,
  })
  const price = format(item.unitPrice)
  const perMeasure = pricePerMeasure(item)
  if (itemUnit(item) !== 'un' && perMeasure) {
    const { measure } = perMeasure
    return `${quantity} ${measure} × ${price}/${measure}`
  }
  return [
    `${quantity} × ${price}`,
    itemSize(item)?.text,
    perMeasure && `${format(perMeasure.price)}/${perMeasure.measure}`,
  ]
    .filter(Boolean)
    .join(' · ')
}

function TransactionItemsHover({ row }: { row: TransactionHistoryRow }) {
  const t = useTranslations('TransactionTable')
  const items = row.items
  const queryClient = useQueryClient()
  const setKind = useMutation({
    mutationFn: (input: { itemId: string; kind: ItemKind }) =>
      SetItemKind(input),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['transactions'] }),
        // as buscas de preço separam os itens por tipo
        queryClient.invalidateQueries({ queryKey: ['shared-prices'] }),
      ]),
    onError: () => toast.error(t('couldntChangeTheType')),
  })
  const setMeasure = useMutation({
    mutationFn: (input: Parameters<typeof SetItemMeasure>[0]) =>
      SetItemMeasure(input),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['transactions'] }),
        queryClient.invalidateQueries({ queryKey: ['shared-prices'] }),
      ]),
    onError: () => toast.error(t('couldntChangeTheMeasure')),
  })
  // o tipo só é usado para comparar gastos com CNPJ
  const canSetKind = row.type === 'expanse' && Boolean(row.sourceRefId)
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
          {t('itemCount', { count: items.length })}
        </button>
      </PopoverTrigger>
      <PopoverContent className="max-h-[75vh] w-80 space-y-2 overflow-y-auto">
        <p className="mb-2 text-sm font-semibold">{t('receiptItems')}</p>
        {(row.sourceApp === 'receipt' || row.sourceApp === 'whatsapp') && (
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
            <div key={item.id} className="space-y-1">
              <div className="flex justify-between gap-2">
                <span className="break-words">
                  {item.name}
                  {item.detail && ` (${item.detail})`}
                  <span className="block text-muted-foreground">
                    <ItemPrice item={item} format={formatter.format} />
                  </span>
                </span>
                <span className="shrink-0">
                  {formatter.format(item.totalPrice)}
                </span>
              </div>
              {canSetKind && (
                <ItemKindSelect
                  value={itemKindSchema.parse(item.kind)}
                  itemName={item.name}
                  disabled={setKind.isPending}
                  onChange={(kind) => setKind.mutate({ itemId: item.id, kind })}
                />
              )}
              {canSetKind && item.kind !== 'service' && (
                <ItemMeasureField
                  unit={itemUnit(item)}
                  size={itemSizeSchema.parse(item.size)}
                  itemName={item.name}
                  disabled={setMeasure.isPending}
                  onChange={(measure) =>
                    setMeasure.mutate({ itemId: item.id, ...measure })
                  }
                />
              )}
            </div>
          ))}
        </div>
        <div className="mt-2 flex justify-between border-t pt-2 text-xs font-semibold">
          <span>{t('sum')}</span>
          <span>{formatter.format(total)}</span>
        </div>
      </PopoverContent>
    </Popover>
  )
}

function MerchantSummary({ rows }: { rows: TransactionHistoryRow[] }) {
  const t = useTranslations('TransactionTable')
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
      if (!row.isActive || row.type !== 'expanse') continue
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
  const maxAmount = Math.max(...frequent.map((store) => store.amount))
  return (
    <section className="my-4 overflow-hidden rounded-xl border border-border/80 bg-card shadow-sm">
      <div className="border-b px-5 py-4">
        <h2 className="font-semibold">{t('mostFrequentStoresInThisPeriod')}</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          {t('receiptsByCnpjAndStatementsBy')}
        </p>
      </div>
      <div className="space-y-3 px-5 py-4">
        {frequent.map((store, i) => (
          <div key={i} className="space-y-1.5 text-sm">
            <div className="flex flex-wrap justify-between gap-x-3 gap-y-1">
              <span className="min-w-0 truncate">
                {t('storeEntries', { name: store.name, count: store.count })}
              </span>
              <span className="shrink-0 tabular-nums">
                {t('amountAverage', { amount: money.format(store.amount) })}{' '}
                {money.format(store.amount / store.count)}
              </span>
            </div>
            <div
              className="h-1.5 overflow-hidden rounded-full bg-muted"
              aria-hidden="true"
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-orange-500 via-rose-500 to-violet-500"
                style={{
                  width: `${Math.max(4, (store.amount / maxAmount) * 100)}%`,
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
