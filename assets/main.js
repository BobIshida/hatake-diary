const q = document.querySelector('#search');
const entries = [...document.querySelectorAll('.entry')];

function initializeLanguageSwitch() {
  const languageLink = document.querySelector('.lang a');
  if (!languageLink || !entries.length) return;

  const toolbar = document.querySelector('.toolbar');
  const entryScrollMargin = (toolbar?.offsetHeight || 0) + 16;
  const targetPage = languageLink.getAttribute('href');
  let syncFrame = null;
  let userScrollIntent = false;

  entries.forEach((entry) => {
    const dateText = entry.querySelector('.date')?.textContent || '';
    const match = dateText.match(/(\d{4})\/(\d{2})\/(\d{2})/);
    if (!match) return;

    const date = `${match[1]}-${match[2]}-${match[3]}`;
    entry.dataset.date = date;
    entry.id = `entry-${date}`;
    entry.style.scrollMarginTop = `${entryScrollMargin}px`;
  });

  function findCurrentEntry() {
    const visibleEntries = entries.filter((entry) => !entry.classList.contains('hidden'));
    if (!visibleEntries.length) return null;

    const toolbarBottom = toolbar?.getBoundingClientRect().bottom || 0;
    const anchoredEntry = window.location.hash.startsWith('#entry-')
      ? document.querySelector(window.location.hash)
      : null;
    const anchoredRect = anchoredEntry?.getBoundingClientRect();
    const anchoredEntryIsVisible = anchoredEntry && !anchoredEntry.classList.contains('hidden')
      && anchoredRect.bottom > toolbarBottom && anchoredRect.top < window.innerHeight;
    const viewportCenter = (toolbarBottom + window.innerHeight) / 2;
    const dominantEntry = visibleEntries.reduce((best, entry) => {
      const rect = entry.getBoundingClientRect();
      const visibleHeight = Math.max(
        0,
        Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, toolbarBottom),
      );
      const centerDistance = Math.abs((rect.top + rect.bottom) / 2 - viewportCenter);
      if (!best || visibleHeight > best.visibleHeight
        || (visibleHeight === best.visibleHeight && centerDistance < best.centerDistance)) {
        return { entry, visibleHeight, centerDistance };
      }
      return best;
    }, null)?.entry;
    return anchoredEntryIsVisible ? anchoredEntry : dominantEntry;
  }

  function syncCurrentDate() {
    syncFrame = null;
    const currentEntry = findCurrentEntry();
    if (!currentEntry?.id) return;
    const target = new URL(targetPage, window.location.href);
    target.hash = currentEntry.id;
    languageLink.href = target.href;

    if (window.location.hash !== `#${currentEntry.id}`) {
      window.history.replaceState(null, '', `#${currentEntry.id}`);
    }
  }

  function markUserScrollIntent() {
    userScrollIntent = true;
  }

  function ensureAnchorScrollSpace() {
    document.body.style.paddingBottom = `${window.innerHeight}px`;
  }

  function scheduleSync() {
    if (!userScrollIntent) return;
    if (syncFrame !== null) return;
    syncFrame = requestAnimationFrame(syncCurrentDate);
  }

  window.addEventListener('wheel', markUserScrollIntent, { passive: true });
  window.addEventListener('touchstart', markUserScrollIntent, { passive: true });
  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(event.key)) {
      markUserScrollIntent();
    }
  });
  window.addEventListener('scroll', scheduleSync, { passive: true });

  if (window.location.hash.startsWith('#entry-')) {
    const targetEntry = document.querySelector(window.location.hash);
    if (targetEntry) {
      document.documentElement.style.overflowAnchor = 'none';
      document.body.style.overflowAnchor = 'none';
      const alignTargetEntry = () => {
        if (userScrollIntent) return;
        ensureAnchorScrollSpace();
        targetEntry.scrollIntoView();
      };
      requestAnimationFrame(() => {
        alignTargetEntry();
        window.setTimeout(alignTargetEntry, 300);
        window.setTimeout(alignTargetEntry, 1200);
        window.setTimeout(alignTargetEntry, 3000);
      });
      window.addEventListener('load', alignTargetEntry, { once: true });
      document.fonts?.ready.then(alignTargetEntry);
      document.querySelectorAll('img').forEach((image) => {
        if (!image.complete) image.addEventListener('load', alignTargetEntry, { once: true });
      });
      const target = new URL(targetPage, window.location.href);
      target.hash = targetEntry.id;
      languageLink.href = target.href;
    }
  } else {
    scheduleSync();
  }
}

