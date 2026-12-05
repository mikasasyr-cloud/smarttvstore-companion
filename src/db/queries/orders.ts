import type { Database } from 'sql.js';
import { parseDecimal } from '../decimal';
import { queryAll } from '../sqliteEngine';
import type { CustomerOrderRow } from '../types';

export function getCustomerOrders(
  db: Database,
  params: { statusFilter: 'active' | 'completed' | 'all'; expiryDays?: number },
): CustomerOrderRow[] {
  const expiryDays = params.expiryDays ?? 15;
  const rows = queryAll<Record<string, unknown>>(
    db,
    `SELECT
       co.OrderId, co.ProductId, p.SortId, p.Location AS PartLocation,
       co.CustomPartName, co.PartyId, par.PartyName,
       co.OrderedQty, COALESCE(p.Quantity, 0) AS StoreQty,
       co.AgreedPrice, co.OrderDate,
       CASE
         WHEN LOWER(TRIM(co.OrderStatus)) = 'pending' THEN 'Open'
         ELSE co.OrderStatus
       END AS NormalizedStatus,
       co.OrderNotes
     FROM CustomerOrders co
     JOIN Parties par ON par.PartyId = co.PartyId
     LEFT JOIN ProductModels p ON p.ProductId1 = co.ProductId
     ORDER BY co.OrderDate DESC, co.OrderId DESC`,
  );

  const nowMs = Date.now();
  const expiryMs = expiryDays * 24 * 60 * 60 * 1000;

  return rows
    .map((r): CustomerOrderRow => {
      const status = String(r.NormalizedStatus ?? 'Open');
      const orderDate = String(r.OrderDate ?? '');
      const parsedMs = Date.parse(orderDate);
      const isOverdue =
        (status === 'Open' || status === 'Reserved') &&
        Number.isFinite(parsedMs) &&
        nowMs - parsedMs > expiryMs;

      return {
        orderId: Number(r.OrderId),
        productId: r.ProductId ? String(r.ProductId) : null,
        sortId: r.SortId ? String(r.SortId) : null,
        partLocation: r.PartLocation ? String(r.PartLocation) : null,
        customPartName: r.CustomPartName ? String(r.CustomPartName) : null,
        partyId: Number(r.PartyId),
        partyName: String(r.PartyName ?? ''),
        orderedQty: Number(r.OrderedQty ?? 0),
        storeQty: Number(r.StoreQty ?? 0),
        agreedPrice: parseDecimal(r.AgreedPrice, 0),
        orderDate,
        orderStatus: status,
        orderNotes: r.OrderNotes ? String(r.OrderNotes) : null,
        isOverdue,
      };
    })
    .filter((o) => {
      if (params.statusFilter === 'active') {
        return o.orderStatus === 'Open' || o.orderStatus === 'Reserved';
      }
      if (params.statusFilter === 'completed') {
        return o.orderStatus === 'Completed' || o.orderStatus === 'Cancelled';
      }
      return true;
    });
}
