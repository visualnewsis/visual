'use strict';

const places = [...document.querySelectorAll('[data-place]')];
const placePanels = places.map(button => document.getElementById(button.dataset.place));

function selectPlace(id) {
  places.forEach((button, index) => {
    const active = button.dataset.place === id;
    const panel = placePanels[index];
    const wasHidden = panel.hidden;
    panel.hidden = !active;
    button.setAttribute('aria-pressed', String(active));
    panel.classList.toggle('active-photo', active && wasHidden);
  });
}

function selectLinkedPlace() {
  const panel = placePanels.find(item => '#' + item.id === location.hash);
  if (!panel) return false;
  selectPlace(panel.id);
  requestAnimationFrame(() => panel.scrollIntoView({behavior:'instant'}));
  return true;
}

if (places.length) {
  document.querySelector('.vote-places').hidden = false;
  if (!selectLinkedPlace()) selectPlace(places[0].dataset.place);
  places.forEach(button => button.addEventListener('click', () => selectPlace(button.dataset.place)));
  addEventListener('hashchange', selectLinkedPlace);
}

const zoomButton = document.querySelector('[data-zoom]');
const zoomDialog = document.querySelector('.zoom-dialog');
if (zoomButton && typeof zoomDialog?.showModal === 'function') {
  zoomButton.hidden = false;
  zoomButton.addEventListener('click', () => zoomDialog.showModal());
  zoomDialog.addEventListener('close', () => zoomButton.focus({preventScroll:true}));
}

const video = document.querySelector('[data-video]');
const playButton = video?.querySelector('[data-play]');
if (playButton) {
  playButton.hidden = false;
  video.querySelector('.video-cover').hidden = false;
  playButton.addEventListener('click', () => {
    const frame = document.createElement('iframe');
    frame.title = 'TV뉴시스 전학선 교수 인터뷰';
    frame.src = 'https://www.youtube-nocookie.com/embed/' + video.dataset.video + '?autoplay=1&playsinline=1';
    frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    frame.allowFullscreen = true;
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    video.replaceChildren(frame);
    frame.focus();
  }, {once:true});
}

const timeline = document.querySelector('.timeline');
const track = timeline?.querySelector('.timeline-inner');
const chapterLinks = track ? [...track.querySelectorAll('a')] : [];
const chapters = chapterLinks.map(link => document.getElementById(link.hash.slice(1)));
const sequence = document.querySelector('.sequence');
let lastChapter = -1;
let queued = false;

function updateTimeline() {
  queued = false;
  const edge = Math.min(timeline.getBoundingClientRect().bottom, innerHeight * .35) + 55;
  let current = -1;
  chapters.forEach((chapter, index) => {
    if (chapter.getBoundingClientRect().top <= edge) current = index;
  });
  if (current !== lastChapter) {
    if (lastChapter >= 0) chapterLinks[lastChapter].removeAttribute('aria-current');
    const link = chapterLinks[current];
    link?.setAttribute('aria-current', 'location');
    if (link && track.scrollWidth > track.clientWidth) {
      const delta = link.getBoundingClientRect().left - track.getBoundingClientRect().left;
      track.scrollLeft += delta - (track.clientWidth - link.offsetWidth) / 2;
    }
    lastChapter = current;
  }
  const rect = sequence.getBoundingClientRect();
  const progress = Math.min(1, Math.max(0, (edge - rect.top) / Math.max(1, rect.height - innerHeight / 2)));
  timeline.style.setProperty('--progress', progress);
}

function scheduleTimeline() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(updateTimeline);
}

if (chapters.length) {
  addEventListener('scroll', scheduleTimeline, {passive:true});
  addEventListener('resize', scheduleTimeline);
  scheduleTimeline();
}