function parseDateSearch(term) {
  const normalized = term.normalize('NFKC').trim();
  const numericDate = normalized.match(/^(?:(\d{4})\s*[\/.\-]\s*)?(\d{1,2})\s*[\/.\-]\s*(\d{1,2})$/);
  const japaneseDate = normalized.match(/^(?:(\d{4})\s*年\s*)?(\d{1,2})\s*月\s*(\d{1,2})\s*日?$/);
  const match = numericDate || japaneseDate;
  if (!match) return null;

  const year = match[1] || null;
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  return {
    year,
    month: String(month).padStart(2, '0'),
    day: String(day).padStart(2, '0'),
  };
}

// Each row defines the Japanese and English labels followed by equivalent names.
const searchKeywords = [
  ['井戸', 'well'],
  ['トマト', 'tomatoes'],
  ['キュウリ', 'cucumbers', '胡瓜'],
  ['母親', 'mother'],
  ['茄子', 'eggplants', 'ナス', 'なすび', 'aubergine'],
  ['ミニトマト', 'cherry tomatoes', 'プチトマト', 'mini tomato'],
  ['麦', 'barley/wheat'],
  ['レタス', 'lettuce'],
  ['イチゴ', 'strawberries', '苺'],
  ['ネバリスター', 'Nebaristar yam', 'nebaristar'],
  ['生姜', 'ginger', 'ショウガ'],
  ['空芯菜', 'water spinach', '空心菜', 'クウシンサイ', 'エンサイ', 'kangkong', 'ong choy'],
  ['ブロッコリー', 'broccoli', 'ブロッコリ', 'スティックセニョール', 'stick señor', 'stick senor', 'broccolini'],
  ['ニンニク', 'garlic', '大蒜'],
  ['チンゲン菜', 'bok choy', 'チンゲンサイ', '青梗菜', '青江菜', 'pak choi', 'pak choy', 'bok choi', 'bokchoy'],
];

const englishSingulars = new Map([
  ['potatoes', 'potato'],
  ['tomatoes', 'tomato'],
  ['leaves', 'leaf'],
  ['knives', 'knife'],
]);

function singularEnglish(word) {
  const singular = englishSingulars.get(word);
  if (singular) return singular;
  if (word.length <= 3 || /(?:ss|us|is)$/.test(word) || word === 'news') return word;
  if (/[^aeiou]ies$/.test(word)) return word.slice(0, -3) + 'y';
  if (/(?:ch|sh|ss|x|zz)es$/.test(word)) return word.slice(0, -2);
  return word.endsWith('s') ? word.slice(0, -1) : word;
}

function normalizeSearchText(text) {
  return text.normalize('NFKC').toLowerCase()
    // Match hiragana and katakana spellings without stripping voiced marks.
    .replace(/[ァ-ヶ]/g, (kana) => String.fromCharCode(kana.charCodeAt(0) - 0x60))
    .replace(/[-‐‑‒–—]+/g, ' ')
    .replace(/[a-zñ]+/g, singularEnglish)
    .replace(/\s+/g, ' ')
    .trim();
}

const aliasesByName = new Map();
function addSearchAliases(names) {
  const aliases = names.map(normalizeSearchText);
  aliases.forEach((name) => aliasesByName.set(name, aliases));
}

searchKeywords.forEach(([japanese, english, ...aliases]) => {
  // The Japanese 麦 label also finds crops such as oats. The English button names two crops.
  if (!english.includes('/')) addSearchAliases([japanese, english, ...aliases]);
});
addSearchAliases(['大麦', 'barley']);
addSearchAliases(['小麦', 'wheat']);

const longestAlias = Math.max(...[...aliasesByName.keys()].map((name) => name.split(' ').length));

