export class AudioRoom {
  context?: AudioContext;
  main?: GainNode;
  volume = 0;
  weather = 1;
  airFilter?: BiquadFilterNode;
  light(time: number) {
    this.weather = time;
    if (this.airFilter)
      this.airFilter.frequency.setTargetAtTime(
        time === 2 ? 2600 : 420,
        this.context!.currentTime,
        0.08,
      );
  }
  buffer?: AudioBuffer;
  setVolume(n: number) {
    this.volume = n;
    if (this.main)
      this.main.gain.setTargetAtTime(n / 100, this.context!.currentTime, 0.025);
  }
  unlock() {
    if (!window.AudioContext) return;
    if (this.context) {
      void this.context.resume();
      return;
    }
    const c = (this.context = new AudioContext()),
      out = (this.main = c.createGain());
    out.connect(c.destination);
    out.gain.value = this.volume / 100;
    const buffer = (this.buffer = c.createBuffer(
      1,
      c.sampleRate * 2,
      c.sampleRate,
    ));
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const air = c.createBufferSource(),
      filter = c.createBiquadFilter(),
      level = c.createGain();
    air.buffer = buffer;
    air.loop = true;
    filter.type = "lowpass";
    this.airFilter = filter;
    filter.frequency.value = this.weather === 2 ? 2600 : 420;
    level.gain.value = 0.043;
    air.connect(filter).connect(level).connect(out);
    air.start();
  }
  tap(type: "fire" | "wood" | "hit" | "fall" | "ui", pan = 0) {
    const c = this.context;
    if (!c || !this.main || !this.volume) return;
    let out: AudioNode = this.main;
    if (pan && c.createStereoPanner) {
      const stereo = c.createStereoPanner();
      stereo.pan.value = pan;
      stereo.connect(out);
      out = stereo;
    }
    const pulse = (
      freq: number,
      duration: number,
      gain: number,
      delay: number,
      noise = false,
    ) => {
      const source = noise ? c.createBufferSource() : c.createOscillator(),
        env = c.createGain(),
        start = c.currentTime + delay;
      if (source instanceof OscillatorNode) {
        source.frequency.value = freq;
        source.type = "sine";
        source.connect(env);
      } else {
        source.buffer = this.buffer!;
        const f = c.createBiquadFilter();
        f.type = "bandpass";
        f.frequency.value = freq;
        source.connect(f).connect(env);
      }
      env.gain.setValueAtTime(gain, start);
      env.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      env.connect(out);
      source.start(start);
      source.stop(start + duration);
    };
    if (type === "ui") {
      pulse(880, 0.044, 0.12, 0);
      return;
    }
    if (type === "fire") {
      pulse(310, 0.045, 0.5, 0);
      pulse(960, 0.45, 0.26, 0.01, true);
      for (let i = 0; i < 9; i++) pulse(410, 0.049, 0.03, i * 0.046);
    }
    if (type === "hit") {
      pulse(2780, 0.084, 0.47, 0);
      pulse(1380, 0.048, 0.29, 0.002);
      pulse(4200, 0.052, 0.33, 0, true);
    }
    if (type === "wood" || type === "fall") {
      pulse(182, 0.15, 0.43, 0);
      pulse(1200, 0.12, 0.25, 0, true);
      if (type === "fall") pulse(240, 0.083, 0.26, 0.18);
    }
  }
  close() {
    void this.context?.close();
  }
}
