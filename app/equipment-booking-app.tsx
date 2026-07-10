"use client";

import { FormEvent, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Equipment = {
  id: string;
  name: string;
  category: string;
  asset_tag: string;
  location: string;
  total_quantity: number;
  condition: "Excellent" | "Good" | "Maintenance";
  notes: string;
};

type Booking = {
  id: string;
  equipment_id: string;
  requester_name: string;
  requester_email: string;
  purpose: string;
  event_name: string;
  quantity: number;
  starts_at: string;
  ends_at: string;
  status: "confirmed" | "completed" | "cancelled";
  equipment?: Equipment;
};

type Tab = "overview" | "bookings" | "equipment";

const supabase = createClient();

function dateTimeLocal(hoursAhead: number) {
  const date = new Date(Date.now() + hoursAhead * 60 * 60 * 1000);
  date.setMinutes(Math.ceil(date.getMinutes() / 15) * 15, 0, 0);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-SG", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function durationHours(start: string, end: string) {
  return Math.max(0, (new Date(end).getTime() - new Date(start).getTime()) / 3_600_000);
}

export function EquipmentBookingApp({
  initialEquipment,
  initialBookings,
  connectionError,
}: {
  initialEquipment: Equipment[];
  initialBookings: Booking[];
  connectionError: string | null;
}) {
  const [tab, setTab] = useState<Tab>("overview");
  const [equipment, setEquipment] = useState(initialEquipment);
  const [bookings, setBookings] = useState(initialBookings);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [equipmentOpen, setEquipmentOpen] = useState(false);
  const [editingEquipment, setEditingEquipment] = useState<Equipment | null>(null);
  const [message, setMessage] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const activeBookings = useMemo(
    () => bookings.filter((booking) => booking.status === "confirmed"),
    [bookings],
  );
  const bookedIds = new Set(
    activeBookings
      .filter((booking) => new Date(booking.starts_at) <= new Date() && new Date(booking.ends_at) > new Date())
      .map((booking) => booking.equipment_id),
  );
  const utilisationHours = bookings
    .filter((booking) => booking.status !== "cancelled")
    .reduce((sum, booking) => sum + durationHours(booking.starts_at, booking.ends_at), 0);

  async function refreshData() {
    const [{ data: nextEquipment }, { data: nextBookings }] = await Promise.all([
      supabase.from("equipment").select("*").order("name"),
      supabase.from("bookings").select("*, equipment(*)").order("starts_at"),
    ]);
    if (nextEquipment) setEquipment(nextEquipment as Equipment[]);
    if (nextBookings) setBookings(nextBookings as Booking[]);
  }

  async function createBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    const form = new FormData(event.currentTarget);
    const payload = {
      equipment_id: String(form.get("equipment_id")),
      requester_name: String(form.get("requester_name")).trim(),
      requester_email: String(form.get("requester_email")).trim(),
      event_name: String(form.get("event_name")).trim(),
      purpose: String(form.get("purpose")).trim(),
      quantity: 1,
      starts_at: new Date(String(form.get("starts_at"))).toISOString(),
      ends_at: new Date(String(form.get("ends_at"))).toISOString(),
      status: "confirmed",
    };
    const { error } = await supabase.from("bookings").insert(payload);
    setBusy(false);
    if (error) {
      setMessage({
        kind: "error",
        text: error.code === "23P01" ? "That equipment is already booked during this time. Choose another slot." : error.message,
      });
      return;
    }
    await refreshData();
    setBookingOpen(false);
    setTab("bookings");
    setMessage({ kind: "success", text: "Booking confirmed and availability updated." });
  }

  async function updateBooking(id: string, status: "completed" | "cancelled") {
    setBusy(true);
    const { error } = await supabase.from("bookings").update({ status }).eq("id", id);
    setBusy(false);
    if (error) return setMessage({ kind: "error", text: error.message });
    await refreshData();
    setMessage({ kind: "success", text: status === "cancelled" ? "Booking cancelled; the slot is available again." : "Booking marked complete." });
  }

  async function saveEquipment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const payload = {
      name: String(form.get("name")).trim(),
      category: String(form.get("category")).trim(),
      asset_tag: String(form.get("asset_tag")).trim().toUpperCase(),
      location: String(form.get("location")).trim(),
      total_quantity: 1,
      condition: String(form.get("condition")),
      notes: String(form.get("notes")).trim(),
    };
    const query = editingEquipment
      ? supabase.from("equipment").update(payload).eq("id", editingEquipment.id)
      : supabase.from("equipment").insert(payload);
    const { error } = await query;
    setBusy(false);
    if (error) return setMessage({ kind: "error", text: error.message });
    await refreshData();
    setEquipmentOpen(false);
    setEditingEquipment(null);
    setMessage({ kind: "success", text: editingEquipment ? "Equipment updated." : "Equipment added to inventory." });
  }

  async function deleteEquipment(item: Equipment) {
    if (!window.confirm(`Remove ${item.name} from the inventory?`)) return;
    setBusy(true);
    const { error } = await supabase.from("equipment").delete().eq("id", item.id);
    setBusy(false);
    if (error) return setMessage({ kind: "error", text: "This item has booking history and cannot be removed. Edit it instead." });
    await refreshData();
    setMessage({ kind: "success", text: "Equipment removed." });
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark">E</span><span>Equiply</span></div>
        <nav aria-label="Primary navigation">
          {(["overview", "bookings", "equipment"] as Tab[]).map((item) => (
            <button key={item} onClick={() => setTab(item)} className={tab === item ? "nav-active" : ""}>
              <span>{item === "overview" ? "⌂" : item === "bookings" ? "◫" : "◇"}</span>
              {item[0].toUpperCase() + item.slice(1)}
            </button>
          ))}
        </nav>
        <div className="demo-note"><strong>Public demo</strong><span>No sign-in required</span></div>
      </aside>

      <section className="workspace">
        <header className="topbar">
          <div><p className="eyebrow">University resource operations</p><h1>{tab[0].toUpperCase() + tab.slice(1)}</h1></div>
          <button className="primary" onClick={() => setBookingOpen(true)}>＋ New booking</button>
        </header>

        {message && <div className={`toast ${message.kind}`}>{message.text}<button onClick={() => setMessage(null)}>×</button></div>}
        {connectionError && <div className="empty-state"><h2>Database connection needs attention</h2><p>{connectionError}</p></div>}

        {!connectionError && tab === "overview" && (
          <div className="content-grid">
            <section className="hero-card">
              <div><span className="live-pill">● Live inventory</span><h2>Every booking,<br />clearly accounted for.</h2><p>See what is available, reserve equipment without clashes, and understand how university resources are used.</p></div>
              <button onClick={() => setBookingOpen(true)}>Book equipment <span>→</span></button>
            </section>
            <section className="metrics" aria-label="Equipment metrics">
              <article><span>Available now</span><strong>{equipment.length - bookedIds.size}</strong><small>of {equipment.length} assets</small></article>
              <article><span>Active bookings</span><strong>{activeBookings.length}</strong><small>confirmed reservations</small></article>
              <article><span>Utilisation</span><strong>{Math.round(utilisationHours)}h</strong><small>recorded booking time</small></article>
            </section>
            <section className="panel upcoming">
              <div className="section-heading"><div><p className="eyebrow">Schedule</p><h2>Upcoming bookings</h2></div><button className="text-button" onClick={() => setTab("bookings")}>View all →</button></div>
              {activeBookings.length ? activeBookings.slice(0, 4).map((booking) => (
                <article className="booking-row" key={booking.id}>
                  <div className="date-block"><strong>{new Date(booking.starts_at).getDate()}</strong><span>{new Date(booking.starts_at).toLocaleString("en", { month: "short" })}</span></div>
                  <div className="row-main"><strong>{booking.event_name}</strong><span>{booking.equipment?.name} · {booking.requester_name}</span></div>
                  <div className="row-time">{formatDate(booking.starts_at)}</div>
                  <span className="status confirmed">Confirmed</span>
                </article>
              )) : <p className="muted">No upcoming bookings yet.</p>}
            </section>
            <section className="panel availability">
              <div className="section-heading"><div><p className="eyebrow">Inventory pulse</p><h2>Availability now</h2></div></div>
              {equipment.slice(0, 5).map((item) => <div className="asset-mini" key={item.id}><span className="asset-icon">{item.category.slice(0, 1)}</span><div><strong>{item.name}</strong><small>{item.location}</small></div><span className={bookedIds.has(item.id) ? "status busy" : "status available"}>{bookedIds.has(item.id) ? "In use" : "Available"}</span></div>)}
            </section>
          </div>
        )}

        {!connectionError && tab === "bookings" && (
          <section className="panel full-panel">
            <div className="section-heading"><div><p className="eyebrow">All reservations</p><h2>Booking schedule</h2></div><button className="primary small" onClick={() => setBookingOpen(true)}>＋ New booking</button></div>
            <div className="table-wrap"><table><thead><tr><th>Event & requester</th><th>Equipment</th><th>Schedule</th><th>Status</th><th>Actions</th></tr></thead><tbody>
              {bookings.map((booking) => <tr key={booking.id}><td><strong>{booking.event_name}</strong><small>{booking.requester_name}<br />{booking.requester_email}</small></td><td>{booking.equipment?.name}<small>{booking.equipment?.asset_tag}</small></td><td>{formatDate(booking.starts_at)}<small>to {formatDate(booking.ends_at)}</small></td><td><span className={`status ${booking.status}`}>{booking.status}</span></td><td>{booking.status === "confirmed" && <div className="actions"><button disabled={busy} onClick={() => updateBooking(booking.id, "completed")}>Complete</button><button className="danger" disabled={busy} onClick={() => updateBooking(booking.id, "cancelled")}>Cancel</button></div>}</td></tr>)}
            </tbody></table></div>
          </section>
        )}

        {!connectionError && tab === "equipment" && (
          <section className="panel full-panel">
            <div className="section-heading"><div><p className="eyebrow">Asset register</p><h2>Equipment inventory</h2></div><button className="primary small" onClick={() => { setEditingEquipment(null); setEquipmentOpen(true); }}>＋ Add equipment</button></div>
            <div className="asset-grid">{equipment.map((item) => <article className="asset-card" key={item.id}><div className="asset-card-top"><span className="asset-icon large">{item.category.slice(0, 1)}</span><span className={bookedIds.has(item.id) ? "status busy" : "status available"}>{bookedIds.has(item.id) ? "In use" : "Available"}</span></div><p className="eyebrow">{item.category} · {item.asset_tag}</p><h3>{item.name}</h3><p>{item.notes || "No notes added."}</p><div className="asset-meta"><span>⌖ {item.location}</span><span>Condition: {item.condition}</span></div><div className="card-actions"><button onClick={() => { setEditingEquipment(item); setEquipmentOpen(true); }}>Edit</button><button className="danger" onClick={() => deleteEquipment(item)}>Delete</button></div></article>)}</div>
          </section>
        )}
      </section>

      {bookingOpen && <div className="modal-backdrop" onMouseDown={() => setBookingOpen(false)}><div className="modal" onMouseDown={(event) => event.stopPropagation()}><button className="modal-close" onClick={() => setBookingOpen(false)}>×</button><p className="eyebrow">New reservation</p><h2>Book equipment</h2><p className="modal-copy">Choose an asset and time. Conflicting reservations are automatically blocked.</p><form onSubmit={createBooking} className="form-grid"><label className="wide">Equipment<select name="equipment_id" required defaultValue=""><option value="" disabled>Select equipment</option>{equipment.filter((item) => item.condition !== "Maintenance").map((item) => <option value={item.id} key={item.id}>{item.name} · {item.asset_tag}</option>)}</select></label><label>Starts<input name="starts_at" type="datetime-local" required defaultValue={dateTimeLocal(24)} /></label><label>Ends<input name="ends_at" type="datetime-local" required defaultValue={dateTimeLocal(27)} /></label><label>Your name<input name="requester_name" required placeholder="e.g. Maya Chen" /></label><label>Email<input name="requester_email" type="email" required placeholder="maya@university.edu" /></label><label className="wide">Event or class<input name="event_name" required placeholder="e.g. Design Showcase" /></label><label className="wide">Purpose<textarea name="purpose" required placeholder="How will the equipment be used?" rows={3} /></label><button className="primary wide" disabled={busy}>{busy ? "Checking availability…" : "Confirm booking"}</button></form></div></div>}

      {equipmentOpen && <div className="modal-backdrop" onMouseDown={() => setEquipmentOpen(false)}><div className="modal" onMouseDown={(event) => event.stopPropagation()}><button className="modal-close" onClick={() => setEquipmentOpen(false)}>×</button><p className="eyebrow">Asset register</p><h2>{editingEquipment ? "Edit equipment" : "Add equipment"}</h2><form onSubmit={saveEquipment} className="form-grid"><label className="wide">Equipment name<input name="name" required defaultValue={editingEquipment?.name} /></label><label>Category<input name="category" required defaultValue={editingEquipment?.category} /></label><label>Asset tag<input name="asset_tag" required defaultValue={editingEquipment?.asset_tag} /></label><label>Location<input name="location" required defaultValue={editingEquipment?.location} /></label><label>Condition<select name="condition" defaultValue={editingEquipment?.condition ?? "Good"}><option>Excellent</option><option>Good</option><option>Maintenance</option></select></label><label className="wide">Notes<textarea name="notes" rows={3} defaultValue={editingEquipment?.notes} /></label><button className="primary wide" disabled={busy}>{busy ? "Saving…" : "Save equipment"}</button></form></div></div>}
    </main>
  );
}