function compileKeywordSearch(query) {
  const groups = normalizeSearchText(query).split(/[/,、，;；]+/).map((group) => group.trim()).filter(Boolean);
  const alternatives = groups.map((group) => {
    const words = group.split(' ');
    const requirements = [];
    for (let start = 0; start < words.length;) {
      // Keep named multiword crops together, including within a longer query.
      let length = Math.min(longestAlias, words.length - start);
      let name = words.slice(start, start + length).join(' ');
      while (length > 1 && !aliasesByName.has(name)) {
        length -= 1;
        name = words.slice(start, start + length).join(' ');
      }
      start += length;

      const aliases = aliasesByName.get(name) || [name];
      const patterns = aliases.map((alias) => {
        const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const prefix = /^[a-zñ]/.test(alias) ? '(?:^|[^a-zñ])' : '';
        const suffix = /[a-zñ]$/.test(alias) ? '(?=$|[^a-zñ])' : '';
        return new RegExp(prefix + escaped + suffix);
      });
      requirements.push((text) => patterns.some((pattern) => pattern.test(text)));
    }
    return (text) => requirements.every((matches) => matches(text));
  });
  return (text) => !alternatives.length || alternatives.some((matches) => matches(text));
}

function initializeSearch() {
  if (!q) return;

  const isJapanese = document.documentElement.lang === 'ja';
  const searchIndex = entries.map((entry) => ({
    entry,
    text: normalizeSearchText(entry.dataset.text?.trim() || ['.diary', '.memo', '.weekday']
      .map((selector) => entry.querySelector(selector)?.textContent || '').join(' ')),
  }));

  const chips = document.querySelector('.chips');
  const resultCount = document.createElement('p');
  resultCount.setAttribute('role', 'status');
  resultCount.hidden = true;
  if (chips) chips.after(resultCount);

  function filter(query) {
    const dateSearch = parseDateSearch(query);
    if (dateSearch) {
      resultCount.hidden = true;
      entries.forEach((entry) => entry.classList.remove('hidden'));
      const dateSuffix = `-${dateSearch.month}-${dateSearch.day}`;
      const match = entries.find((entry) => dateSearch.year
        ? entry.dataset.date === dateSearch.year + dateSuffix
        : entry.dataset.date?.endsWith(dateSuffix));
      if (match) {
        requestAnimationFrame(() => match.scrollIntoView({ behavior: 'smooth', block: 'start' }));
      }
      return;
    }

    const matches = compileKeywordSearch(query);
    let count = 0;
    searchIndex.forEach(({ entry, text }) => {
      const visible = matches(text);
      entry.classList.toggle('hidden', !visible);
      if (visible) count += 1;
    });
    resultCount.hidden = !query.trim();
    resultCount.textContent = isJapanese ? `${count}件` : `${count} ${count === 1 ? 'entry' : 'entries'}`;
  }

  q.addEventListener('input', (event) => filter(event.target.value));
  if (!chips) return;

  const buttons = searchKeywords.map(([japanese, english]) => {
    const keyword = isJapanese ? japanese : english;
    const matches = compileKeywordSearch(keyword);
    const count = searchIndex.filter(({ text }) => matches(text)).length;
    const button = document.createElement('button');
    button.className = 'chip';
    button.type = 'button';
    button.dataset.keyword = keyword;
    const badge = document.createElement('span');
    badge.textContent = count;
    button.append(keyword + ' ', badge);
    button.addEventListener('click', () => {
      q.value = keyword;
      filter(keyword);
      window.scrollTo({ top: document.querySelector('.toolbar')?.offsetTop ?? 0, behavior: 'smooth' });
    });
    return button;
  });
  chips.replaceChildren(...buttons);
  if (q.value) filter(q.value);
}

