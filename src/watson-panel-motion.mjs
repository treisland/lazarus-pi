const duration = {open:250, close:190};
const easing = 'cubic-bezier(.25,.8,.25,1)';

export function mountWatsonPanelMotion(panel, transcript) {
  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
  const reduced = () => motionPreference.matches || document.body.classList.contains('reduced');
  let slide, width, scrollFrame, readingPosition;
  let followBottom = false;

  const nearBottom = () => transcript.clientHeight > 0 &&
    transcript.scrollHeight - transcript.scrollTop - transcript.clientHeight < 64;
  const options = opening => ({duration: opening ? duration.open : duration.close, easing});

  function finishSlide() {
    slide?.cancel();
    slide = undefined;
    delete panel.dataset.watsonMotion;
    panel.inert = false;
  }

  function finishWidth() {
    width?.cancel();
    width = undefined;
    cancelAnimationFrame(scrollFrame);
  }

  function finish() {
    finishSlide();
    finishWidth();
  }

  function setOpen(open) {
    if (open === !panel.hidden) return;
    const animate = !reduced();
    const from = animate && slide ? getComputedStyle(panel).transform :
      open ? 'translateX(calc(100% + 16px))' : 'translateX(0)';
    if (!open && transcript.clientHeight > 0) readingPosition = {top: transcript.scrollTop, bottom: nearBottom()};
    finishSlide();
    panel.hidden = !open;
    if (open && readingPosition && transcript.clientHeight > 0) {
      transcript.scrollTop = readingPosition.bottom ? transcript.scrollHeight : readingPosition.top;
      readingPosition = undefined;
    }
    if (!animate) {
      if (!open) finishWidth();
      return;
    }
    if (!open) {
      panel.dataset.watsonMotion = 'closing';
      panel.inert = true;
    }
    const to = open ? 'translateX(0)' : 'translateX(calc(100% + 16px))';
    const animation = panel.animate([{transform:from}, {transform:to}], options(open));
    slide = animation;
    animation.onfinish = () => {
      if (slide !== animation) return;
      finishSlide();
      if (!open) finishWidth();
    };
  }

  function setWide(wide) {
    const from = panel.getBoundingClientRect().width;
    followBottom = nearBottom();
    finishWidth();
    panel.classList.toggle('gumshoe-wide', wide);
    const to = panel.getBoundingClientRect().width;
    if (reduced() || panel.hidden || from === to) {
      if (followBottom && !panel.hidden) transcript.scrollTop = transcript.scrollHeight;
      return;
    }
    const animation = panel.animate([{width:from+'px'}, {width:to+'px'}], options(wide));
    width = animation;
    const pinTranscript = () => {
      if (width !== animation || panel.hidden || !followBottom) return;
      transcript.scrollTop = transcript.scrollHeight;
      scrollFrame = requestAnimationFrame(pinTranscript);
    };
    scrollFrame = requestAnimationFrame(pinTranscript);
    animation.onfinish = () => {
      if (width !== animation) return;
      finishWidth();
      if (followBottom && !panel.hidden) transcript.scrollTop = transcript.scrollHeight;
    };
  }

  function honorMotionPreference() {
    if (reduced()) finish();
  }

  for (const event of ['wheel','pointerdown','keydown']) {
    transcript.addEventListener(event, () => { followBottom = false; }, {passive:true});
  }
  motionPreference.addEventListener('change', honorMotionPreference);
  new MutationObserver(honorMotionPreference).observe(document.body, {attributes:true, attributeFilter:['class']});
  window.addEventListener('resize', finish);

  return {setOpen, setWide, nearBottom, reset() { finish(); readingPosition = undefined; }};
}