function initOpeningScenes() {
  const opening = document.querySelector('.opening');
  const pin = opening.querySelector('.opening-pin');
  const frame = opening.querySelector('.field-image');
  const cursorLight = frame.querySelector('.beam-cursor');
  let lastX, lastY;
  function showSceneLight() {
    frame.classList.remove('tracking');
  }
  function lightAt(event) {
    const rect = frame.getBoundingClientRect();
    cursorLight.setAttribute('cx', (event.clientX - rect.left) / rect.width * 600);
    cursorLight.setAttribute('cy', (event.clientY - rect.top) / rect.height * 400);
    frame.classList.add('tracking');
  }
  frame.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch') return;
    if (event.isPrimary) lightAt(event);
    else showSceneLight();
  }, {passive:true});
  frame.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
    if (event.clientX === lastX && event.clientY === lastY) return;
    lastX = event.clientX;
    lastY = event.clientY;
    lightAt(event);
  });
  frame.addEventListener('pointerleave', event => {
    // A tap ends with pointerleave too. Keep its light until the next tap or scroll.
    if (event.pointerType === 'touch') return;
    lastX = lastY = undefined;
    showSceneLight();
  });
  frame.addEventListener('pointercancel', showSceneLight);

  const choices = [...opening.querySelectorAll('[data-focus]')];
  const guide = opening.querySelector('.field-guide');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (!reduced.matches && 'IntersectionObserver' in window) {
    opening.classList.add('awaiting-photo');
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio < .35) return;
      observer.disconnect();
      opening.classList.replace('awaiting-photo', 'photo-in-view');
    }, {threshold: .35});
    observer.observe(frame);
  }
  let chosen = null;
  const focusNote = opening.querySelector('.field-note');
  const notes = ['시민들이 경찰을 향해 휴대전화를 들고 있다.', '형광색 제복을 입은 경찰들이 정문 앞에 서 있다.', '경찰 양쪽에 사람들이 모여 있다.'];
  let lastStage = -1;
  let previousScrollStage;
  let pending = false;

  function draw() {
    pending = false;
    const distance = opening.offsetHeight - pin.offsetHeight;
    const header = document.querySelector('.vnh-header')?.offsetHeight || 64;
    const position = distance > 1 ? (header - opening.getBoundingClientRect().top) / distance : 0;
    const p = Math.min(1, Math.max(0, position));
    const scrollStage = reduced.matches || distance < 2 ? 0 : p < .34 ? 0 : p < .72 ? 1 : 2;
    if (previousScrollStage !== scrollStage) chosen = null;
    previousScrollStage = scrollStage;
    const stage = chosen ?? scrollStage;
    if (stage !== lastStage) {
      frame.dataset.spot = stage;
      focusNote.querySelector('.focus-count').textContent = '0' + (stage + 1) + ' / 03';
      focusNote.querySelector('.focus-copy').textContent = notes[stage];
      choices.forEach((button, index) => button.setAttribute('aria-pressed', String(index === stage)));
      lastStage = stage;
    }
    guide.lastChild.textContent = reduced.matches || distance < 2 ? ' 버튼으로 비춰 보기' : ' 스크롤해 사진 비춰 보기';
  }
  function queueDraw() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(draw);
  }
  opening.classList.add('lit');
  guide.hidden = focusNote.hidden = false;
  opening.querySelector('.field-controls').hidden = false;
  choices.forEach((button, i) => button.addEventListener('click', () => {
    showSceneLight();
    chosen = i;
    draw();
  }));
  addEventListener('scroll', () => {
    showSceneLight();
    queueDraw();
  }, {passive:true});
  addEventListener('resize', queueDraw);
  reduced.addEventListener('change', queueDraw);
  draw();
}

