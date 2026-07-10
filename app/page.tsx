import { createClient } from "@/lib/supabase/server";
import { EquipmentBookingApp } from "./equipment-booking-app";

export const dynamic = "force-dynamic";

export default async function Home() {
  const supabase = await createClient();
  const [{ data: equipment, error: equipmentError }, { data: bookings, error: bookingsError }] =
    await Promise.all([
      supabase.from("equipment").select("*").order("name"),
      supabase
        .from("bookings")
        .select("*, equipment(*)")
        .order("starts_at", { ascending: true }),
    ]);

  return (
    <EquipmentBookingApp
      initialEquipment={equipment ?? []}
      initialBookings={bookings ?? []}
      connectionError={equipmentError?.message ?? bookingsError?.message ?? null}
    />
  );
}
