const PAGE_SIZE = 24; // 1回に読み込む作品数

let allWorks = [];
let filteredWorks = [];
let renderedCount = 0;

const gallery = document.getElementById('gallery');
const filterBar = document.getElementById('filter-bar');
const loadMoreBtn = document.getElementById('load-more-btn');
const shuffleBtn = document.getElementById('shuffle-btn');
const resetOrderBtn = document.getElementById('reset-order-btn');
const lightbox = document.getElementById('lightbox');
const lightboxScrollArea = document.getElementById('lightbox-scroll-area');
const lightboxImages = document.getElementById('lightbox-images');
const lightboxTitle = document.getElementById('lightbox-title');
const lightboxNote = document.getElementById('lightbox-note');
const lightboxTags = document.getElementById('lightbox-tags');
const closeBtn = document.getElementById('close-btn');
const shareXBtn = document.getElementById('lightbox-share-x');
const shareBskyBtn = document.getElementById('lightbox-share-bsky');

// XSS対策用エスケープ
function escapeHtml(str = '') {
  return String(str).replace(/[&<>"']/g, m => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[m]));
}
// Fisher-Yates アルゴリズムによる配列のランダムシャッフル
function shuffleArray(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// 1. works.json の読み込みと初期化
async function initGallery() {
  try {
    const res = await fetch('works.json');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    allWorks = await res.json();
    buildTagButtons(allWorks);
    applyFilter('all');
    openWorkFromUrl();
  } catch (err) {
    gallery.innerHTML = `<li style="color:#666; grid-column: 1 / -1;">works.json の読み込みに失敗しました（ローカル確認時は Live Server 等のローカルサーバー経由で開いてください）。<br><small>${escapeHtml(err.message)}</small></li>`;
  }
}
// 2. JSON内の全タグからフィルターボタンを自動生成
function buildTagButtons(works) {
  const tagSet = new Set();
  works.forEach(w => (w.tags || []).forEach(t => {
    if (t) tagSet.add(t);
  }));

  let html = `<button type="button" class="filter-btn is-active" data-tag="all">すべて (${works.length})</button>`;
  tagSet.forEach(tag => {
    const count = works.filter(w => (w.tags || []).includes(tag)).length;
    html += `<button type="button" class="filter-btn" data-tag="${escapeHtml(tag)}">${escapeHtml(tag)} (${count})</button>`;
  });
  filterBar.innerHTML = html;
}

// 絞り込みと並び順の適用
function applyFilter(tag, keepShuffle = false) {
  currentTag = tag;
  renderedCount = 0;
  gallery.innerHTML = '';

  const baseList = (tag === 'all')
    ? [...allWorks]
    : allWorks.filter(w => (w.tags || []).includes(tag));

  if (keepShuffle) {
    filteredWorks = shuffleArray(baseList);
    isShuffled = true;
  } else {
    filteredWorks = baseList;
    isShuffled = false;
  }
  resetOrderBtn.disabled = !isShuffled;
  renderNextBatch();
}
// 段階描画
function renderNextBatch() {
  const slice = filteredWorks.slice(renderedCount, renderedCount + PAGE_SIZE);
  const fragment = document.createDocumentFragment();

  slice.forEach((work, idx) => {
    if (!work.images || work.images.length === 0) return;

    const li = document.createElement('li');
    li.className = 'gallery-item';
    const globalIndex = renderedCount + idx;
    const thumbSrc = work.images[0];
    const countBadge = work.images.length > 1
      ? `<span class="series-badge">${work.images.length}枚</span>`
      : '';

    li.innerHTML = `
      <button type="button" class="thumb-btn" data-index="${globalIndex}">
        <img src="${escapeHtml(thumbSrc)}" alt="${escapeHtml(work.title || '')}" loading="lazy">
        ${countBadge}
      </button>
    `;
    fragment.appendChild(li);
  });

  gallery.appendChild(fragment);
  renderedCount += slice.length;

  loadMoreBtn.hidden = renderedCount >= filteredWorks.length;
}
// シャッフルボタン
shuffleBtn.addEventListener('click', () => {
  if (filteredWorks.length <= 1) return;
  filteredWorks = shuffleArray(filteredWorks);
  renderedCount = 0;
  gallery.innerHTML = '';
  isShuffled = true;
  resetOrderBtn.disabled = false;
  renderNextBatch();
});

// 元の順に戻すボタン
resetOrderBtn.addEventListener('click', () => {
  if (!isShuffled) return;
  applyFilter(currentTag, false);
});

// タグボタン
filterBar.addEventListener('click', (e) => {
  const btn = e.target.closest('.filter-btn');
  if (!btn) return;
  filterBar.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('is-active'));
  btn.classList.add('is-active');
  applyFilter(btn.dataset.tag, false);

  // 集計用
  if (typeof gtag === 'function') {
    gtag('event', 'filter_tag', {
      tag_name: btn.dataset.tag
    });
  }
});

// もっと見るボタン
loadMoreBtn.addEventListener('click', renderNextBatch);

// ライトボックスを開く処理を関数化
function openLightbox(work) {
  if (!work) return;

  lightboxImages.innerHTML = work.images.map((src, idx) =>
    `<img src="${escapeHtml(src)}" alt="${escapeHtml(work.title || '')} (${idx + 1}/${work.images.length})">`
  ).join('');

  const titleText = work.title || 'notitle';
  lightboxTitle.textContent = titleText;
  lightboxTitle.classList.toggle('is-notitle', titleText === 'notitle');
  lightboxNote.textContent = work.note || '';
  lightboxNote.hidden = !work.note;

  const tags = work.tags || [];
  lightboxTags.innerHTML = tags.map(t => `<span class="lightbox-tag">#${escapeHtml(t)}</span>`).join('');

  // X共有リンクの生成（?work=作品ID を付与）
  const workId = String(work.id || '');
  const shareUrl = `${window.location.origin}${window.location.pathname}?work=${encodeURIComponent(workId)}`;
  const shareText = (titleText === 'notitle') ? '' : titleText;
  const intentParams = new URLSearchParams({ url: shareUrl });
  if (shareText) intentParams.set('text', shareText);
  shareXBtn.href = `https://twitter.com/intent/tweet?${intentParams.toString()}`;
  shareXBtn.dataset.workId = workId;
  shareXBtn.dataset.workTitle = titleText;

  // bluesky共有リンクの生成（?work=作品ID を付与）
  const bskyText = shareText ? `${shareText}\n${shareUrl}` : shareUrl;
  shareBskyBtn.href = `https://bsky.app/intent/compose?text=${encodeURIComponent(bskyText)}`;
  shareBskyBtn.dataset.workId = workId;
  shareBskyBtn.dataset.workTitle = titleText;


  // アドレスバーのURLも ?work=xxx に更新（リロードやコピペでも開けるように）
  history.replaceState(null, '', `?work=${encodeURIComponent(workId)}`);

  lightbox.showModal();
  lightbox.scrollTop = 0;
  lightboxScrollArea.scrollTop = 0;
  requestAnimationFrame(() => {
    lightbox.classList.add('is-open');
  });

  // 集計用（GA4）
  if (typeof gtag === 'function') {
    gtag('event', 'view_work', {
      work_id: workId,
      work_title: titleText,
      work_tags: tags.join(',')
    });
  }
}
// 既存のクリックイベントは openLightbox を呼ぶだけにする
gallery.addEventListener('click', (e) => {
  const btn = e.target.closest('.thumb-btn');
  if (!btn) return;
  const work = filteredWorks[Number(btn.dataset.index)];
  openLightbox(work);
});
shareXBtn.addEventListener('click', () => {
  if (typeof gtag === 'function') {
    gtag('event', 'share_x', {
      work_id: shareXBtn.dataset.workId || '',
      work_title: shareXBtn.dataset.workTitle || 'notitle'
    });
  }
});
shareBskyBtn.addEventListener('click', () => {
  if (typeof gtag === 'function') {
    gtag('event', 'share_bsky', {
      work_id: shareBskyBtn.dataset.workId || '',
      work_title: shareBskyBtn.dataset.workTitle || 'notitle'
    });
  }
});

function closeLightbox() {
  lightbox.classList.remove('is-open');
  history.replaceState(null, '', window.location.pathname);
  setTimeout(() => {
    lightbox.close();
    lightboxImages.innerHTML = '';
    lightbox.scrollTop = 0;
    lightboxScrollArea.scrollTop = 0;
  }, 300);
}

closeBtn.addEventListener('click', closeLightbox);

lightbox.addEventListener('click', (e) => {
  if (e.target === lightbox || e.target === lightboxScrollArea) {
    closeLightbox();
  }
});

lightbox.addEventListener('cancel', (e) => {
  e.preventDefault();
  closeLightbox();
});

// URLに ?work=xxx が付いている場合、該当作品のライトボックスを自動で開く
function openWorkFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const workId = params.get('work');
  if (!workId) return;

  const targetWork = allWorks.find(w => String(w.id) === workId);
  if (targetWork) {
    openLightbox(targetWork);
  }
}

// 画像上の右クリックメニュー抑止
document.addEventListener('contextmenu', (e) => {
  if (e.target.tagName === 'IMG') {
    e.preventDefault();
  }
});



const stage = document.getElementById('stage');
const BIRD_COUNT = 4;
const BASE_BOTTOM = 40;
const CHIDORI_SVG = `
<svg class="chidori" viewBox="0 0 100 100">
  <path fill-rule="evenodd" d="
    M 4,35
    C 10,31 12,24 19,18
    C 27,11 36,12 45,11
    C 56,9 72,2 87,13
    C 82,19 77,24 78,31
    C 79,38 84,46 80,55
    C 76,65 65,71 55,75
    C 46,79 42,84 41,92
    C 31,91 24,82 21,70
    C 18,57 19,40 4,35 Z
    M 23,23 A 4.2,4.2 0 1,0 23,31.4 A 4.2,4.2 0 1,0 23,23 Z
    M 69,39 C 75,49 69,63 54,64 C 65,61 70,50 69,39 Z
  "/>
</svg>
`;

// ページ上部へ戻るボタンの制御
const backToTopBtn = document.getElementById('back-to-top');

window.addEventListener('scroll', () => {
  if (window.scrollY > 300) {
    backToTopBtn.classList.add('is-visible');
  } else {
    backToTopBtn.classList.remove('is-visible');
  }
}, { passive: true });

backToTopBtn.addEventListener('click', () => {
  window.scrollTo({
    top: 0,
    behavior: 'smooth'
  });
});

for (let i = 0; i < BIRD_COUNT; i++) {
  const wrap = document.createElement('div');
  wrap.classList.add('chidori-wrap');
  wrap.innerHTML = `<div class="chidori-flip">${CHIDORI_SVG}</div>`;
  stage.appendChild(wrap);

  const flipBox = wrap.querySelector('.chidori-flip');
  let currentX = Math.random() * (window.innerWidth - 50);
  const perchY = window.innerHeight - BASE_BOTTOM - 38;
  const minY = window.innerHeight * 0.67; // 画面下3分の1の上限ライン

  // 初期位置も下部エリア内に配置
  wrap.style.transform = `translate(${currentX}px, ${minY}px)`;

  const move = () => {
  const willPerch = Math.random() > 0.35; // 65%の確率で下部ラインに止まる

  // 1回の移動距離を現在位置から±250px以内に制限（画面端はみ出し防止付き）
  const deltaX = (Math.random() - 0.5) * 500;
  const nextX = Math.max(10, Math.min(window.innerWidth - 54, currentX + deltaX));

  // 飛ぶ場合も画面下3分の1（minY 〜 perchY - 20px）の範囲内に収める
  const nextY = willPerch 
    ? perchY 
    : minY + Math.random() * Math.max(20, (perchY - minY - 20));

  const dir = nextX < currentX ? 1 : -1;
  flipBox.style.transform = `scaleX(${dir})`;
  currentX = nextX;

  wrap.classList.remove('is-perched');
  wrap.style.transform = `translate(${nextX}px, ${nextY}px)`;

  setTimeout(() => {
    if (willPerch) wrap.classList.add('is-perched');
  }, 4500);

  // 次の移動までの待機時間（5.5〜9.5秒）
  setTimeout(move, 5500 + Math.random() * 4000);
  };

  setTimeout(move, i * 1600);
}

initGallery();