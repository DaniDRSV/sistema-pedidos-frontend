import { useCallback, useEffect, useState } from "react";
import api, { getErrorMessage } from "../../services/api";
import { money, statusLabels, statusStyles } from "../../utils/orderStatus";
import useOrderEvents from "../../hooks/useOrderEvents";
import AdminPageHeader from "./AdminPageHeader";
import StatCard from "./StatCard";
import LiveBadge from "../LiveBadge";

const ranges = [7, 14, 30];

const dayLabel = (value) =>
  new Intl.DateTimeFormat("es-SV", { weekday: "short", day: "numeric" }).format(new Date(`${value}T12:00:00`));

export default function AdminSales() {
  const [days, setDays] = useState(7);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadReport = useCallback(async () => {
    try {
      const response = await api.get("/reports/dashboard", { params: { days } });
      setReport(response.data);
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "No se pudo cargar el reporte de ventas."));
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    const firstLoad = window.setTimeout(loadReport, 0);
    return () => window.clearTimeout(firstLoad);
  }, [loadReport]);

  const connected = useOrderEvents({ onCreated: loadReport, onUpdated: loadReport });

  const summary = report?.summary;
  const dailySales = report?.dailySales || [];
  const topProducts = report?.topProducts || [];
  const statusBreakdown = report?.statusBreakdown || [];
  const maxDay = Math.max(...dailySales.map((day) => day.total), 1);
  const maxProduct = Math.max(...topProducts.map((product) => product.quantity), 1);
  const totalRange = dailySales.reduce((sum, day) => sum + day.total, 0);
  const ordersRange = dailySales.reduce((sum, day) => sum + day.orders, 0);

  return (
    <div>
      <AdminPageHeader title="Ventas" description="Ventas diarias, productos más vendidos y métricas clave del negocio.">
        <LiveBadge connected={connected} />
        <div className="flex rounded-xl border border-slate-700 p-1">
          {ranges.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setDays(value)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${days === value ? "bg-emerald-600 text-white" : "text-slate-400 hover:text-white"}`}
            >
              {value} días
            </button>
          ))}
        </div>
      </AdminPageHeader>

      {error && <p className="mb-6 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">{error}</p>}

      {loading && !report ? (
        <p className="py-16 text-center text-slate-400">Cargando reporte…</p>
      ) : (
        report && (
          <>
            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard label="Ventas de hoy" value={money(summary.salesToday)} detail={`${summary.ordersToday} pedido(s) hoy`} color="emerald" />
              <StatCard label={`Ventas últimos ${days} días`} value={money(totalRange)} detail={`${ordersRange} pedido(s)`} color="sky" />
              <StatCard label="Ticket promedio" value={money(summary.averageTicket)} detail="Sin pedidos cancelados" color="violet" />
              <StatCard label="Pedidos activos" value={summary.activeOrders} detail={`${summary.deliveredOrders} entregados en total`} color="amber" />
            </section>

            <section className="mt-6 grid gap-6 xl:grid-cols-3">
              <article className="rounded-2xl border border-slate-800 bg-slate-900 p-6 xl:col-span-2">
                <h3 className="font-bold text-white">Ventas diarias</h3>
                <p className="text-xs text-slate-500">Total vendido por día (USD), sin pedidos cancelados</p>
                <div className="mt-6 flex h-56 items-end gap-2">
                  {dailySales.map((day) => (
                    <div key={day.date} className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end">
                      <span className="mb-1 text-[10px] font-bold text-emerald-300 opacity-0 transition group-hover:opacity-100">
                        {money(day.total)}
                      </span>
                      <div
                        title={`${day.date}: ${money(day.total)} · ${day.orders} pedido(s)`}
                        className="w-full rounded-t-lg bg-gradient-to-t from-emerald-700 to-emerald-400 transition-all"
                        style={{ height: `${Math.max((day.total / maxDay) * 100, day.total > 0 ? 4 : 1)}%` }}
                      />
                      {days <= 14 && <span className="mt-2 truncate text-[10px] text-slate-500">{dayLabel(day.date)}</span>}
                    </div>
                  ))}
                </div>
              </article>

              <article className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
                <h3 className="font-bold text-white">Pedidos por estado</h3>
                <ul className="mt-4 space-y-2">
                  {statusBreakdown.length === 0 && <li className="text-sm text-slate-500">Aún no hay pedidos.</li>}
                  {statusBreakdown.map((item) => (
                    <li key={item.status} className="flex items-center justify-between">
                      <span className={`rounded-full border px-2.5 py-1 text-[11px] font-bold ${statusStyles[item.status] || "border-slate-700 text-slate-400"}`}>
                        {statusLabels[item.status] || item.status}
                      </span>
                      <span className="font-bold text-white">{item.total}</span>
                    </li>
                  ))}
                </ul>
              </article>
            </section>

            <section className="mt-6 rounded-2xl border border-slate-800 bg-slate-900 p-6">
              <h3 className="font-bold text-white">Productos más vendidos</h3>
              <p className="text-xs text-slate-500">Unidades vendidas en los últimos {days} días</p>
              {topProducts.length === 0 ? (
                <p className="mt-6 text-sm text-slate-500">Todavía no hay ventas en este rango.</p>
              ) : (
                <ul className="mt-5 space-y-4">
                  {topProducts.map((product, index) => (
                    <li key={product.productId}>
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-semibold text-slate-200">
                          <span className="mr-2 text-slate-500">#{index + 1}</span>
                          {product.name}
                        </span>
                        <span className="text-slate-400">
                          {product.quantity} u · <span className="font-bold text-emerald-300">{money(product.revenue)}</span>
                        </span>
                      </div>
                      <div className="mt-2 h-2.5 rounded-full bg-slate-800">
                        <div
                          className="h-2.5 rounded-full bg-gradient-to-r from-sky-500 to-emerald-400"
                          style={{ width: `${(product.quantity / maxProduct) * 100}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )
      )}
    </div>
  );
}
