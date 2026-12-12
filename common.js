const PAGE_SIZE = 24; // 1回に読み込む作品数
    let allWorks = [];
    let filteredWorks = [];
    let renderedCount = 0;

    const gallery = document.getElementById('gallery');
    const filterBar = document.getElementById('filter-bar');
    const loadMoreBtn = document.getElementById('load-more-btn');
    const lightbox = document.getElementById('lightbox');
    const lightboxScrollArea = document.getElementById('lightbox-scroll-area');
    const lightboxImages = document.getElementById('lightbox-images');
    const lightboxTitle = document.getElementById('lightbox-title');
    const lightboxNote = document.getElementById('lightbox-note');
    const lightboxTags = document.getElementById('lightbox-tags');
    const closeBtn = document.getElementById('close-btn');

    // XSS対策用エスケープ
    function escapeHtml(str = '') {
      return String(str).replace(/[&<>"']/g, m => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
      }[m]));
    }

    // 1. works.json の読み込みと初期化
    async function initGallery() {
      try {
        const res = await fetch('works.json');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        allWorks = await res.json();
        buildTagButtons(allWorks);
        applyFilter('all');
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

    // 3. タグ絞り込み
    function applyFilter(tag) {
      renderedCount = 0;
      gallery.innerHTML = '';

      filteredWorks = (tag === 'all')
        ? allWorks
        : allWorks.filter(w => (w.tags || []).includes(tag));

      renderNextBatch();
    }

    // 4. 指定件数ずつ段階描画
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

    // タグボタンのクリック
    filterBar.addEventListener('click', (e) => {
      const btn = e.target.closest('.filter-btn');
      if (!btn) return;
      filterBar.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      applyFilter(btn.dataset.tag);
    });

    // もっと見るボタンのクリック
    loadMoreBtn.addEventListener('click', renderNextBatch);

    // サムネイルクリックでライトボックスを開く
    gallery.addEventListener('click', (e) => {
      const btn = e.target.closest('.thumb-btn');
      if (!btn) return;
      const work = filteredWorks[Number(btn.dataset.index)];
      if (!work) return;

      lightboxImages.innerHTML = work.images.map((src, idx) =>
        `<img src="${escapeHtml(src)}" alt="${escapeHtml(work.title || '')} (${idx + 1}/${work.images.length})">`
      ).join('');

      lightboxTitle.textContent = work.title || '';
      lightboxNote.textContent = work.note || '';
      lightboxNote.hidden = !work.note;

      const tags = work.tags || [];
      lightboxTags.innerHTML = tags.map(t => `<span class="lightbox-tag">#${escapeHtml(t)}</span>`).join('');

      lightbox.scrollTop = 0;
      lightbox.showModal();
      requestAnimationFrame(() => {
        lightbox.classList.add('is-open');
      });
    });

    // ライトボックスをふわっと閉じる
    function closeLightbox() {
      lightbox.classList.remove('is-open');
      setTimeout(() => {
        lightbox.close();
        lightboxImages.innerHTML = '';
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

    // 表示モード切替（正方形 / 原寸比率）
    document.querySelectorAll('.view-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.view-btn').forEach(b => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        gallery.classList.toggle('is-masonry', btn.dataset.mode === 'masonry');
      });
    });
    // 画像上の右クリックメニューを無効化
    document.addEventListener('contextmenu', (e) => {
      if (e.target.tagName === 'IMG') {
        e.preventDefault();
      }
    });

    initGallery();
    