function initializeLightbox() {
  const photoLinks = [...document.querySelectorAll('.photo-link')];
  if (!photoLinks.length) return;

  const isJapanese = document.documentElement.lang === 'ja';
  const labels = isJapanese
    ? { dialog: '写真の拡大表示', close: '閉じる', previous: '前の写真', next: '次の写真', position: (current, total) => `${current} / ${total}` }
    : { dialog: 'Enlarged photo', close: 'Close', previous: 'Previous photo', next: 'Next photo', position: (current, total) => `${current} / ${total}` };

  const lightbox = document.createElement('div');
  lightbox.className = 'lightbox';
  lightbox.hidden = true;
  lightbox.setAttribute('role', 'dialog');
  lightbox.setAttribute('aria-modal', 'true');
  lightbox.setAttribute('aria-label', labels.dialog);
  lightbox.innerHTML = `
    <div class="lightbox__content">
      <button class="lightbox__close" type="button" aria-label="${labels.close}">&times;</button>
      <button class="lightbox__nav lightbox__nav--previous" type="button" aria-label="${labels.previous}">&#10094;</button>
      <figure class="lightbox__figure">
        <img class="lightbox__image" alt="">
        <figcaption class="lightbox__caption">
          <span class="lightbox__description"></span>
          <span class="lightbox__position" aria-live="polite"></span>
        </figcaption>
      </figure>
      <button class="lightbox__nav lightbox__nav--next" type="button" aria-label="${labels.next}">&#10095;</button>
    </div>`;
  document.body.append(lightbox);

  const image = lightbox.querySelector('.lightbox__image');
  const description = lightbox.querySelector('.lightbox__description');
  const position = lightbox.querySelector('.lightbox__position');
  const closeButton = lightbox.querySelector('.lightbox__close');
  const previousButton = lightbox.querySelector('.lightbox__nav--previous');
  const nextButton = lightbox.querySelector('.lightbox__nav--next');
  const backgroundElements = [...document.body.children].filter((element) => element !== lightbox);
  let activeLinks = [];
  let activeIndex = 0;
  let returnFocus = null;
  let previousInertStates = [];

  function showPhoto(index) {
    activeIndex = index;
    const link = activeLinks[activeIndex];
    const thumbnail = link.querySelector('img');
    image.src = link.href;
    image.alt = thumbnail?.alt || '';
    description.textContent = thumbnail?.alt || '';
    position.textContent = labels.position(activeIndex + 1, activeLinks.length);
    previousButton.setAttribute('aria-disabled', activeIndex === 0 ? 'true' : 'false');
    nextButton.setAttribute('aria-disabled', activeIndex === activeLinks.length - 1 ? 'true' : 'false');
  }

  function openLightbox(link) {
    activeLinks = [...link.closest('.entry').querySelectorAll('.photo-link')];
    activeIndex = activeLinks.indexOf(link);
    returnFocus = link;
    showPhoto(activeIndex);
    lightbox.hidden = false;
    document.body.classList.add('lightbox-open');
    previousInertStates = backgroundElements.map((element) => element.inert);
    backgroundElements.forEach((element) => { element.inert = true; });
    closeButton.focus();
  }

  function closeLightbox() {
    if (lightbox.hidden) return;
    lightbox.hidden = true;
    image.removeAttribute('src');
    document.body.classList.remove('lightbox-open');
    backgroundElements.forEach((element, index) => { element.inert = previousInertStates[index]; });
    returnFocus?.focus();
  }

  function move(offset) {
    const nextIndex = activeIndex + offset;
    if (nextIndex >= 0 && nextIndex < activeLinks.length) showPhoto(nextIndex);
  }

  photoLinks.forEach((link) => {
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', (event) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      openLightbox(link);
    });
  });

  closeButton.addEventListener('click', closeLightbox);
  previousButton.addEventListener('click', () => move(-1));
  nextButton.addEventListener('click', () => move(1));
  lightbox.addEventListener('click', (event) => {
    if (event.target === lightbox) closeLightbox();
  });
  lightbox.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeLightbox();
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      move(-1);
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      move(1);
    }
    if (event.key !== 'Tab') return;

    const controls = [closeButton, previousButton, nextButton];
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
}