function initVoteCount() {
  const graphic = document.querySelector('.count-graphic');
  const board = graphic.querySelector('.dot-board');
  const group = document.querySelector('.count-controls');
  const buttons = [...group.querySelectorAll('button')];
  const dots = Array.from({length:300}, (_, i) => {
    const dot = document.createElement('i');
    dot.style.setProperty('--delay', Math.floor(i % 30 / 5) * 20 + 'ms');
    return dot;
  });
  board.append(...dots);
  function select(count) {
    document.querySelector('.count-value b').textContent = count;
    document.querySelector('.count-value span').textContent = count === 151 ? '표 필요' : '표 찬성';
    document.querySelector('.count-description').textContent = count === 151 ? '재적 300명의 과반은 151명이다.' : '재석 190명 전원이 찬성했다.';
    buttons.forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.count) === count)));
    dots.forEach((dot,i) => dot.classList.toggle('on', i < count));
  }
  buttons.forEach(button => button.addEventListener('click', () => select(Number(button.dataset.count))));
  graphic.hidden = group.hidden = false;
  select(190);
}

function initDayCompare() {
  const frame = document.querySelector('.compare-window');
  const range = frame.querySelector('input');
  frame.classList.add('comparing');
  range.hidden = frame.querySelector('.compare-line').hidden = document.querySelector('.compare-hint').hidden = false;
  function update() {
    frame.style.setProperty('--after', range.value + '%');
    range.setAttribute('aria-valuetext', '오후 사진 ' + range.value + '퍼센트');
  }
  range.addEventListener('input', update);
  update();
}

initOpeningScenes();
initVoteCount();
initDayCompare();

function initDeclarationFilm(stage) {
  const film = stage.querySelector('video');
  const controls = stage.querySelector('.passage-player');
  const playButton = controls.querySelector('[data-film-play]');
  const soundButton = controls.querySelector('[data-film-sound]');
  const status = stage.querySelector('.film-status');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  // Source excerpt: 19:21.59–19:38.60, including the chamber after the gavel.
  let autoAttempted = false;
  let wanted = false;
  let triedLoad = false;
  let failed = false;
  controls.hidden = false;

  function setMuted(muted) {
    film.muted = muted;
    soundButton.setAttribute('aria-pressed', String(!muted));
    soundButton.textContent = muted ? '현장음 켜기' : '현장음 끄기';
  }
  setMuted(false);

  function sceneOnScreen() {
    const rect = stage.getBoundingClientRect();
    return !stage.inert && !document.hidden && rect.bottom > 0 && rect.top < innerHeight &&
      rect.right > 0 && rect.left < innerWidth;
  }

  async function playExcerpt() {
    if (!wanted || !sceneOnScreen()) return;
    try {
      await film.play();
    } catch (error) {
      if (!wanted || !sceneOnScreen() || error.name !== 'NotAllowedError') return;
      if (!film.muted) {
        setMuted(true);
        try {
          await film.play();
          return;
        } catch {
          // The browser may also require a gesture for muted video.
        }
      }
      playButton.textContent = '영상 재생';
    }
  }

  function unavailable() {
    failed = true;
    film.pause();
    controls.hidden = true;
    status.textContent = '국회방송 원본 링크에서 영상을 볼 수 있습니다.';
  }

  function loadFilm() {
    if (triedLoad) return;
    triedLoad = true;
    film.preload = 'auto';
    film.src = film.dataset.src;
    film.load();
  }

  // Prepare the excerpt as the reader approaches the chamber, without starting it.
  if (!navigator.connection?.saveData && !motion.matches) {
    const approach = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      approach.disconnect();
      loadFilm();
    }, {rootMargin: '100% 0px'});
    approach.observe(stage.closest('.passage'));
  }

  film.addEventListener('playing', () => {
    if (!wanted || !sceneOnScreen()) {
      film.pause();
      return;
    }
    playButton.textContent = '일시 정지';
  });
  film.addEventListener('pause', () => { playButton.textContent = film.ended ? '다시 재생' : '영상 재생'; });
  film.addEventListener('ended', () => {
    wanted = false;
    playButton.textContent = '다시 재생';
  });
  film.addEventListener('error', () => { if (!failed) unavailable(); });
  playButton.addEventListener('click', () => {
    autoAttempted = true;
    wanted = film.paused;
    if (!wanted) return film.pause();
    loadFilm();
    playExcerpt();
  });
  soundButton.addEventListener('click', () => {
    setMuted(!film.muted);
  });
  let readyForAutoplay = false;
  function syncPlayback() {
    if (!sceneOnScreen()) {
      wanted = false;
      film.pause();
    } else if (readyForAutoplay && !autoAttempted && !motion.matches && !navigator.connection?.saveData) {
      autoAttempted = true;
      wanted = true;
      loadFilm();
      playExcerpt();
    }
  }
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.target === film) readyForAutoplay = entry.isIntersecting && entry.intersectionRatio >= .55;
    }
    syncPlayback();
  }, {threshold: [0, .55]});
  observer.observe(film);
  observer.observe(stage);
  document.addEventListener('visibilitychange', syncPlayback);

  function replay() {
    if (failed) return;
    wanted = true;
    loadFilm();
    if (film.currentTime) film.currentTime = 0;
    autoAttempted = true;
    playExcerpt();
  }
  return {replay, syncPlayback};
}

