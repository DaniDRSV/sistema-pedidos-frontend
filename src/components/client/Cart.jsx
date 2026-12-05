import { useCallback, useContext, useEffect, useState } from "react";
import api, { getErrorDetails, getErrorMessage } from "../../services/api";
import { calculateCart, money } from "../../utils/cartTotals";
import { AuthContext } from "../../context/AuthContext";

const NEW_ADDRESS = "new";
const junk = /\b(test|asdf|foo|prueba|xxx|qwerty)\b/i;

export default function Cart({ cart, onClose, onOrderCreated, onTrackOrder }) {
  const { user } = useContext(AuthContext);

  const [address, setAddress] = useState("");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [order, setOrder] = useState(null);
  const [addresses, setAddresses] = useState([]);
  const [selectedAddress, setSelectedAddress] = useState(NEW_ADDRESS);
  const [saveAddress, setSaveAddress] = useState(true);
  const [addressTitle, setAddressTitle] = useState("Casa");
  const [cashConfirmed, setCashConfirmed] = useState(false);

  const loadAddresses = useCallback(async () => {
    try {
      const response = await api.get("/addresses");
      setAddresses(response.data);
      if (response.data.length) {
        setSelectedAddress(String((response.data.find((item) => item.isDefault) || response.data[0]).id));
      }
    } catch {
      setAddresses([]);
    }
  }, []);

  useEffect(() => {
    const firstLoad = window.setTimeout(loadAddresses, 0);
    return () => window.clearTimeout(firstLoad);
  }, [loadAddresses]);

  const usingNewAddress = selectedAddress === NEW_ADDRESS;

  const { lines, subtotal, tax, total } = calculateCart(cart.items);

  const handleCheckout = async () => {
    setError("");

    if (cart.items.length === 0) {
      setError("El carrito está vacío.");
      return;
    }

    if (usingNewAddress) {
      if (address.trim().length < 15) {
        setError("Escribe la dirección completa: colonia, calle y número de casa.");
        return;
      }
      if (reference.trim().length < 5) {
        setError("Agrega un punto de referencia para el repartidor.");
        return;
      }
      if (saveAddress && !addressTitle.trim()) {
        setError("Ponle un nombre a la dirección, por ejemplo Casa o Trabajo.");
        return;
      }
    }
    if (junk.test(address) || junk.test(reference) || junk.test(notes)) {
      setError("Usa datos reales de entrega, no textos de prueba.");
      return;
    }
    if (!cashConfirmed) {
      setError("Confirma que pagarás en efectivo al recibir tu pedido.");
      return;
    }

    setSending(true);

    try {
      const fullAddress = `${address.trim()} — Referencia: ${reference.trim()}`;
      let addressId = usingNewAddress ? null : Number(selectedAddress);

      if (usingNewAddress && saveAddress) {
        const saved = await api.post("/addresses", {
          title: addressTitle.trim(),
          addressLine: fullAddress,
          isDefault: addresses.length === 0,
        });
        addressId = saved.data.id;
        setSelectedAddress(String(addressId));
        loadAddresses();
      }

      const response = await api.post("/orders", {
        items: cart.items.map((item) => ({ productId: item.productId, quantity: item.quantity })),
        ...(addressId ? { addressId } : { address: fullAddress }),
        notes: notes.trim() || undefined,
        paymentMethod: "CASH_ON_DELIVERY",
      });

      setOrder(response.data);
      cart.clearCart();
      onOrderCreated?.();
    } catch (err) {
      const details = getErrorDetails(err);

      if (err.response?.status === 409 && Array.isArray(details)) {
        details.forEach((detail) => {
          if (detail.available === undefined) {
            cart.removeItem(detail.productId);
          } else if (detail.available > 0) {
            cart.updateQuantity(detail.productId, detail.available);
          } else {
            cart.removeItem(detail.productId);
          }
        });
      }

      setError(getErrorMessage(err, "No se pudo confirmar el pedido. Intenta de nuevo."));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 md:p-10">
      <div className="w-full max-w-4xl rounded-2xl border border-slate-800 bg-slate-900 p-6 text-white">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-xl font-black">Carrito de compras</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3 py-1 text-sm text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            Cerrar
          </button>
        </div>

        {order ? (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-6 text-center">
            <p className="text-lg font-bold text-emerald-400">¡Pedido confirmado!</p>
            <p className="mt-2 text-sm text-slate-300">
              Número de pedido: <span className="font-bold">{order.orderNumber}</span>
            </p>
            <p className="mt-1 text-sm text-slate-300">El negocio ya recibió tu pedido.</p>
            <p className="mt-1 text-sm text-slate-300">Total a pagar en efectivo al repartidor: <span className="font-bold">{money(order.total)}</span></p>
            <button
              type="button"
              onClick={onTrackOrder}
              className="mt-5 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-500"
            >
              Seguir mi pedido en vivo
            </button>
          </div>
        ) : cart.items.length === 0 ? (
          <p className="py-10 text-center text-slate-400">Tu carrito está vacío.</p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-800 text-xs uppercase text-slate-400">
                  <tr>
                    <th className="px-3 py-3">Producto</th>
                    <th className="px-3 py-3">Cantidad</th>
                    <th className="px-3 py-3">Precio sin IVA</th>
                    <th className="px-3 py-3">Precio con IVA</th>
                    <th className="px-3 py-3">Subtotal sin IVA</th>
                    <th className="px-3 py-3">IVA (13%)</th>
                    <th className="px-3 py-3">Total con IVA</th>
                    <th className="px-3 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {lines.map((line) => (
                    <tr key={line.productId}>
                      <td className="px-3 py-3 font-semibold">{line.name}</td>
                      <td className="px-3 py-3">
                        <input
                          type="number"
                          min="1"
                          max={line.stock}
                          value={line.quantity}
                          onChange={(e) => cart.updateQuantity(line.productId, e.target.value)}
                          className="w-20 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1"
                        />
                      </td>
                      <td className="px-3 py-3">{money(line.unitPrice)}</td>
                      <td className="px-3 py-3">{money(line.unitPriceWithTax)}</td>
                      <td className="px-3 py-3">{money(line.subtotal)}</td>
                      <td className="px-3 py-3">{money(line.tax)}</td>
                      <td className="px-3 py-3 font-bold text-emerald-400">{money(line.total)}</td>
                      <td className="px-3 py-3 text-right">
                        <button
                    type="button"
                    onClick={() => cart.removeItem(line.productId)}
                    className="rounded-full bg-red-500/10 px-3 py-1 text-xs font-bold text-red-400 transition-all duration-200 hover:bg-red-500 hover:text-white active:scale-90"
                    >
                    Eliminar
</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-6 ml-auto w-full max-w-xs space-y-1 text-sm">
              <div className="flex justify-between text-slate-300">
                <span>Subtotal (sin IVA)</span>
                <span>{money(subtotal)}</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>IVA 13%</span>
                <span>{money(tax)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-700 pt-2 text-base font-black">
                <span>Total a pagar</span>
                <span className="text-emerald-400">{money(total)}</span>
              </div>
            </div>

            <div className="mt-6 grid gap-3">
              <div className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm">
                <p>
                  Entregar a: <span className="font-bold">{user?.fullName}</span>
                </p>
                <p>
                  Teléfono: <span className="font-bold">{user?.phone}</span>
                </p>
                <p className="mt-1 text-xs text-slate-400">El repartidor te llamará a este número al llegar</p>
              </div>
              {addresses.length > 0 && (
                <fieldset>
                  <legend className="mb-2 text-xs font-bold text-slate-300">Dirección de entrega</legend>
                  <div className="grid gap-2">
                    {addresses.map((item) => (
                      <label
                        key={item.id}
                        className={`cursor-pointer rounded-xl border p-3 text-sm transition ${selectedAddress === String(item.id) ? "border-emerald-500 bg-emerald-500/10" : "border-slate-700 bg-slate-950"}`}
                      >
                        <input
                          className="mr-2"
                          type="radio"
                          name="address"
                          checked={selectedAddress === String(item.id)}
                          onChange={() => setSelectedAddress(String(item.id))}
                        />
                        <span className="font-bold">{item.title}</span>
                        {item.isDefault && <span className="ml-2 text-xs text-emerald-400">Predeterminada</span>}
                        <span className="mt-1 block pl-5 text-xs text-slate-400">{item.addressLine}, {item.city}</span>
                      </label>
                    ))}
                    <label className={`cursor-pointer rounded-xl border p-3 text-sm transition ${usingNewAddress ? "border-emerald-500 bg-emerald-500/10" : "border-slate-700 bg-slate-950"}`}>
                      <input className="mr-2" type="radio" name="address" checked={usingNewAddress} onChange={() => setSelectedAddress(NEW_ADDRESS)} />
                      Usar otra dirección
                    </label>
                  </div>
                </fieldset>
              )}
              {usingNewAddress && (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-300">Dirección exacta</label>
                    <input
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Colonia, calle o pasaje y número de casa"
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-300">Punto de referencia</label>
                    <input
                      value={reference}
                      onChange={(e) => setReference(e.target.value)}
                      placeholder="Ej.: frente a la iglesia, portón negro"
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <label className="flex items-center gap-2 text-sm text-slate-300">
                      <input type="checkbox" checked={saveAddress} onChange={(e) => setSaveAddress(e.target.checked)} />
                      Guardar esta dirección como
                    </label>
                    {saveAddress && (
                      <input
                        value={addressTitle}
                        onChange={(e) => setAddressTitle(e.target.value)}
                        placeholder="Casa, Trabajo…"
                        maxLength={50}
                        className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-emerald-500 sm:w-48"
                      />
                    )}
                  </div>
                </>
              )}
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Notas para el pedido (opcional)"
                className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm outline-none focus:border-emerald-500"
              />
              <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 p-4 text-sm">
                <p className="font-bold text-amber-200">Pago: efectivo contra entrega</p>
                <label className="mt-2 flex items-start gap-2 text-slate-200">
                  <input type="checkbox" className="mt-1" checked={cashConfirmed} onChange={(e) => setCashConfirmed(e.target.checked)} />
                  Confirmo que pagaré {money(total)} en efectivo al recibir mi pedido.
                </label>
              </div>
            </div>
          </>
        )}

        {error && (
          <p className="mt-4 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">
            {error}
          </p>
        )}

        {!order && cart.items.length > 0 && (
          <button
            type="button"
            onClick={handleCheckout}
            disabled={sending}
            className="mt-6 w-full rounded-xl bg-emerald-600 py-3 font-bold transition hover:bg-emerald-500 disabled:opacity-50"
          >
            {sending ? "Procesando..." : "Confirmar pedido y pago"}
          </button>
        )}
      </div>
    </div>
  );
}