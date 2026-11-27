(() => {
  'use strict';

  const groups = Object.freeze([
    { id: 'xu', name: 'Acc xu', cover: 'XU TƯƠI', tag: 'TỔNG HỢP CÁC MỐC XU', description: 'Toàn bộ danh mục acc xu.', image: 'coins.jpg', href: 'acc-xu.html' },
    { id: 'reg', name: 'Acc reg', cover: 'REG SKIN', tag: 'KHO SKIN ĐẶC VỤ', description: 'Tài khoản Reg Skin.', image: 'reg.jpg', href: 'acc-reg.html' },
    { id: 'mid', name: 'Acc tầm trung', cover: 'TẦM TRUNG', tag: 'CHUYÊN CHẾ ĐỘ OP', description: 'Tài khoản chế độ OP.', image: 'mid.jpg', href: 'acc-tam-trung.html' },
    { id: 'high', name: 'Acc tầm cao', cover: 'TẦM CAO', tag: 'PHÂN KHÚC 1M – 10M', description: 'Danh mục acc 1M–10M.', image: 'high.jpg', href: 'acc-tam-cao.html' },
    { id: 'limited', name: 'Skin Limited', cover: 'LIMITED', tag: 'BỘ SƯU TẬP GIỚI HẠN', description: 'Xem chung kho acc tầm trung.', image: 'limited.jpg', href: 'acc-tam-trung.html', targetGroup: 'mid' },
    { id: 'valuation', name: 'Định giá tài khoản', cover: 'ĐỊNH GIÁ', tag: 'TƯ VẤN CÙNG SHOP', description: 'Trao đổi và định giá tài khoản.', image: 'valuation.jpg', href: 'dinh-gia-tai-khoan.html' }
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
    if (isValuation(item, catalog)) return 'valuation';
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
    return (catalog.products || []).filter(item => item && item.category !== 'service');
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

  function pageFor(value, catalog) {
    const id = resolveGroup(value, catalog);
    return groups.find(group => group.id === id)?.href || 'tat-ca-acc.html';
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

  function coverFor(group, catalog) {
    const custom = String(catalog.settings?.accountGroupCovers?.[group.id] || '').trim();
    const valid = /^(?:https?:\/\/|\/?images\/|assets\/acc-groups\/)/i.test(custom);
    return valid ? custom.replace(/^images\//i, '/images/') : window.DF_ACCOUNT_COVERS?.[group.id] || `assets/acc-groups/${group.image}`;
  }

  function cardsMarkup(catalog, active, escapeHTML) {
    const { counts } = summary(catalog);
    return groups.map(group => {
      const count = counts[group.targetGroup || group.id];
      return `<a class="acc-group acc-group--${group.id}${catalog.settings?.accountGroupCovers?.[group.id] ? ' acc-group--custom' : ''}" href="${group.href}" data-account-group-link="${group.id}" aria-label="${escapeHTML(group.name)}, ${count} tài khoản">
      <span class="acc-group-art" aria-hidden="true">
        <img src="${escapeHTML(coverFor(group, catalog))}" alt="" width="700" height="400" decoding="async">
        <span class="acc-group-watermark">DELTA FORCE</span>
        <span class="acc-group-cover"><span>${escapeHTML(group.tag)}</span><strong>${escapeHTML(group.cover)}</strong></span>
      </span>
      <span class="acc-group-content">
        <span class="acc-group-name">${escapeHTML(group.name)}</span>
        <span class="acc-group-description">${escapeHTML(group.description)}</span>
        <span class="acc-group-footer"><span class="acc-group-count"><b>${count.toLocaleString('vi-VN')}</b> tài khoản</span><span class="acc-group-action">Xem acc</span></span>
      </span>
    </a>`;
    }).join('');
  }

  window.DFAccountGroups = Object.freeze({ groups, normalize, groupFor, isValuation, visibleProducts, summary, resolveGroup, pageFor, filter, matchesSearch, xuCategories, coverFor, cardsMarkup });
})();