function initChamberPassage() {
  const section = document.getElementById('inside');
  const stage = section.querySelector('.passage-stage');
  const frames = [...stage.querySelectorAll('.passage-frame')];
  const navigation = stage.querySelector('.passage-nav');
  const choices = [...navigation.querySelectorAll('button')];
  const count = navigation.querySelector('.scene-count');
  const filmFrame = stage.querySelector('[data-declaration-player]');
  const player = initDeclarationFilm(filmFrame);
  // The extra stage-height at the end keeps the film in place after the slide finishes.
  function slideDistance() {
    return Math.max(1, section.offsetHeight - 2 * stage.offsetHeight);
  }
  frames.forEach((frame, i) => frame.style.setProperty('--scene', i));
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let selected = -1;
  let pending = false;
  function update() {
    pending = false;
    const pinned = !motion.matches && innerHeight >= 640;
    section.classList.toggle('pinned', pinned);
    navigation.hidden = !pinned;
    const top = section.getBoundingClientRect().top;
    const inset = parseFloat(getComputedStyle(stage).top) || 0;
    const travel = slideDistance();
    const position = Math.min(2, Math.max(0, (inset - top) / travel * 3 - .5));
    if (pinned) stage.style.setProperty('--position', position);
    const index = pinned ? Math.round(position) : -1;
    if (index !== selected || !section.dataset.initialized) {
      selected = index;
      if (pinned) count.textContent = (index + 1) + ' / ' + frames.length;
      section.dataset.initialized = 'true';
      frames.forEach((item, i) => {
        item.inert = pinned && index !== i;
        item.classList.toggle('current', index === i);
        choices[i].setAttribute('aria-pressed', String(index === i));
      });
      player.syncPlayback();
    }
  }
  function queue() {
    if (!pending) { pending = true; requestAnimationFrame(update); }
  }
  function showScene(i) {
    const inset = parseFloat(getComputedStyle(stage).top) || 0;
    const distance = slideDistance();
    scrollTo({top:scrollY + section.getBoundingClientRect().top - inset + distance * (i + .5) / 3,behavior:'instant'});
    update();
  }
  choices.forEach((button, i) => button.addEventListener('click', () => showScene(i)));
  document.querySelector('[data-return-to-film]').addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (section.classList.contains('pinned')) showScene(frames.indexOf(filmFrame));
    else filmFrame.scrollIntoView({block:'center', behavior:'instant'});
    filmFrame.querySelector('[data-film-play]').focus({preventScroll:true});
    player.replay();
  });
  addEventListener('scroll',queue,{passive:true});
  addEventListener('resize',queue);
  motion.addEventListener('change',update);
  update();
}
initChamberPassage();

