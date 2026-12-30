"use client";

import { clientPage } from "@/components/client-page";
import { Notice } from "@/components/notice";
import Link from "next/link";
import { LocationFields } from "@/components/location-fields";
import { createClient } from "@/lib/supabase/client";
import { getAttendanceSettings } from "@/lib/attendance-data";
import { CHECKIN_MODES } from "@/lib/checkin";
import { addLocation, deleteLocation, saveCheckinMode } from "./actions";
import { submit } from "@/lib/page-store";

export default clientPage(async () => {
  const supabase = createClient();
  const [settings, { data: locations, error }] = await Promise.all([
    getAttendanceSettings(),
    supabase.from("work_locations").select("*").order("name"),
  ]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">GPS & QR check-in</h1>
        <p className="text-sm text-slate-500">
          Staff check in at{" "}
          <Link href="/checkin" className="text-brand-600 hover:underline">
            /checkin
          </Link>{" "}
          on their phones.
        </p>
      </div>
      <Notice />

      <form key={settings.checkin_mode} onSubmit={submit(saveCheckinMode)} className="card flex flex-wrap items-end gap-3">
        <div>
          <label className="label" htmlFor="checkin_mode">
            How staff check in
          </label>
          <select className="input" id="checkin_mode" name="checkin_mode" defaultValue={settings.checkin_mode}>
            {CHECKIN_MODES.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="btn-primary">
          Save
        </button>
      </form>

      <section className="space-y-3">
        <h2 className="font-medium">Work locations</h2>
        {error && <p className="text-sm text-red-600">{error.message}</p>}
        <form key={locations?.length} onSubmit={submit(addLocation)} className="card grid grid-cols-1 gap-3 sm:grid-cols-4">
          <div>
            <label className="label" htmlFor="name">
              Name
            </label>
            <input className="input" id="name" name="name" placeholder="Main gate" required />
          </div>
          <div>
            <label className="label" htmlFor="radius_m">
              Allowed distance (10 to 50 m)
            </label>
            <input className="input" id="radius_m" name="radius_m" type="number" min={10} max={50} defaultValue={50} required />
          </div>
          <LocationFields />
          <div className="sm:col-span-4">
            <button type="submit" className="btn-primary">
              Add location
            </button>
          </div>
        </form>

        <div className="card overflow-x-auto p-0">
          <table className="table-base">
            <thead>
              <tr>
                <th>Name</th>
                <th>Position</th>
                <th>Allowed distance</th>
                <th>QR code</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {locations?.map((l) => (
                <tr key={l.id}>
                  <td>{l.name}</td>
                  <td>
                    {l.latitude}, {l.longitude}
                  </td>
                  <td>{l.radius_m} m</td>
                  <td>
                    <Link href={`/attendance/check-in/qr?id=${l.id}`} className="text-brand-600 hover:underline">
                      Open and print
                    </Link>
                  </td>
                  <td>
                    <form onSubmit={submit(() => deleteLocation(l.id))}>
                      <button type="submit" className="btn-secondary">
                        Remove
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
              {locations?.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-4 text-center text-slate-400">
                    Add your factory here. Staff can&apos;t check in until you do.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
});
