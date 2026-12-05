import { useCallback, useEffect, useState } from "react";
import api, { getErrorMessage } from "../../services/api";
import {
  OrderStatus,
  formatDate,
  isFinalStatus,
  money,
  statusLabels,
  statusStyles,
} from "../../utils/orderStatus";
import useOrderEvents from "../../hooks/useOrderEvents";
import LiveBadge from "../LiveBadge";

const TRACKING_STEPS = [
  { key: "received", label: "Recibido" },
  { key: "preparing", label: "En preparación" },
  { key: "ready", label: "Listo para despacho" },
  { key: "on_the_way", label: "En camino" },
  { key: "delivered", label: "Entregado" },
];

const getStepIndex = (status) => {
  switch (status) {
    case OrderStatus.CREATED:
    case OrderStatus.PAID:
      return 0;
    case OrderStatus.PREPARING:
      return 1;
    case OrderStatus.READY:
      return 2;
    case OrderStatus.ON_THE_WAY:
      return 3;
    case OrderStatus.DELIVERED:
      return 4;
    default:
      return -1;
  }
};

function OrderProgress({ status }) {
  if (status === OrderStatus.CANCELLED) {
    return (
      <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm font-semibold text-rose-300">
        Este pedido fue cancelado.
      </div>
    );
  }

  const currentStep = getStepIndex(status);

  return (
    <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-5 sm:gap-0">
      {TRACKING_STEPS.map((step, index) => {
        const isDone = currentStep > index;
        const isCurrent = currentStep === index;

        return (
          <div
            key={step.key}
            className="relative flex items-center sm:flex-col sm:text-center"
          >
            {index > 0 && (
              <div
                className={`hidden sm:block absolute top-4 right-1/2 left-0 h-0.5 ${
                  index <= currentStep ? "bg-emerald-500" : "bg-slate-700"
                }`}
              />
            )}
            {index < TRACKING_STEPS.length - 1 && (
              <div
                className={`hidden sm:block absolute top-4 left-1/2 right-0 h-0.5 ${
                  index < currentStep ? "bg-emerald-500" : "bg-slate-700"
                }`}
              />
            )}

            <div
              className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold transition-all ${
                isDone
                  ? "border-emerald-500 bg-emerald-500 text-slate-950"
                  : isCurrent
                  ? "border-emerald-400 bg-emerald-500/20 text-emerald-300 ring-4 ring-emerald-500/20"
                  : "border-slate-700 bg-slate-950 text-slate-500"
              }`}
            >
              {isDone ? (
                <svg
                  className="h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M5 13l4 4L19 7"
                  />
                </svg>
              ) : (
                index + 1
              )}
            </div>

            <div className="ml-3 flex flex-col sm:ml-0 sm:mt-2.5 sm:items-center">
              <span
                className={`text-xs font-bold sm:text-sm ${
                  isCurrent
                    ? "text-emerald-300"
                    : isDone
                    ? "text-emerald-400"
                    : "text-slate-500"
                }`}
              >
                {step.label}
              </span>
              {isCurrent && (
                <span className="text-[11px] font-medium text-emerald-400/90">
                  Estado actual
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function MyOrders({ onClose }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadOrders = useCallback(async () => {
    try {
      const response = await api.get("/orders/me");
      setOrders(response.data);
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "No se pudieron cargar tus pedidos."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const firstLoad = window.setTimeout(loadOrders, 0);
    const interval = window.setInterval(loadOrders, 30000);
    return () => {
      window.clearTimeout(firstLoad);
      window.clearInterval(interval);
    };
  }, [loadOrders]);

  const connected = useOrderEvents({ onCreated: loadOrders, onUpdated: loadOrders });

  const activeOrder = orders.find((order) => !isFinalStatus(order.status));
  const latestCancelledOrder =
    !activeOrder && orders[0]?.status === OrderStatus.CANCELLED ? orders[0] : null;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 md:p-10"
    >
      <div className="w-full max-w-4xl rounded-2xl border border-slate-800 bg-slate-900 p-4 text-white sm:p-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-black">Mis pedidos</h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Seguimiento en tiempo real e historial
            </p>
          </div>
          <div className="flex items-center gap-2">
            <LiveBadge connected={connected} />
            <button
              type="button"
              onClick={loadOrders}
              className="rounded-lg border border-slate-700 px-3 py-1 text-xs font-semibold text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
            >
              Actualizar
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-3 py-1 text-sm text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
            >
              Cerrar
            </button>
          </div>
        </div>

        {error && (
          <div className="mb-5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">
            {error}
          </div>
        )}

        {loading ? (
          <p className="py-12 text-center text-sm text-slate-400">Cargando…</p>
        ) : orders.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-10 text-center">
            <p className="text-sm font-semibold text-slate-300">
              Aún no tienes pedidos
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Cuando confirmes tu compra, podrás seguir el estado aquí.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {activeOrder && (
              <section className="rounded-2xl border border-emerald-500/30 bg-slate-950/80 p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                      Pedido activo
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <span className="font-mono text-base font-black text-white">
                        {activeOrder.orderNumber}
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                          statusStyles[activeOrder.status] || ""
                        }`}
                      >
                        {statusLabels[activeOrder.status] || activeOrder.status}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      {formatDate(activeOrder.createdAt)}
                    </p>
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="text-xs text-slate-400">Total</p>
                    <p className="text-lg font-black text-emerald-400">
                      {money(activeOrder.total)}
                    </p>
                  </div>
                </div>

                <OrderProgress status={activeOrder.status} />

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3 text-xs text-slate-400">
                  <span>
                    {(activeOrder.items || [])
                      .map((item) => `${item.quantity}× ${item.productName}`)
                      .join(", ")}
                  </span>
                  {activeOrder.delivery && (
                    <span className="text-emerald-300">
                      Repartidor: {activeOrder.delivery.fullName}
                    </span>
                  )}
                </div>
              </section>
            )}

            {latestCancelledOrder && (
              <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
                <p className="font-bold text-rose-300">
                  Tu pedido más reciente ({latestCancelledOrder.orderNumber}) fue cancelado.
                </p>
                <p className="mt-1 text-xs text-rose-200/80">
                  Puedes volver a la tienda cuando quieras para realizar un nuevo pedido.
                </p>
              </div>
            )}

            <section>
              <h3 className="mb-3 text-sm font-bold uppercase tracking-wider text-slate-400">
                Historial de pedidos
              </h3>
              <div className="space-y-3">
                {orders.map((order) => (
                  <article
                    key={order.id}
                    className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4 transition-colors hover:border-slate-700"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-sm font-black text-emerald-300">
                            {order.orderNumber}
                          </span>
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                              statusStyles[order.status] || ""
                            }`}
                          >
                            {statusLabels[order.status] || order.status}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-400">
                          {formatDate(order.createdAt)}
                        </p>
                      </div>
                      <span className="text-base font-black text-emerald-400">
                        {money(order.total)}
                      </span>
                    </div>

                    <ul className="mt-3 space-y-1 border-t border-slate-800/80 pt-3 text-xs text-slate-300">
                      {(order.items || []).map((item, idx) => (
                        <li
                          key={`${order.id}-${item.productId ?? idx}`}
                          className="flex items-center justify-between gap-2"
                        >
                          <span>
                            <span className="font-bold text-emerald-400">
                              {item.quantity}×
                            </span>{" "}
                            {item.productName}
                          </span>
                        </li>
                      ))}
                    </ul>

                    {order.status === OrderStatus.CANCELLED && (
                      <p className="mt-3 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-300">
                        Pedido cancelado
                      </p>
                    )}
                  </article>
                ))}
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