function initStreetGallery() {
  const strip = document.querySelector('.street-strip');
  const controls = document.querySelector('.gallery-controls');
  const [previous, next] = controls.querySelectorAll('button');
  const frames = [...strip.children];
  const status = controls.querySelector('output');
  let current = 0;
  function left(frame) { return frame.offsetLeft - frames[0].offsetLeft; }
  function update() {
    current = frames.reduce((best, frame, i) =>
      Math.abs(left(frame) - strip.scrollLeft) < Math.abs(left(frames[best]) - strip.scrollLeft) ? i : best, 0);
    previous.disabled = current === 0;
    next.disabled = current === frames.length - 1;
    status.value = (current + 1) + ' / ' + frames.length;
  }
  function move(index) {
    const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
    strip.scrollTo({left:left(frames[index]), behavior});
  }
  previous.addEventListener('click', () => move(Math.max(0, current - 1)));
  next.addEventListener('click', () => move(Math.min(frames.length - 1, current + 1)));
  strip.addEventListener('scroll', update, {passive:true});
  addEventListener('resize', update);
  controls.hidden = false;
  update();
}

function initPhotoReader() {
  const reader = document.querySelector('.photo-reader');
  if (typeof reader.showModal !== 'function') return;
  const pane = reader.querySelector('.reader-pane');
  const img = pane.querySelector('img');
  const scale = reader.querySelector('[data-scale]');
  const status = reader.querySelector('.reader-status');
  let trigger;
  let generation = 0;

  async function toggleScale(x = .5, y = .5) {
    if (pane.classList.contains('actual')) {
      pane.classList.remove('actual');
      scale.setAttribute('aria-pressed', 'false');
      scale.textContent = '실제 크기';
      return;
    }
    const request = ++generation;
    scale.disabled = true;
    status.textContent = '원본을 여는 중';
    const original = new Image();
    original.src = trigger.href;
    try {
      await original.decode();
      if (request !== generation) return;
      img.src = original.src;
      await img.decode();
      if (request !== generation) return;
      pane.classList.add('actual');
      scale.setAttribute('aria-pressed', 'true');
      scale.textContent = '전체 보기';
      pane.scrollTo(original.naturalWidth * x - pane.clientWidth / 2, original.naturalHeight * y - pane.clientHeight / 2);
      status.textContent = '';
    } catch {
      if (request === generation) status.textContent = '원본을 열지 못했습니다. 다시 시도해 주세요.';
    } finally {
      if (request === generation) scale.disabled = false;
    }
  }
  scale.addEventListener('click', () => toggleScale());
  img.addEventListener('click', event => {
    if (scale.disabled || !img.naturalWidth) return;
    const ratio = Math.min(pane.clientWidth / img.naturalWidth, pane.clientHeight / img.naturalHeight);
    const w = img.naturalWidth * ratio, h = img.naturalHeight * ratio;
    toggleScale((event.offsetX - (pane.clientWidth - w) / 2) / w, (event.offsetY - (pane.clientHeight - h) / 2) / h);
  });
  document.querySelectorAll('.report-image').forEach(link => link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    trigger = link;
    const photo = link.querySelector('img');
    img.alt = photo.alt;
    img.src = photo.currentSrc || photo.src;
    reader.querySelector('strong').textContent = link.closest('figure').querySelector('cite').textContent;
    pane.classList.remove('actual');
    scale.setAttribute('aria-pressed', 'false');
    scale.disabled = false;
    scale.textContent = '실제 크기';
    status.textContent = '';
    reader.showModal();
  }));
  reader.addEventListener('close', () => {
    generation++;
    img.removeAttribute('src');
    trigger?.focus({preventScroll:true});
  });
}
initStreetGallery();
initPhotoReader();

