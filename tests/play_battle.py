"""Drive a live fight using the tension readout, fish cue and keyboard."""
def land_fish(page):
    page.wait_for_selector('#scene[data-state="reeling"]', timeout=15000)
    page.evaluate("""() => new Promise((resolve, reject) => {
      const deadline = performance.now() + 90000;
      const scene = document.querySelector('#scene');
      const gauge = document.querySelector('#tensionBar');
      let down = false;
      function pull(held) {
        if (held === down) return;
        down = held;
        document.body.dispatchEvent(new KeyboardEvent(held ? 'keydown' : 'keyup',
          {code:'Space', key:' ', bubbles:true, cancelable:true}));
      }
      function frame() {
        const {state, move} = scene.dataset;
        if (state === 'caught') { pull(false); return resolve(); }
        if (state === 'escaped' || performance.now() > deadline) return reject(Error(state));
        if (state === 'reeling') {
          const tension = Number(gauge.getAttribute('aria-valuenow'));
          pull(move === 'dead' || !['warning','rush'].includes(move) && tension < (down ? 77 : 58));
        }
        requestAnimationFrame(frame);
      }
      frame();
    })""")
