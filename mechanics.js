window.levelMechanics = Object.freeze({
  match: {
    blockerLit(time, index) {
      return .5 + Math.sin(time * 5 + index) * .5 > .55;
    }
  },
  cad: {
    targets: [.28, .52, .76],
    needle(time) {
      return (Math.sin(time * 1.65) + 1) / 2;
    }
  },
  signal: {
    peakThreshold: .84,
    pulse(time) {
      return (Math.sin(time * 2.3 - Math.PI / 2) + 1) / 2;
    },
    sample(marker, time) {
      const pulse = this.pulse(time);
      const bonus = pulse > this.peakThreshold ? 12 : pulse > .65 ? 7 : 0;
      return {
        value: [-60, -49, -56][marker] + bonus,
        peak: bonus === 12,
        close: bonus === 7
      };
    }
  }
});