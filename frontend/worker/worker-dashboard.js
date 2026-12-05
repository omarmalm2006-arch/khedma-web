(() => {
    'use strict';
    const API = {
        profile: '../../backend/worker/worker-profile.php',
        portfolio: '../../backend/worker/worker-portfolio.php',
        csrf: '../../backend/auth/csrf-token.php',
        categories: '../../backend/auth/categories.php',
        logout: '../../backend/auth/logout.php'
    };
    const $ = (id) => document.getElementById(id);
    let csrfToken = '';
    let currentProfile = null;

    function showAlert(message, type = 'success') {
        const box = $('pageAlert');
        box.textContent = message;
        box.className = `alert ${type}`;
        box.hidden = false;
        box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    function setText(id, value) { $(id).textContent = value ?? '—'; }
    function setBusy(button, busy, text) {
        button.disabled = busy;
        if (busy) { button.dataset.oldText = button.textContent; button.textContent = text; }
        else { button.textContent = button.dataset.oldText || text; }
    }
    async function jsonFetch(url, options = {}) {
        const response = await fetch(url, { credentials: 'same-origin', ...options });
        let result;
        try { result = await response.json(); }
        catch { throw new Error('استجابة غير مفهومة من الخادم. تأكد أن المشروع يعمل من خلال PHP.'); }
        if (response.status === 401) { window.location.href = '../pages/login.html'; throw new Error('يجب تسجيل الدخول.'); }
        if (!response.ok || !result.success) throw new Error(result.message || 'حدث خطأ.');
        return result;
    }
    async function getCsrf() {
        const result = await jsonFetch(API.csrf);
        csrfToken = result.csrf_token;
    }
    async function loadCategories(selectedId) {
        const result = await jsonFetch(API.categories);
        const select = $('category');
        select.innerHTML = '<option value="">اختر المهنة</option>';
        (result.categories || []).forEach((category) => {
            const option = document.createElement('option');
            option.value = category.id;
            option.textContent = category.name;
            select.appendChild(option);
        });
        if (selectedId) select.value = String(selectedId);
    }
    function updateSummary(data) {
        const first = (data.full_name || 'ع').trim().charAt(0) || 'ع';
        setText('navName', data.full_name);
        setText('welcomeName', data.full_name);
        setText('summaryName', data.full_name);
        setText('summaryJob', data.category_name || 'لم تحدد المهنة');
        setText('summaryLocation', data.location || 'غير محدد');
        setText('summaryExperience', `${data.experience_years ?? 0} سنة`);
        setText('summaryPrice', data.starting_price != null ? `${data.starting_price} جنيه` : 'غير محدد');
        setText('navAvatar', first);
        setText('profileAvatar', first);
        const status = $('approvalStatus');
        const labels = { pending: 'طلبك قيد المراجعة', approved: 'حسابك معتمد', rejected: 'طلبك مرفوض' };
        status.textContent = labels[data.approval_status] || data.approval_status || 'حالة غير محددة';
        status.className = `status-pill ${data.approval_status || ''}`;
    }
    function fillForm(data) {
        $('fullName').value = data.full_name || '';
        $('phone').value = data.phone || '';
        $('email').value = data.email || '';
        $('location').value = data.location || '';
        $('experience').value = data.experience_years ?? 0;
        $('startingPrice').value = data.starting_price ?? '';
        $('addressDetails').value = data.address_details || '';
        $('bio').value = data.bio || '';
    }
    function renderPortfolio(images) {
        const grid = $('portfolioGrid');
        grid.replaceChildren();
        if (!images || images.length === 0) {
            const empty = document.createElement('p');
            empty.className = 'empty-state';
            empty.textContent = 'لسه مفيش صور في معرض أعمالك. ابدأ بإضافة أول صورة.';
            grid.appendChild(empty);
            return;
        }
        images.forEach((image) => {
            const card = document.createElement('article');
            card.className = 'portfolio-item';
            const img = document.createElement('img');
            img.src = image.image_path;
            img.alt = 'صورة من أعمال العامل';
            img.loading = 'lazy';
            const remove = document.createElement('button');
            remove.type = 'button';
            remove.className = 'delete-image';
            remove.textContent = 'حذف الصورة';
            remove.addEventListener('click', () => deleteImage(image.id, remove));
            card.append(img, remove);
            grid.appendChild(card);
        });
    }
    async function loadDashboard() {
        const result = await jsonFetch(API.profile);
        currentProfile = result.data;
        await loadCategories(currentProfile.category_id);
        fillForm(currentProfile);
        updateSummary(currentProfile);
        renderPortfolio(currentProfile.portfolio || []);
    }
    $('profileForm').addEventListener('submit', async (event) => {
        event.preventDefault();
        const button = $('saveProfileBtn');
        const payload = {
            full_name: $('fullName').value.trim(),
            phone: $('phone').value.trim(),
            category_id: $('category').value,
            location: $('location').value.trim(),
            experience_years: $('experience').value,
            starting_price: $('startingPrice').value.trim(),
            address_details: $('addressDetails').value.trim(),
            bio: $('bio').value.trim()
        };
        setBusy(button, true, 'جارٍ الحفظ...');
        try {
            const result = await jsonFetch(API.profile, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken, 'Accept': 'application/json' },
                body: JSON.stringify(payload)
            });
            showAlert(result.message || 'تم حفظ التعديلات بنجاح.');
            await loadDashboard();
        } catch (error) { showAlert(error.message, 'error'); }
        finally { setBusy(button, false, 'حفظ التعديلات'); }
    });
    $('portfolioInput').addEventListener('change', async (event) => {
        const file = event.target.files[0];
        if (!file) return;
        if (file.size > 5 * 1024 * 1024) { showAlert('الحد الأقصى لحجم الصورة 5 ميجابايت.', 'error'); event.target.value = ''; return; }
        const form = new FormData();
        form.append('action', 'upload');
        form.append('image', file);
        try {
            const result = await jsonFetch(API.portfolio, { method: 'POST', headers: { 'X-CSRF-Token': csrfToken, 'Accept': 'application/json' }, body: form });
            showAlert(result.message);
            await loadDashboard();
        } catch (error) { showAlert(error.message, 'error'); }
        finally { event.target.value = ''; }
    });
    async function deleteImage(imageId, button) {
        if (!window.confirm('هل أنت متأكد من حذف هذه الصورة؟')) return;
        button.disabled = true;
        const form = new FormData();
        form.append('action', 'delete');
        form.append('image_id', imageId);
        try {
            const result = await jsonFetch(API.portfolio, { method: 'POST', headers: { 'X-CSRF-Token': csrfToken, 'Accept': 'application/json' }, body: form });
            showAlert(result.message);
            await loadDashboard();
        } catch (error) { showAlert(error.message, 'error'); button.disabled = false; }
    }
    $('logoutBtn').addEventListener('click', async () => {
        try {
            await fetch(API.logout, { method: 'POST', credentials: 'same-origin', headers: { 'X-CSRF-Token': csrfToken } });
        } finally { window.location.href = '../pages/login.html'; }
    });
    (async () => {
        try { await getCsrf(); await loadDashboard(); }
        catch (error) { showAlert(error.message, 'error'); }
    })();
})();
