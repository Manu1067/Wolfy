import type { BatchStatus, CollegeApprovalStatus, OrderStatus } from '../../types/app'

export function VegIndicator({ veg }: { veg: boolean }) {
  return (
    <span
      title={veg ? 'Vegetarian' : 'Non-Vegetarian'}
      className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border-[1.5px] ${
        veg ? 'border-emerald-600' : 'border-red-600'
      }`}
    >
      <span className={`h-2 w-2 rounded-full ${veg ? 'bg-emerald-600' : 'bg-red-600'}`} />
    </span>
  )
}

export function BatchStatusBadge({ status }: { status: BatchStatus }) {
  const styles: Record<BatchStatus, string> = {
    COLLECTING_ORDERS: 'bg-[#FFF1E6] text-[#D9660A] border-[#FCD5B5]',
    THRESHOLD_REACHED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    CONFIRMED: 'bg-emerald-600 text-white border-emerald-600',
    ORDERS_CLOSED: 'bg-slate-100 text-slate-700 border-slate-200',
    PREPARING: 'bg-amber-50 text-amber-800 border-amber-200',
    DISPATCHED: 'bg-blue-50 text-blue-700 border-blue-200',
    ARRIVED_AT_CAMPUS: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    READY_FOR_COLLECTION: 'bg-emerald-50 text-emerald-800 border-emerald-300',
    COMPLETED: 'bg-slate-100 text-slate-700 border-slate-200',
    CANCELLED: 'bg-red-50 text-red-700 border-red-200',
  }
  const labels: Record<BatchStatus, string> = {
    COLLECTING_ORDERS: 'Collecting Orders',
    THRESHOLD_REACHED: 'Threshold Reached',
    CONFIRMED: 'Confirmed',
    ORDERS_CLOSED: 'Orders Closed',
    PREPARING: 'Preparing',
    DISPATCHED: 'Dispatched',
    ARRIVED_AT_CAMPUS: 'Arrived at Campus',
    READY_FOR_COLLECTION: 'Ready for Collection',
    COMPLETED: 'Completed',
    CANCELLED: 'Cancelled',
  }
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles[status]}`}>
      {labels[status]}
    </span>
  )
}

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const map: Record<OrderStatus, string> = {
    PLACED: 'bg-[#FFF1E6] text-[#D9660A]',
    CONFIRMED: 'bg-emerald-50 text-emerald-700',
    PREPARING: 'bg-amber-50 text-amber-800',
    DISPATCHED: 'bg-blue-50 text-blue-700',
    ARRIVED_AT_CAMPUS: 'bg-indigo-50 text-indigo-700',
    READY_FOR_COLLECTION: 'bg-emerald-600 text-white',
    COMPLETED: 'bg-slate-100 text-slate-700',
    CANCELLED: 'bg-red-50 text-red-700',
  }
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${map[status]}`}>
      {status.replace(/_/g, ' ')}
    </span>
  )
}

export function ApprovalBadge({ status }: { status: CollegeApprovalStatus }) {
  const map: Record<CollegeApprovalStatus, string> = {
    PENDING_APPROVAL: 'bg-amber-50 text-amber-800 border-amber-200',
    UNDER_REVIEW: 'bg-blue-50 text-blue-700 border-blue-200',
    APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    REJECTED: 'bg-red-50 text-red-700 border-red-200',
  }
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${map[status]}`}>
      {status.replace(/_/g, ' ')}
    </span>
  )
}
