"use client";

import { useState } from "react";

/** Latitude/longitude inputs that can be filled from the phone standing at the location. */
export function LocationFields() {
  const [position, setPosition] = useState({ latitude: "", longitude: "" });
  const [note, setNote] = useState("");

  function locate() {
    if (!navigator.geolocation) return setNote("This browser does not support GPS.");
    setNote("Finding your location...");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setPosition({ latitude: coords.latitude.toFixed(6), longitude: coords.longitude.toFixed(6) });
        setNote(`Accurate to about ${Math.round(coords.accuracy)} m.`);
      },
      () => setNote("Could not get your location. Allow location access and try again."),
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 0 }
    );
  }

  return (
    <>
      {(["latitude", "longitude"] as const).map((key) => (
        <div key={key}>
          <label className="label capitalize" htmlFor={key}>
            {key}
          </label>
          <input
            className="input"
            id={key}
            name={key}
            type="number"
            step="any"
            required
            value={position[key]}
            onChange={(e) => setPosition({ ...position, [key]: e.target.value })}
          />
        </div>
      ))}
      <div className="flex items-center gap-3 sm:col-span-2">
        <button type="button" className="btn-secondary" onClick={locate}>
          Use where I am now
        </button>
        <span role="status" className="text-sm text-slate-500">
          {note}
        </span>
      </div>
    </>
  );
}
