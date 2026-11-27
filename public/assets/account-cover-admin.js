(() => {
  'use strict';
  const groups = [
    ['xu', 'Acc xu'], ['reg', 'Acc reg'], ['mid', 'Acc tầm trung'],
    ['high', 'Acc tầm cao'], ['limited', 'Skin Limited'], ['valuation', 'Định giá tài khoản']
  ];
  let uploadingCovers = 0;
  let savingCovers = false;
  const readCovers = editor => Object.fromEntries([...editor.querySelectorAll('[data-cover-key]')]
    .map(input => [input.dataset.coverKey, input.value.trim()]).filter(([, value]) => value));
  const sameCovers = (a, b) => groups.every(([key]) => (a?.[key] || '') === (b?.[key] || ''));
  async function verifyPublicCovers(covers) {
    const response = await fetch('/api/catalog.js?covercheck=' + Date.now(), {cache: 'no-store'});
    if (!response.ok) throw Error('Đã lưu ảnh bìa, nhưng chưa đọc được dữ liệu công khai. Kiểm tra backend.');
    const source = await response.text();
    const match = source.match(/^\s*window\.DELTA_CATALOG\s*=\s*([\s\S]*?)\s*;?\s*$/);
    let published;
    try { published = JSON.parse(match?.[1] || ''); } catch { throw Error('Đã lưu ảnh bìa, nhưng dữ liệu công khai chưa hợp lệ.'); }
    if (!sameCovers(covers, published.settings?.accountGroupCovers)) throw Error('Đã lưu trong Admin nhưng trang khách chưa đồng bộ. Kiểm tra BACKEND_ORIGIN và cache Cloudflare.');
  }

  const make = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  };

  function renderCoverEditor() {
    const form = document.getElementById('settings-form');
    if (!form || !data?.settings) return;
    let section = document.getElementById('account-cover-editor');
    if (!section) {
      section = make('section', 'subpanel account-cover-editor');
      section.id = 'account-cover-editor';
      section.setAttribute('aria-labelledby', 'account-cover-editor-title');
      const categories = document.getElementById('category-editor')?.closest('.subpanel');
      if (categories) categories.after(section); else form.append(section);
    }
    section.replaceChildren();
    const title = make('h3', '', 'Ảnh bìa 6 mục kho acc');
    title.id = 'account-cover-editor-title';
    section.append(title, make('p', 'account-cover-help', 'Chọn ảnh hoặc dán link HTTPS cho từng mục. Bấm Lưu ảnh bìa để áp dụng trực tiếp lên shop.'));
    const grid = make('div', 'account-cover-admin-grid');
    const stored = data.settings.accountGroupCovers || {};
    for (const [key, name] of groups) {
      const card = make('div', 'account-cover-admin-card');
      const image = make('img', 'account-cover-admin-image');
      image.alt = `Ảnh bìa ${name}`;
      const fallback = window.DF_ACCOUNT_COVERS[key];
      image.src = stored[key] || fallback;
      image.addEventListener('error', () => { if (image.getAttribute('src') !== fallback) image.src = fallback; });
      const label = make('label', 'account-cover-admin-label', name);
      label.htmlFor = `account-cover-url-${key}`;
      const input = make('input', 'account-cover-url');
      input.id = label.htmlFor;
      input.dataset.coverKey = key;
      input.type = 'text';
      input.inputMode = 'url';
      input.maxLength = 1000;
      input.placeholder = 'Link ảnh HTTPS hoặc chọn ảnh bên dưới';
      input.value = stored[key] || '';
      input.addEventListener('input', () => {
        const value = input.value.trim();
        image.src = /^(?:https:\/\/|images\/|assets\/acc-groups\/)/i.test(value) ? value : fallback;
      });
      const fileLabel = make('label', 'account-cover-upload-label', `Chọn ảnh cho ${name}`);
      const file = make('input', 'account-cover-file');
      file.type = 'file';
      file.accept = 'image/jpeg,image/png,image/webp';
      file.id = `account-cover-upload-${key}`;
      fileLabel.htmlFor = file.id;
      const status = make('p', 'account-cover-upload-status');
      status.setAttribute('role', 'status');
      file.addEventListener('change', async () => {
        const selected = file.files[0];
        if (!selected) return;
        if (selected.size > 8 * 1024 * 1024) { status.textContent = 'Ảnh quá lớn, tối đa 8 MB.'; return; }
        uploadingCovers += 1;
        file.disabled = true;
        status.textContent = 'Đang tải ảnh…';
        try {
          const payload = new FormData();
          payload.append('image', selected);
          const result = await api('/api/admin/upload', 'POST', payload);
          input.value = result.image;
          image.src = result.image;
          status.textContent = 'Đã tải ảnh. Bấm Lưu ảnh bìa để áp dụng.';
        } catch (error) {
          status.textContent = error.message;
        } finally {
          uploadingCovers -= 1;
          file.disabled = false;
        }
      });
      const reset = make('button', 'btn secondary small', 'Dùng ảnh mặc định');
      reset.type = 'button';
      reset.addEventListener('click', () => { input.value = ''; file.value = ''; image.src = fallback; status.textContent = 'Bấm Lưu ảnh bìa để dùng lại ảnh mặc định.'; });
      card.append(image, label, input, fileLabel, file, reset, status);
      grid.append(card);
    }
    section.append(grid);
    const actions = make('div', 'settings-actions');
    const save = make('button', 'btn', 'Lưu ảnh bìa');
    save.type = 'button';
    const result = make('p', 'account-cover-upload-status');
    result.setAttribute('role', 'status');
    save.addEventListener('click', async () => {
      if (savingCovers || uploadingCovers) { result.textContent = 'Vui lòng chờ tải ảnh hoặc lưu xong.'; return; }
      savingCovers = true;
      const controls = [...section.querySelectorAll('input,button')];
      const covers = readCovers(section);
      controls.forEach(node => node.disabled = true);
      result.textContent = 'Đang lưu và kiểm tra đồng bộ…';
      try {
        const saved = await api('/api/admin/account-covers', 'POST', {accountGroupCovers: covers});
        if (!sameCovers(covers, saved.accountGroupCovers)) throw Error('Backend chưa xác nhận ảnh bìa đã lưu.');
        data.settings.accountGroupCovers = saved.accountGroupCovers;
        await verifyPublicCovers(covers);
        result.textContent = 'Đã lưu và xác nhận dữ liệu ảnh bìa trên trang khách.';
        toast(result.textContent);
      } catch (error) {
        result.textContent = error.message + ' Nếu vừa cập nhật, kiểm tra Render đã triển khai V3.6.';
      } finally {
        savingCovers = false;
        controls.forEach(node => node.disabled = false);
      }
    });
    actions.append(save, result);
    section.append(actions);
  }

  const originalLoadSettings = loadSettings;
  loadSettings = function (...args) { originalLoadSettings.apply(this, args); renderCoverEditor(); };
  const originalApi = api;
  api = async function (path, method = 'GET', payload) {
    if (path === '/api/admin/settings' && method === 'POST') {
      if (savingCovers) throw Error('Đang lưu ảnh bìa. Vui lòng thử lại sau khi hoàn tất.');
      if (uploadingCovers) throw Error('Ảnh bìa đang được tải lên. Chờ tải xong rồi lưu cài đặt.');
      const editor = document.getElementById('account-cover-editor');
      if (editor) {
        const covers = readCovers(editor);
        payload = { ...payload, accountGroupCovers: covers };
        const result = await originalApi(path, method, payload);
        const actual = await originalApi('/api/admin/data?covercheck=' + Date.now());
        if (!sameCovers(covers, actual.settings?.accountGroupCovers)) throw Error('Cài đặt đã gửi nhưng backend chưa lưu ảnh bìa. Cập nhật Render V3.6 rồi lưu lại.');
        await verifyPublicCovers(covers);
        return result;
      }
    }
    return originalApi(path, method, payload);
  };
  if (data?.settings) renderCoverEditor();
})();
