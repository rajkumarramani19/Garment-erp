"use client";

import { useEffect, useRef, useState } from "react";
import { trackingIdsIn } from "@/lib/store/tracking-code";
import { Icon } from "./icons";

const AIM = "Hold the QR code or barcode inside the frame.";

/** The largest size worth reading; keeps older phones quick. */
function snapshot(source: CanvasImageSource, width: number, height: number, most: number): ImageData {
  const scale = Math.min(1, most / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const pen = canvas.getContext("2d", { willReadFrequently: true })!;
  pen.drawImage(source, 0, 0, canvas.width, canvas.height);
  return pen.getImageData(0, 0, canvas.width, canvas.height);
}

/**
 * Reads a courier's code with the camera, or from a photo where the live camera isn't allowed.
 * `onFound` returns a message when the ID can't be used, or null when it was filled in.
 */
export function CodeScanner({ title, onFound, onClose }: { title: string; onFound: (id: string) => string | null; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [camera, setCamera] = useState<"starting" | "on" | "off">("starting");
  const [message, setMessage] = useState("");
  const [choices, setChoices] = useState<string[]>([]);
  const [reading, setReading] = useState(false);
  const waiting = useRef(false);
  const found = useRef(onFound);
  useEffect(() => { found.current = onFound; waiting.current = choices.length > 0; });

  useEffect(() => { if (!box.current?.open) box.current?.showModal(); }, []);

  function accept(id: string) {
    const problem = found.current(id);
    if (!problem) navigator.vibrate?.(80);
    setMessage(problem ?? "");
    setChoices([]);
  }
  /** Fills in a single ID straight away; asks when a code holds none or several. */
  function handle(codes: string[]) {
    const ids = [...new Set(codes.flatMap(trackingIdsIn))];
    if (ids.length === 1) return accept(ids[0]);
    setMessage(ids.length ? "Which one is the tracking ID?" : "This doesn't look like a tracking ID. Use it anyway?");
    setChoices(ids.length ? ids : codes.map((c) => c.trim().slice(0, 60)));
  }
  const handler = useRef(handle);
  useEffect(() => { handler.current = handle; });

  useEffect(() => {
    let live = true;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout>;
    let before = "";
    let failures = 0;

    async function look() {
      const view = video.current;
      if (!live || !view) return;
      if (view.videoWidth && !waiting.current) {
        try {
          const { readCodes } = await import("@/lib/store/code-reader");
          const codes = await readCodes(snapshot(view, view.videoWidth, view.videoHeight, 1280));
          if (!live) return;
          failures = 0;
          // two looks must agree, so a blurred barcode is never filled in wrong
          const now = codes.join("\n");
          if (now && now === before) { before = ""; handler.current(codes); } else before = now;
        } catch {
          if (++failures === 3) setMessage("The code reader could not start. Check your internet, or type the tracking ID.");
        }
      }
      timer = setTimeout(look, 120);
    }
    async function start() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("no camera");
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
        if (!live || !video.current) return stream.getTracks().forEach((t) => t.stop());
        video.current.srcObject = stream;
        await video.current.play();
        if (!live) return;
        setCamera("on");
        void look();
      } catch {
        stream?.getTracks().forEach((t) => t.stop());
        if (live) setCamera("off");
      }
    }
    void start();
    return () => { live = false; clearTimeout(timer); stream?.getTracks().forEach((t) => t.stop()); };
  }, []);

  async function readPhoto(file: File | undefined) {
    if (!file) return;
    setReading(true);
    setChoices([]);
    setMessage("Reading the photo…");
    try {
      const { readCodes } = await import("@/lib/store/code-reader");
      const photo = await createImageBitmap(file);
      let codes: string[] = [];
      // small codes need the detail, blurred ones read better when shrunk
      for (const most of [2600, 1300]) if (!codes.length) codes = await readCodes(snapshot(photo, photo.width, photo.height, most));
      photo.close();
      if (codes.length) handle(codes);
      else setMessage("No code found in that photo. Go closer, keep the code flat and in good light, and try again.");
    } catch {
      setMessage("That photo could not be read. Try again, or type the tracking ID.");
    }
    setReading(false);
  }

  const text = message || (camera === "on" ? AIM : camera === "starting" ? "Starting the camera. If you're asked, choose Allow." : "The live camera isn't available here. Take a photo of the code instead.");
  return (
    <dialog ref={box} className="scanner" aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <h2 className="mb-3 font-semibold">{title}</h2>
      <div className="scanner-view" hidden={camera === "off"}>
        <video ref={video} playsInline muted aria-label="Camera view" />
        <span className="scanner-frame" aria-hidden="true" />
      </div>
      <p role="status" className="mt-3 text-sm font-medium">{text}</p>
      {choices.length > 0 && (
        <div className="mt-3 grid gap-2">
          {choices.map((c) => <button key={c} type="button" className="control !h-auto !whitespace-normal break-all !py-2" onClick={() => accept(c)}>{c}</button>)}
          <button type="button" className="control" onClick={() => { setChoices([]); setMessage(""); }}>Scan again</button>
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <label className={`control cursor-pointer ${camera === "off" ? "control-primary" : ""}`} aria-disabled={reading}>
          <Icon name="camera" />Take a photo
          <input type="file" accept="image/*" capture="environment" className="sr-only" disabled={reading} onChange={(e) => { void readPhoto(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        <button type="button" className="control" onClick={onClose}>Cancel</button>
      </div>
    </dialog>
  );
}
