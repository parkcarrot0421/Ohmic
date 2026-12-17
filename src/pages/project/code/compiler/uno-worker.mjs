import { UNO_CLOCK, UnoRuntime } from './uno.mjs';

let runtime, clock = 0, target = 0, serial = [];
const serialDecoder = new TextDecoder();

function previewTick() {
  try {
    const now = performance.now();
    target = Math.min(runtime.cpu.cycles + 500000, target + Math.min(now - clock, 35) * UNO_CLOCK / 1000);
    clock = now;
    runtime.runUntil(target);
    const text = serialDecoder.decode(Uint8Array.from(serial), { stream: true });
    serial = [];
    postMessage({ pins: runtime.outputs(), servo: runtime.servo, serial: text });
    setTimeout(previewTick, 16);
  } catch (error) {
    postMessage({ phase: 'execute', error: error.message, address: runtime.cpu.pc * 2 });
  }
}

self.onmessage = ({ data }) => {
  if (runtime) {
    if (data.inputs) runtime.setInputs(data.inputs);
    return;
  }
  try {
    runtime = new UnoRuntime(data.hex, byte => { if (serial.length < 4096) serial.push(byte); });
    runtime.setInputs(data.inputs || {});
    clock = performance.now();
    postMessage({ ready: true });
    previewTick();
  } catch (error) {
    postMessage({ phase: 'load', error: error.message });
  }
};
