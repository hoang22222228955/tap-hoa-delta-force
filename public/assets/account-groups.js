(() => {
  'use strict';

  const groups = Object.freeze([
    { id: 'xu', name: 'Acc xu', cover: 'XU TƯƠI', tag: 'CHỌN MỐC XU CỦA BẠN', description: 'Tất cả các mốc xu, một nơi.', image: 'coins.jpg', icon: 'coins' },
    { id: 'reg', name: 'Acc reg', cover: 'REG SKIN', tag: 'KHO SKIN ĐẶC VỤ', description: 'Chọn skin, chọn chất riêng.', image: 'reg.jpg', icon: 'layers' },
    { id: 'mid', name: 'Acc tầm trung', cover: 'TẦM TRUNG', tag: 'CHUYÊN CHẾ ĐỘ OP', description: 'Khám phá kho acc chế độ OP.', image: 'mid.jpg', icon: 'target' },
    { id: 'high', name: 'Acc tầm cao', cover: 'TẦM CAO', tag: 'PHÂN KHÚC 1M – 10M', description: 'Tuyển chọn từ mục acc 1M–10M.', image: 'high.jpg', icon: 'diamond' },
    { id: 'limited', name: 'Skin Limited', cover: 'LIMITED', tag: 'BỘ SƯU TẬP GIỚI HẠN', description: 'Dành riêng cho skin giới hạn.', image: 'reg.jpg', icon: 'spark' }
  ]);

  function normalize(value) {
    return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[đĐ]/g, 'd').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  }

  function categoryText(category, catalog) {
    const id = String(category || '');
    const entry = (catalog.categories || []).find(item => String(item.id) === id);
    return normalize(`${id} ${entry?.name || ''}`);
  }

  function isValuation(item, catalog) {
    const category = categoryText(item.category, catalog);
    return /\bdinh\s*gia\b|\bvaluation\b/.test(category)
      || /\bdinh\s*gia\s+tai\s*khoan\b/.test(normalize(item.name));
  }

  function groupFor(item, catalog) {
    if (isValuation(item, catalog)) return null;
    const text = categoryText(item.category, catalog);
    // Match the category, not the price or words in an account's description.
    if (/\bxu(?:\d+[a-z]*)?\b/.test(text)) return 'xu';
    if (/\blimited\b|\bgioi han\b/.test(text)) return 'limited';
    if (/\breg(?:skin)?\b/.test(text)) return 'reg';
    if (/\b(?:tam cao|cao cap|premium|high)\b/.test(text)
      || /\b1\s*(?:m|tr|trieu)?\s+(?:(?:den|toi)\s+)?10\s*(?:m|tr|trieu)\b/.test(text)
      || /\b(?:acc)?1m10m\b/.test(text)) return 'high';
    if (/\b(?:op|operations?|tam trung|chien dich)\b/.test(text)) return 'mid';
    return 'other';
  }

  function visibleProducts(catalog) {
    return (catalog.products || []).filter(item => item && item.category !== 'service' && !isValuation(item, catalog));
  }

  function summary(catalog) {
    const counts = Object.fromEntries(groups.map(group => [group.id, 0]));
    const products = visibleProducts(catalog);
    products.forEach(item => {
      const group = groupFor(item, catalog);
      if (Object.hasOwn(counts, group)) counts[group] += 1;
    });
    return { total: products.length, counts };
  }

  function resolveGroup(value, catalog) {
    if (!value || value === 'all') return 'all';
    if (groups.some(group => group.id === value)) return value;
    const resolved = groupFor({ category: value }, catalog);
    return groups.some(group => group.id === resolved) ? resolved : 'all';
  }

  function filter(catalog, selected = 'all', subcategory = 'all') {
    return visibleProducts(catalog).filter(item => (selected === 'all' || groupFor(item, catalog) === selected)
      && (selected !== 'xu' || subcategory === 'all' || String(item.category) === subcategory));
  }

  function matchesSearch(item, search, catalog) {
    const category = (catalog.categories || []).find(entry => entry.id === item.category)?.name || item.category;
    const group = groups.find(entry => entry.id === groupFor(item, catalog))?.name || '';
    const haystack = normalize(`${item.id} ${item.name} ${item.description} ${category} ${group}`);
    return normalize(search).split(/\s+/).filter(Boolean).every(word => haystack.includes(word));
  }

  function xuCategories(catalog) {
    const entries = new Map((catalog.categories || []).map(item => [String(item.id), item]));
    visibleProducts(catalog).forEach(item => {
      if (!entries.has(String(item.category))) entries.set(String(item.category), { id: String(item.category), name: String(item.category) });
    });
    return [...entries.values()].filter(entry => groupFor({ category: entry.id }, catalog) === 'xu');
  }

  function icon(name) {
    const paths = {
      coins: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"/>',
      layers: '<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5"/>',
      target: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
      diamond: '<path d="m7 4-5 6 10 12 10-12-5-6H7Zm-5 6h20M7 4l5 18 5-18M7 4l5 6 5-6"/>',
      spark: '<path d="m12 3 2.6 6.4L21 12l-6.4 2.6L12 21l-2.6-6.4L3 12l6.4-2.6L12 3Z"/><path d="M20 2v4m-2-2h4"/>'
    };
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${paths[name] || paths.layers}</svg>`;
  }

  function cardsMarkup(catalog, active, escapeHTML) {
    const { counts } = summary(catalog);
    return groups.map(group => `<button class="acc-group acc-group--${group.id}${active === group.id ? ' is-selected' : ''}" type="button" data-account-category="${group.id}" aria-pressed="${active === group.id}" aria-controls="account-list" aria-label="${escapeHTML(group.name)}, ${counts[group.id]} tài khoản">
      <span class="acc-group-art" aria-hidden="true">
        <img src="assets/acc-groups/${group.image}" alt="" width="700" height="400" decoding="async">
        <span class="acc-group-watermark">DELTA FORCE</span>
        <span class="acc-group-icon">${icon(group.icon)}</span>
        <span class="acc-group-cover"><span>${escapeHTML(group.tag)}</span><strong>${escapeHTML(group.cover)}</strong></span>
        <span class="acc-group-check"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="m5 12 4 4L19 6"/></svg></span>
      </span>
      <span class="acc-group-content">
        <span class="acc-group-name">${escapeHTML(group.name)}</span>
        <span class="acc-group-description">${escapeHTML(group.description)}</span>
        <span class="acc-group-footer"><span class="acc-group-count"><b>${counts[group.id].toLocaleString('vi-VN')}</b> tài khoản</span><span class="acc-group-action">${active === group.id ? 'Đang chọn' : 'Xem acc'}</span></span>
      </span>
    </button>`).join('');
  }

  window.DFAccountGroups = Object.freeze({ groups, normalize, groupFor, isValuation, visibleProducts, summary, resolveGroup, filter, matchesSearch, xuCategories, cardsMarkup });
})();
