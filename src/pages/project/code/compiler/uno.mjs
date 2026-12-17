import { CPU } from '../../../../vendor/avr8js/cpu/cpu.mjs';
import { avrInstruction } from '../../../../vendor/avr8js/cpu/instruction.mjs';
import { AVRIOPort, PinState, portBConfig, portCConfig, portDConfig } from '../../../../vendor/avr8js/peripherals/gpio.mjs';
import { AVRTimer, timer0Config, timer1Config, timer2Config } from '../../../../vendor/avr8js/peripherals/timer.mjs';
import { AVRADC, adcConfig } from '../../../../vendor/avr8js/peripherals/adc.mjs';
import { AVRUSART, usart0Config } from '../../../../vendor/avr8js/peripherals/usart.mjs';

export const UNO_CLOCK = 16_000_000;
const FLASH_BYTES = 32 * 1024;
const SRAM_BYTES = 2 * 1024;
const PWM_PINS = new Set([3, 5, 6, 9, 10, 11]);

export function loadIntelHex(hex) {
  const flash = new Uint8Array(FLASH_BYTES).fill(0xff);
  let offset = 0, hasData = false, ended = false;
  for (const line of hex.trim().split(/\r?\n/)) {
    if (ended || !/^:(?:[\da-f]{2}){5,}$/i.test(line)) throw Error('펌웨어의 HEX 형식이 올바르지 않아요.');
    const bytes = line.slice(1).match(/../g).map(byte => parseInt(byte, 16));
    const [length, hi, lo, type] = bytes, address = hi * 256 + lo;
    if (length + 5 !== bytes.length || (bytes.reduce((sum, byte) => sum + byte, 0) & 255)) {
      throw Error('펌웨어의 HEX 데이터가 손상됐어요.');
    }
    const data = bytes.slice(4, -1);
    if (type === 0) {
      const start = offset + address;
      if (start + length > flash.length) throw Error('펌웨어가 Arduino Uno의 플래시 범위를 넘었어요.');
      flash.set(data, start);
      hasData ||= length > 0;
    } else if (type === 1 && length === 0 && address === 0) {
      ended = true;
    } else if ((type === 2 || type === 4) && length === 2 && address === 0) {
      offset = (data[0] * 256 + data[1]) * (type === 2 ? 16 : 65536);
    } else if ((type !== 3 && type !== 5) || length !== 4 || address !== 0) {
      throw Error('펌웨어에 지원하지 않는 HEX 레코드가 있어요.');
    }
  }
  if (!hasData || !ended) throw Error('펌웨어가 비었거나 끝까지 읽히지 않았어요.');
  return new Uint16Array(flash.buffer);
}

export class UnoRuntime {
  constructor(hex, onSerial = () => {}) {
    this.cpu = new CPU(loadIntelHex(hex), SRAM_BYTES);
    const cpu = this.cpu;
    this.ports = [
      { gpio: new AVRIOPort(cpu, portDConfig), first: 0, count: 8 },
      { gpio: new AVRIOPort(cpu, portBConfig), first: 8, count: 6 },
      { gpio: new AVRIOPort(cpu, portCConfig), first: 14, count: 6 },
    ];
    for (const config of [timer0Config, timer1Config, timer2Config]) new AVRTimer(cpu, config);
    this.adc = new AVRADC(cpu, adcConfig);
    const serial = new AVRUSART(cpu, usart0Config, UNO_CLOCK);
    serial.onByteTransmit = onSerial;
    this.highCycles = new Float64Array(20);
    this.lastChange = new Float64Array(20);
    this.lastSample = 0;
    this.rise = new Float64Array(20); this.period = new Float64Array(20); this.servo = {};   // 서보 펄스: 20ms 간격의 0.5~2.5ms 신호
    this.ports.forEach(({ gpio, first, count }) => gpio.addListener((value, previous) => {
      const changed = value ^ previous;
      for (let bit = 0; bit < count; bit++) {
        const pin = first + bit, mask = 1 << bit;
        if ((changed & mask) === 0) continue;
        if (previous & mask) {
          const us = (cpu.cycles - this.rise[pin]) / (UNO_CLOCK / 1e6);
          if (this.period[pin] > UNO_CLOCK * .015 && us >= 500 && us <= 2500) this.servo[pin] = Math.round(us);
        } else { this.period[pin] = cpu.cycles - this.rise[pin]; this.rise[pin] = cpu.cycles; }
        if (!PWM_PINS.has(pin)) continue;
        if (previous & mask) this.highCycles[pin] += cpu.cycles - this.lastChange[pin];
        this.lastChange[pin] = cpu.cycles;
      }
    }));
  }

  setInputs(inputs) {
    for (const [key, raw] of Object.entries(inputs)) {
      const pin = Number(key);
      if (!Number.isInteger(pin) || pin < 0 || pin > 19 || !Number.isFinite(raw)) continue;
      const port = this.ports.find(({ first, count }) => pin >= first && pin < first + count);
      port.gpio.setPin(pin - port.first, raw > (pin >= 14 ? 511 : 0));
      if (pin >= 14) this.adc.channelValues[pin - 14] = 5 * Math.min(1023, Math.max(0, raw)) / 1023;
    }
  }

  runUntil(cycles) {
    const cpu = this.cpu;
    while (cpu.cycles < cycles) {
      const pc = cpu.pc, instruction = cpu.progMem[pc];
      if (instruction === 0x9598) throw Error('펌웨어가 BREAK 명령에 도달했어요.');
      if (instruction === undefined || instruction === 0xffff) throw Error('명령어가 없는 플래시 주소로 이동했어요.');
      avrInstruction(cpu);
      cpu.tick();
    }
  }

  outputs() {
    const cycle = this.cpu.cycles, elapsed = Math.max(1, cycle - this.lastSample);
    const levels = {};
    for (const { gpio, first, count } of this.ports) {
      for (let bit = 0; bit < count; bit++) {
        const pin = first + bit, high = gpio.pinState(bit) === PinState.High;
        if (PWM_PINS.has(pin)) {
          if (high) this.highCycles[pin] += cycle - this.lastChange[pin];
          levels[pin] = Math.min(1, this.highCycles[pin] / elapsed);
          this.highCycles[pin] = 0;
          this.lastChange[pin] = cycle;
        } else {
          levels[pin] = high ? 1 : 0;
        }
      }
    }
    this.lastSample = cycle;
    return levels;
  }
}
