'use client'

import React, { useEffect, useState } from 'react'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { Separator } from './ui/separator'
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog'
import { deleteTask, getAllTasks, getTaskById, updatePositionTask, updateTask } from '@/services/api'
import { ColumnId, Order, TaskAll, TaskBasic } from '@/models/ticket'
import { courseBundles } from '@/lib/course-bundle'
import { Field } from './ui/field'
import { Label } from './ui/label'
import { Input } from './ui/input'
import { Button } from './ui/button'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from './ui/select'

const COLUMNS: { id: ColumnId; title: string }[] = [
  { id: 'TO_DO', title: 'A Fazer' },
  { id: 'IN_PROGRESS', title: 'Em Progresso' },
  { id: 'DONE', title: 'Concluído' },
]

const currency = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

function formatAmount(amount: number) {
  return currency.format(amount / 100)
}

function formatDate(value: string | null) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('pt-BR')
}

function paymentLabel(order?: Order | null) {
  if (order === undefined) return 'Pedido não informado'
  if (order === null) return 'Sem pedido associado'
  switch (order.status) {
    case 'PAID': return 'Pago'
    case 'PENDING': return 'Pendente'
    case 'CANCELLED': return 'Cancelado'
    default: return 'Situação desconhecida'
  }
}

function paymentStyle(order?: Order | null) {
  switch (order?.status) {
    case 'PAID': return 'bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-200'
    case 'PENDING': return 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200'
    case 'CANCELLED': return 'bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-200'
    default: return 'bg-muted text-muted-foreground'
  }
}

function verificationLabel(verified?: boolean) {
  return verified === true ? 'Verificado' : verified === false ? 'Não verificado' : 'Não informado'
}

