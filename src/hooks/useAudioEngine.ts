"use client";

/**
 * useAudioEngine.ts
 *
 * Provides direct access to a Web Audio AnalyserNode so the caller's
 * render loop can sample frequency data on the SAME frame it draws,
 * with zero pipeline delay.
 *
 * DESIGN PRINCIPLE:
 *   No internal RAF. No smoothing. No React state updates in the hot path.
 *   The consumer calls `sample()` once per render frame to get raw [0,1]
 *   band values and do their own smoothing.
 *
 * Returns:
 *   active   — boolean React state (for UI only)
 *   start()  — async, requests mic + creates AudioContext
 *   stop()   — teardown
 *   sample() — call once per frame; returns raw AudioBands instantly
 */

import { useCallback, useEffect, useRef, useState } from "react";

export interface RawBands {
  bass:   number;  // [0,1]  40–250 Hz
  mid:    number;  // [0,1]  250–4000 Hz
  treble: number;  // [0,1]  4000–16000 Hz
}

export function useAudioEngine() {
  const [active, setActive] = useState(false);

  const analyserRef  = useRef<AnalyserNode | null>(null);
  const dataArrayRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const ctxRef       = useRef<AudioContext | null>(null);
  const sourceRef    = useRef<MediaStreamAudioSourceNode | null>(null);
  const streamRef    = useRef<MediaStream | null>(null);

  // Pre-computed bin ranges (set once after AudioContext is created)
  const binsRef = useRef<{
    bassLo: number; bassHi: number;
    midLo: number;  midHi: number;
    treLo: number;  treHi: number;
  } | null>(null);

  const stop = useCallback(() => {
    sourceRef.current?.disconnect();
    analyserRef.current?.disconnect();
    streamRef.current?.getTracks().forEach(t => t.stop());
    ctxRef.current?.close().catch(() => null);
    ctxRef.current    = null;
    analyserRef.current = null;
    dataArrayRef.current = null;
    sourceRef.current = null;
    streamRef.current = null;
    binsRef.current   = null;
    setActive(false);
  }, []);

  const start = useCallback(async () => {
    if (ctxRef.current) return;

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
    } catch {
      console.warn("[useAudioEngine] Mic access denied.");
      return;
    }
    streamRef.current = stream;

    const ctx = new AudioContext();
    if (ctx.state === "suspended") await ctx.resume();

    const analyser = ctx.createAnalyser();
    analyser.fftSize               = 2048;
    // ZERO built-in smoothing — we apply our own per-variable smoothing
    // in the render loop so attack/release is tunable per effect.
    analyser.smoothingTimeConstant = 0.0;
    analyser.minDecibels           = -85;
    analyser.maxDecibels           = -5;

    const source = ctx.createMediaStreamSource(stream);
    source.connect(analyser);

    ctxRef.current       = ctx;
    analyserRef.current  = analyser;
    sourceRef.current    = source;

    const freqBinCount   = analyser.frequencyBinCount; // 1024
    dataArrayRef.current = new Uint8Array(new ArrayBuffer(freqBinCount));

    const sr = ctx.sampleRate;
    const hzToBin = (hz: number) =>
      Math.min(Math.round((hz / (sr / 2)) * freqBinCount), freqBinCount - 1);

    binsRef.current = {
      bassLo: hzToBin(40),   bassHi: hzToBin(250),
      midLo:  hzToBin(250),  midHi:  hzToBin(4000),
      treLo:  hzToBin(4000), treHi:  hzToBin(14000),
    };

    setActive(true);
  }, []);

  /**
   * Call ONCE per render frame (inside requestAnimationFrame callback).
   * Reads the analyser buffer and returns normalised [0,1] band energies.
   * Returns zeros when mic is not active.
   */
  const sample = useCallback((): RawBands => {
    const analyser = analyserRef.current;
    const data     = dataArrayRef.current;
    const bins     = binsRef.current;
    if (!analyser || !data || !bins) return { bass: 0, mid: 0, treble: 0 };

    analyser.getByteFrequencyData(data);

    const avg = (lo: number, hi: number) => {
      let s = 0;
      for (let i = lo; i <= hi; i++) s += data[i];
      return s / ((hi - lo + 1) * 255);
    };

    return {
      bass:   avg(bins.bassLo, bins.bassHi),
      mid:    avg(bins.midLo,  bins.midHi),
      treble: avg(bins.treLo,  bins.treHi),
    };
  }, []);

  useEffect(() => () => stop(), [stop]);

  return { active, start, stop, sample };
}