function initializeReadAloud() {
  if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) return;

  const isJapanese = document.documentElement.lang === 'ja';
  const labels = isJapanese
    ? { play: '読み上げ', stop: '停止', memo: '一言メモ。' }
    : { play: 'Read aloud', stop: 'Stop', memo: 'Note. ' };
  const datedEntries = entries.filter((entry) => entry.dataset.date);
  if (!datedEntries.length) return;
  const targetLanguage = isJapanese ? 'ja-JP' : 'en-US';
  const maleVoiceNames = isJapanese
    ? ['keita', 'ichiro', 'otoya', 'takumi', '男性', '男声', 'male']
    : ['guy', 'david', 'daniel', 'george', 'james', 'mark', 'ryan', 'eric', 'christopher', 'male'];
  const femaleVoiceNames = isJapanese
    ? ['nanami', 'haruka', 'kyoko', 'sayaka', '女性', '女声', 'female']
    : ['zira', 'samantha', 'victoria', 'hazel', 'susan', 'female'];
  let availableVoices = window.speechSynthesis.getVoices();
  let activeButton = null;

  window.speechSynthesis.addEventListener?.('voiceschanged', () => {
    availableVoices = window.speechSynthesis.getVoices();
  });

  function selectPreferredVoice() {
    if (!availableVoices.length) availableVoices = window.speechSynthesis.getVoices();
    const languagePrefix = targetLanguage.slice(0, 2).toLowerCase();
    const matchingVoices = availableVoices.filter((voice) => (
      voice.lang.toLowerCase().startsWith(languagePrefix)
    ));
    const scoredVoices = matchingVoices.map((voice) => {
      const name = `${voice.name} ${voice.voiceURI}`.toLowerCase();
      const isMale = maleVoiceNames.some((candidate) => name.includes(candidate));
      const isFemale = femaleVoiceNames.some((candidate) => name.includes(candidate));
      const isHighQuality = /(natural|premium|enhanced|online)/.test(name);
      const isExactLanguage = voice.lang.toLowerCase() === targetLanguage.toLowerCase();
      return {
        voice,
        isMale,
        score: (isMale ? 100 : 0) - (isFemale ? 100 : 0)
          + (isHighQuality ? 20 : 0) + (isExactLanguage ? 10 : 0),
      };
    }).sort((a, b) => b.score - a.score);
    return scoredVoices.find((candidate) => candidate.isMale)?.voice || null;
  }

  function formatSpokenDate(dateString) {
    const match = dateString?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return '';
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    if (isJapanese) return `${year}年${month}月${day}日`;

    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December',
    ];
    return `${monthNames[month - 1]} ${day}, ${year}`;
  }

  function resetActiveButton() {
    if (!activeButton) return;
    activeButton.textContent = '🔊';
    activeButton.title = labels.play;
    activeButton.setAttribute('aria-label', activeButton.dataset.playLabel);
    activeButton.setAttribute('aria-pressed', 'false');
    activeButton = null;
  }

  function stopReading() {
    window.speechSynthesis.cancel();
    resetActiveButton();
  }

  datedEntries.forEach((entry) => {
    const header = entry.querySelector('header');
    const date = entry.querySelector('.date')?.textContent.trim() || '';
    const spokenDate = formatSpokenDate(entry.dataset.date) || date;
    const weekday = entry.querySelector('.weekday')?.textContent.trim() || '';
    const diary = entry.querySelector('.diary')?.textContent.trim() || '';
    const memo = entry.querySelector('.memo')?.textContent
      .replace(/^(一言メモ|Note)/, '')
      .trim() || '';
    if (!header || !diary) return;

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'read-aloud';
    button.textContent = '🔊';
    button.title = labels.play;
    button.dataset.playLabel = `${date} ${labels.play}`;
    button.setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-label', button.dataset.playLabel);
    header.append(button);

    button.addEventListener('click', () => {
      if (activeButton === button) {
        stopReading();
        return;
      }

      stopReading();
      const text = [spokenDate, weekday, diary, memo ? `${labels.memo}${memo}` : '']
        .filter(Boolean)
        .join(isJapanese ? '。' : '. ');
      const utterance = new SpeechSynthesisUtterance(text);
      const preferredVoice = selectPreferredVoice();
      utterance.lang = targetLanguage;
      if (preferredVoice) utterance.voice = preferredVoice;
      utterance.rate = 0.95;
      utterance.pitch = preferredVoice ? 0.95 : 0.78;
      utterance.onend = resetActiveButton;
      utterance.onerror = resetActiveButton;
      activeButton = button;
      button.textContent = '⏹';
      button.title = labels.stop;
      button.setAttribute('aria-label', `${date} ${labels.stop}`);
      button.setAttribute('aria-pressed', 'true');
      window.speechSynthesis.speak(utterance);
    });
  });

  window.addEventListener('pagehide', stopReading);
  document.querySelector('.lang a')?.addEventListener('click', stopReading);
}

initializeLanguageSwitch();
initializeSearch();
initializeLightbox();
initializeReadAloud();