export function KanbanBoard() {
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null)
  const [dragOverTaskId, setDragOverTaskId] = useState<string | null>(null)
  const [dragOverColumn, setDragOverColumn] = useState<ColumnId | null>(null)
  const [openModal, setOpenModal] = useState(false)
  const [tasks, setTasks] = useState<TaskBasic[]>()
  const [task, setTask] = useState<TaskAll | null>(null)

  const items = Object.entries(courseBundles).map(([value, bundle]) => ({
    label: bundle.name,
    value,
    amount: bundle.price,
  }))

  const [expandedColumns, setExpandedColumns] = useState<Record<ColumnId, boolean>>({
    TO_DO: true,
    IN_PROGRESS: true,
    DONE: true,
  })

  const handleBundleChange = (bundleValue: string) => {
    const selectedItem = items.find((item) => item.value === bundleValue)
    if (!selectedItem) return

    setTask((prev) => prev && prev.bundle !== bundleValue ? {
      ...prev,
      bundle: bundleValue,
      amount: selectedItem.amount,
    } : prev)
  }

  async function deleteTaskById(taskId: string | undefined) {
    if (!taskId) return;
    try {
      await deleteTask(taskId);
      window.location.reload();
    }catch (error) {
      console.error('Erro ao deletar tarefa:', error);
    }
  }

  useEffect(() => {
    async function loadTasks() {
      try {
        const response = await getAllTasks()
        setTasks(response)
      } catch (error) {
        console.error('Erro ao buscar dados:', error)
      }
    }
    loadTasks()
  }, [])

  const toggleColumn = (columnId: ColumnId) => {
    setExpandedColumns((prev) => ({
      ...prev,
      [columnId]: !prev[columnId],
    }))
  }

  const clearDragState = () => {
    setDraggedTaskId(null)
    setDragOverTaskId(null)
    setDragOverColumn(null)
  }

  const handleDrop = async (
    e: React.DragEvent<HTMLElement>,
    targetStatus: ColumnId,
    targetTaskId?: string,
    cardElement?: HTMLElement | null,
  ) => {
    e.preventDefault()
    e.stopPropagation()

    const taskId = e.dataTransfer.getData('text/plain') || draggedTaskId
    clearDragState()

    if (!taskId || !tasks) return

    const previousTasks = tasks
    const draggedTask = tasks.find((t) => t.id === taskId)
    if (!draggedTask) return

    const targetColumnTasks = tasks.filter(
      (t) => t.status === targetStatus && t.id !== taskId,
    )

    const movedTask: TaskBasic = {
      ...draggedTask,
      status: targetStatus,
    }

    let insertIndex = targetColumnTasks.length

    if (targetTaskId && targetTaskId !== taskId) {
      const hoveredIndex = targetColumnTasks.findIndex((t) => t.id === targetTaskId)

      if (hoveredIndex !== -1) {
        const rect = cardElement?.getBoundingClientRect() ?? e.currentTarget.getBoundingClientRect()
        const droppedBelowMiddle = e.clientY > rect.top + rect.height / 2
        insertIndex = droppedBelowMiddle ? hoveredIndex + 1 : hoveredIndex
      }
    }

    targetColumnTasks.splice(insertIndex, 0, movedTask)

    const nextTasks: TaskBasic[] = []
    for (const col of COLUMNS) {
      if (col.id === targetStatus) {
        nextTasks.push(...targetColumnTasks)
      } else {
        nextTasks.push(
          ...tasks.filter((t) => t.status === col.id && t.id !== taskId),
        )
      }
    }

    setTasks(nextTasks)

    try {
      await updatePositionTask(taskId, {
        status: targetStatus,
        position: insertIndex,
      })
    } catch (error) {
      console.error('Erro ao atualizar posição:', error)
      setTasks(previousTasks)
    }
  }

  async function updateData(taskToUpdate: TaskAll) {
    try {
      await updateTask(taskToUpdate.id, {
        ...taskToUpdate,
        order: undefined,
        emailVerified: undefined,
        ticketNote: taskToUpdate.ticketNote ?? undefined,
      })
      setOpenModal(false)
    } catch (error) {
      console.error('Erro ao atualizar dados:', error)
      return
    }

    try {
      setTasks(await getAllTasks())
    } catch (error) {
      console.error('Erro ao recarregar os tickets:', error)
    }
  }

  async function loadTask(taskId: string) {
    try {
      const response = await getTaskById(taskId)
      if (!response) return
      setTask(response)
      setOpenModal(true)
    } catch (error) {
      console.error('Erro ao buscar ticket:', error)
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {tasks ? COLUMNS.map((column) => {
          const columnTasks = tasks.filter(
            (t) => t.status === column.id,
          )

          const isExpanded = expandedColumns[column.id]
          const isOverColumn = dragOverColumn === column.id

          return (
            <div
              key={column.id}
              onDragOver={(e) => {
                e.preventDefault()
                e.dataTransfer.dropEffect = 'move'
                if (dragOverColumn !== column.id) {
                  setDragOverColumn(column.id)
                }
              }}
              onDrop={(e) => handleDrop(e, column.id)}
              className={`flex flex-col gap-3 rounded-lg border bg-foreground/10 p-4 transition-colors md:min-h-125 ${
                isOverColumn
                  ? 'border-primary bg-primary/5'
                  : ''
              }`}
            >
              <button
                type="button"
                onClick={() => toggleColumn(column.id)}
                aria-expanded={isExpanded}
                className="flex w-full items-center justify-between gap-3 text-left md:cursor-default"
              >
                <span className="flex items-center gap-2 text-lg font-semibold">
                  {column.title}
                  <span className="rounded-full bg-muted px-2 py-1 text-xs text-muted-foreground">
                    {columnTasks.length}
                  </span>
                </span>

                <span className="md:hidden">
                  {isExpanded ? (
                    <ChevronUp className="h-5 w-5" />
                  ) : (
                    <ChevronDown className="h-5 w-5" />
                  )}
                </span>
              </button>

              <div
                className={`flex flex-col gap-2 ${
                  isExpanded ? 'flex' : 'hidden'
                } md:flex md:flex-1`}
              >
                {columnTasks.map((cardTask) => {
                  const isBeingDragged = cardTask.id === draggedTaskId
                  const isTarget =
                    cardTask.id === dragOverTaskId && !isBeingDragged

                  return (
                    <Card
                      key={cardTask.id}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.effectAllowed = 'move'
                        e.dataTransfer.setData('text/plain', cardTask.id)
                        setDraggedTaskId(cardTask.id)
                      }}
                      onDragOver={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                        e.dataTransfer.dropEffect = 'move'
                        if (dragOverTaskId !== cardTask.id) {
                          setDragOverTaskId(cardTask.id)
                        }
                      }}
                      onDrop={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                        handleDrop(e, column.id, cardTask.id, e.currentTarget)
                      }}
                      onDragEnd={clearDragState}
                      onClick={() => {
                        void loadTask(cardTask.id)
                      }}
                      className={`cursor-grab py-0 transition-all hover:border-primary/50 active:cursor-grabbing ${
                        isBeingDragged
                          ? 'border-dashed opacity-30'
                          : ''
                      } ${
                        isTarget
                          ? 'border-t-4 border-t-primary'
                          : ''
                      }`}
                    >
                      <CardHeader className="gap-2 p-3">
                        <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1.5">
                          <CardTitle className="min-w-0 flex-1 basis-24 break-words text-sm font-medium leading-snug">
                            {cardTask.name}
                          </CardTitle>
                          <span className={`max-w-full rounded-full px-2 py-0.5 text-xs font-medium ${paymentStyle(cardTask.order)}`}>
                            {paymentLabel(cardTask.order)}
                          </span>
                        </div>
                        {(cardTask.ticketNote?.comment || cardTask.updatedBy?.name) && (
                          <>
                            <Separator />
                            <div className="flex items-center justify-between gap-2">
                              {cardTask.ticketNote?.comment && (
                                <p className="min-w-0 flex-1 break-words text-xs text-muted-foreground line-clamp-2">
                                  {cardTask.ticketNote.comment}
                                </p>
                              )}
                              {cardTask.updatedBy?.name && (
                                <Avatar className="ml-auto h-7 w-7 shrink-0 bg-none">
                                  <AvatarImage src={cardTask.updatedBy.name} alt={cardTask.updatedBy.name} />
                                  <AvatarFallback className="rounded-full bg-primary text-xs text-primary-foreground">
                                    {cardTask.updatedBy.name.slice(0, 2).toUpperCase()}
                                  </AvatarFallback>
                                </Avatar>
                              )}
                            </div>
                          </>
                        )}
                      </CardHeader>
                    </Card>
                  )
                })}

                {columnTasks.length === 0 && isOverColumn && (
                  <div className="flex min-h-16 items-center justify-center rounded-lg border-2 border-dashed border-primary/40 bg-primary/5 text-sm text-muted-foreground">
                    Solte a tarefa aqui
                  </div>
                )}
              </div>
            </div>
          )
        }) : (
          <p>Não há nada</p>
        )}
      </div>

      <Dialog open={openModal} onOpenChange={setOpenModal}>
        <DialogContent className="flex max-h-[90svh] w-[calc(100%-2rem)] min-w-0 flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl md:max-w-4xl">
          <form
            className="flex min-h-0 min-w-0 flex-1 flex-col"
            onSubmit={(e) => {
              e.preventDefault()
              if (!task) return
              void updateData(task)
            }}
          >
            <DialogHeader className="shrink-0 border-b px-4 py-3.5 pr-12 text-left sm:px-5 sm:pr-12">
              <DialogTitle className="text-lg font-semibold">Informações do cliente</DialogTitle>
              <DialogDescription className="text-xs sm:text-sm">
                Edite o cadastro e consulte os dados da compra.
              </DialogDescription>
            </DialogHeader>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
              <div className="grid min-w-0 grid-cols-1 items-start gap-4 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
                <section className="min-w-0 space-y-4">
                  <div className="space-y-0.5">
                    <h3 className="text-sm font-semibold">Dados cadastrais</h3>
                    <p className="text-xs text-muted-foreground">Informações editáveis do cliente.</p>
                  </div>

                  <div className="grid min-w-0 grid-cols-1 gap-x-3 gap-y-3 sm:grid-cols-2">
                    <Field className="min-w-0 gap-1.5 sm:col-span-2">
                      <Label htmlFor="name" className="text-xs font-medium">Nome</Label>
                      <Input id="name" className="h-9" value={task?.name ?? ''} onChange={(e) => setTask({ ...task!, name: e.target.value })} />
                    </Field>
                    <Field className="min-w-0 gap-1.5 sm:col-span-2">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <Label htmlFor="email" className="text-xs font-medium">E-mail</Label>
                        <span className="text-xs text-muted-foreground">E-mail: {verificationLabel(task?.emailVerified)}</span>
                      </div>
                      <Input id="email" className="h-9" value={task?.email ?? ''} onChange={(e) => setTask({ ...task!, email: e.target.value })} />
                    </Field>
                    <Field className="min-w-0 gap-1.5">
                      <Label htmlFor="phone" className="text-xs font-medium">Telefone</Label>
                      <Input id="phone" className="h-9" value={task?.phone ?? ''} onChange={(e) => setTask({ ...task!, phone: e.target.value })} />
                    </Field>
                    <Field className="min-w-0 gap-1.5">
                      <Label htmlFor="degree" className="text-xs font-medium">Grau de instrução</Label>
                      <Input id="degree" className="h-9" value={task?.degree ?? ''} onChange={(e) => setTask({ ...task!, degree: e.target.value })} />
                    </Field>
                    <Field className="min-w-0 gap-1.5 sm:col-span-2">
                      <Label htmlFor="address" className="text-xs font-medium">Endereço</Label>
                      <Input id="address" className="h-9" value={task?.address ?? ''} onChange={(e) => setTask({ ...task!, address: e.target.value })} />
                    </Field>
                    <Field className="min-w-0 gap-1.5 sm:col-span-2">
                      <Label htmlFor="indication" className="text-xs font-medium">Indicação</Label>
                      <Input id="indication" className="h-9" value={task?.indication ?? ''} onChange={(e) => setTask({ ...task!, indication: e.target.value })} />
                    </Field>
                    <Field className="min-w-0 gap-1.5">
                      <Label htmlFor="bundle" className="text-xs font-medium">Pacote atual</Label>
                      <Select value={task?.bundle || undefined} onValueChange={handleBundleChange}>
                        <SelectTrigger id="bundle" className="h-9 w-full min-w-0">
                          <SelectValue placeholder="Selecione um pacote" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            {items.map((item) => (
                              <SelectItem key={item.value} value={item.value}>
                                {item.label}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field className="min-w-0 gap-1.5">
                      <Label htmlFor="amount" className="text-xs font-medium">Valor do pacote atual</Label>
                      <Input id="amount" className="h-9 bg-muted/50 tabular-nums" value={task ? formatAmount(task.amount) : ''} readOnly />
                    </Field>
                    <Field className="min-w-0 gap-1.5 sm:col-span-2">
                      <Label htmlFor="comment" className="text-xs font-medium">Comentário</Label>
                      <textarea
                        id="comment"
                        rows={3}
                        className="flex min-h-16 w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-base shadow-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
                        value={task?.ticketNote?.comment ?? ''}
                        onChange={(e) => {
                          if (!task) return
                          setTask({
                            ...task,
                            ticketNote: {
                              ...task.ticketNote,
                              name_user: task.ticketNote?.name_user ?? '',
                              comment: e.target.value,
                            },
                          })
                        }}
                      />
                    </Field>
                  </div>
                </section>

                <section className="min-w-0 overflow-hidden rounded-lg border bg-muted/20">
                  <div className="space-y-0.5 border-b px-3.5 py-3">
                    <h3 className="text-sm font-semibold">Informações financeiras</h3>
                    <p className="text-xs text-muted-foreground">Compra original · Somente consulta</p>
                  </div>
                  <div className="space-y-3 p-3.5">
                    <dl className="grid grid-cols-2 gap-3">
                      <div className="min-w-0 space-y-1">
                        <dt className="text-xs text-muted-foreground">Pagamento</dt>
                        <dd className={`inline-block max-w-full rounded-full px-2 py-0.5 text-xs font-medium ${paymentStyle(task?.order)}`}>
                          {paymentLabel(task?.order)}
                        </dd>
                      </div>
                      <div className="min-w-0 space-y-1 text-right">
                        <dt className="text-xs text-muted-foreground">Valor da compra</dt>
                        <dd className="break-words text-base font-semibold tabular-nums">
                          {task?.order ? formatAmount(task.order.amount) : '—'}
                        </dd>
                      </div>
                    </dl>
                    {task?.order ? (
                      <>
                        <Separator />
                        <dl className="grid min-w-0 grid-cols-1 gap-3 text-sm sm:grid-cols-2 md:grid-cols-1">
                          <div className="min-w-0 space-y-0.5 sm:col-span-2 md:col-span-1">
                            <dt className="text-xs text-muted-foreground">Pacote adquirido</dt>
                            <dd className="break-words font-medium">{items.find((item) => item.value === task.order?.bundle)?.label ?? task.order.bundle}</dd>
                          </div>
                          <div className="min-w-0 space-y-0.5">
                            <dt className="text-xs text-muted-foreground">Data do pagamento</dt>
                            <dd className="break-words tabular-nums">{formatDate(task.order.paidAt)}</dd>
                          </div>
                          <div className="min-w-0 space-y-0.5">
                            <dt className="text-xs text-muted-foreground">Comprovante</dt>
                            <dd className="font-medium">{task.order.emailSentAt ? 'Enviado' : 'Não enviado'}</dd>
                            {task.order.emailSentAt && (
                              <dd className="break-words text-xs tabular-nums text-muted-foreground">{formatDate(task.order.emailSentAt)}</dd>
                            )}
                          </div>
                        </dl>
                        <Separator />
                        <dl className="space-y-2.5">
                          <div className="min-w-0 space-y-1">
                            <dt className="text-xs text-muted-foreground">ID do pedido</dt>
                            <dd className="select-text break-all rounded-md border bg-background/60 px-2 py-1.5 font-mono text-xs">{task.order.id}</dd>
                          </div>
                          <div className="min-w-0 space-y-1">
                            <dt className="text-xs text-muted-foreground">ID do pagamento</dt>
                            <dd className="select-text break-all rounded-md border bg-background/60 px-2 py-1.5 font-mono text-xs">{task.order.paymentId ?? '—'}</dd>
                          </div>
                        </dl>
                      </>
                    ) : (
                      <p className="text-xs text-muted-foreground">Não há dados de compra disponíveis para este cadastro.</p>
                    )}
                  </div>
                </section>
              </div>
            </div>

            <DialogFooter className="flex shrink-0 flex-row flex-wrap items-center justify-between gap-2 border-t bg-background px-4 py-3 sm:justify-between sm:px-5">
              <Button type="button" size="sm" variant="destructive" onClick={() => deleteTaskById(task?.id)}>
                Excluir
              </Button>
              <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
                <DialogClose asChild>
                  <Button type="button" size="sm" variant="outline">Cancelar</Button>
                </DialogClose>
                <Button type="submit" size="sm" disabled={!task}>Atualizar</Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