function initStoreroom() {
  const desk = document.getElementById('storeroom');
  const photos = [...desk.querySelectorAll('figure')];
  const choices = desk.querySelector('.trace-choices');
  const tools = desk.querySelector('.trace-tools');
  const magnify = tools.querySelector('button');
  const hint = tools.querySelector('span');
  let current = 0;
  let x = .5;
  let y = .5;

  function focusAt(photo, nextX, nextY) {
    x = Math.max(0, Math.min(1, nextX));
    y = Math.max(0, Math.min(1, nextY));
    photo.style.setProperty('--x', (100 * x) + '%');
    photo.style.setProperty('--y', (100 * y) + '%');
  }

  function zoom(on, nextX, nextY) {
    const photo = photos[current].querySelector('.trace-photo');
    if (on) {
      const image = photo.querySelector('img');
      image.src = photo.href;
      image.removeAttribute('srcset');
      focusAt(photo, nextX, nextY);
    }
    photo.classList.toggle('magnified', on);
    photo.setAttribute('aria-label', on ? '확대 닫고 사진 전체 보기' : choices.children[current].textContent + ' 사진 확대');
    magnify.setAttribute('aria-pressed', String(on));
    magnify.textContent = on ? '전체 보기' : '가까이 보기';
    hint.textContent = on ? '마우스, 손가락 또는 방향키로 살펴보세요.' : '사진에서 보고 싶은 곳을 짚으세요.';
  }

  photos.forEach((frame, i) => {
    const photo = frame.querySelector('.trace-photo');
    let drag = null;
    let dragged = false;
    frame.hidden = i !== current;
    choices.children[i].addEventListener('click', () => {
      zoom(false);
      photos[current].hidden = true;
      choices.children[current].setAttribute('aria-pressed', 'false');
      current = i;
      frame.hidden = false;
      choices.children[i].setAttribute('aria-pressed', 'true');
    });
    photo.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (dragged) { dragged = false; return; }
      const rect = photo.getBoundingClientRect();
      zoom(!photo.classList.contains('magnified'),
        event.detail ? (event.clientX - rect.left) / rect.width : Number(frame.dataset.focusX),
        event.detail ? (event.clientY - rect.top) / rect.height : Number(frame.dataset.focusY));
    });
    photo.addEventListener('pointerdown', event => {
      dragged = false;
      if (event.pointerType === 'mouse' || !photo.classList.contains('magnified')) return;
      drag = {left:event.clientX, top:event.clientY, x, y};
      photo.setPointerCapture(event.pointerId);
    });
    photo.addEventListener('pointermove', event => {
      if (!photo.classList.contains('magnified')) return;
      const rect = photo.getBoundingClientRect();
      if (event.pointerType === 'mouse') {
        focusAt(photo, (event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height);
      } else if (drag) {
        const dx = event.clientX - drag.left, dy = event.clientY - drag.top;
        if (Math.abs(dx) + Math.abs(dy) > 4) dragged = true;
        focusAt(photo, drag.x - dx / (1.65 * rect.width), drag.y - dy / (1.65 * rect.height));
      }
    });
    photo.addEventListener('lostpointercapture', () => { drag = null; });
    photo.addEventListener('keydown', event => {
      if (!photo.classList.contains('magnified')) return;
      if (event.key === 'Escape') { zoom(false); return; }
      const delta = {ArrowLeft:[-.08,0], ArrowRight:[.08,0], ArrowUp:[0,-.08], ArrowDown:[0,.08]}[event.key];
      if (delta) { event.preventDefault(); focusAt(photo, x + delta[0], y + delta[1]); }
    });
  });
  magnify.addEventListener('click', () => {
    const frame = photos[current];
    const on = magnify.getAttribute('aria-pressed') !== 'true';
    zoom(on, Number(frame.dataset.focusX), Number(frame.dataset.focusY));
    if (on) frame.querySelector('a').focus({preventScroll:true});
  });
  choices.hidden = tools.hidden = false;
}
if (new URLSearchParams(location.search).get('review') === 'storeroom') {
  const preview = document.getElementById('storeroom-preview');
  preview.replaceWith(preview.content);
  initStoreroom();
}

const closing = document.querySelector('.closing-lines');
if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  closing.classList.add('waiting');
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    closing.classList.replace('waiting', 'revealed');
    observer.disconnect();
  }, {threshold:.65});
  observer.observe(closing.querySelector('p'));
}
