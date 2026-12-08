export type ColumnId = 'TO_DO' | 'IN_PROGRESS' | 'DONE'
export type OrderStatus = 'PENDING' | 'PAID' | 'CANCELLED'

export interface TaskBasic {
    id: string,
    name: string,
    email: string,
    phone: string,
    city: string,
    address: string,
    degree: string,
    amount: number,
    status: ColumnId,
    position: number,
    updatedBy?: updatedBy,
    ticketNote?: TicketNote,
    emailVerified?: boolean,
    order?: Order | null,
}

export interface TaskAll extends TaskBasic {
    bundle: string,
    motive: string,
    indication: string,
}

export interface TicketNote {
    name_user: string,
    comment: string,
}

export interface ManageTicket {
    status: string,
    position: number,
}

export interface updatedBy {
    name: string
}

export interface Order {
    id: string,
    bundle: string,
    amount: number,
    status: OrderStatus,
    paymentId: string | null,
    paidAt: string | null,
    emailSentAt: string | null,
}
