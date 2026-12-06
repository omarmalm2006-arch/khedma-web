(() => {
'use strict';

const $ = id => document.getElementById(id);
// Name and email are read-only profile information; only editable fields belong here.
const formFields = ['phone', 'category', 'location', 'experience', 'addressDetails', 'bio'];
let csrf = '';
let isEditing = false;

async function call(url, options = {}) {
    const response = await fetch(url, { credentials: 'same-origin', ...options });
    let data;

    try {
        data = await response.json();
    } catch {
        throw Error('استجابة غير صحيحة من الخادم');
    }

    if (response.status === 401) {
        location.href = '../login.html';
        throw Error('سجّل الدخول أولاً');
    }

    if (!response.ok || !data.success) {
        throw Error(data.message || 'حدث خطأ');
    }

    return data;
}

function message(text, isError = false) {
    $('alert').textContent = text;
    $('alert').className = isError ? 'error' : '';
    $('alert').hidden = false;
}

function setEditing(enabled) {
    isEditing = enabled;

    formFields.forEach(id => {
        $(id).disabled = !enabled;
    });

    // Keep these fields disabled even while the rest of the form is being edited.
    $('fullName').disabled = true;
    $('email').disabled = true;

    $('editBtn').hidden = enabled;
    $('saveBtn').hidden = !enabled;
    $('saveBtn').disabled = !enabled;
}

async function load() {
    const [profileResponse, categoriesResponse] = await Promise.all([
        call('../../../backend/worker/worker-profile.php'),
        call('../../../backend/auth/categories.php')
    ]);

    const profile = profileResponse.data;

    $('fullName').value = profile.full_name || '';
    $('phone').value = profile.phone || '';
    $('email').value = profile.email || '';
    $('location').value = profile.location || '';
    $('experience').value = profile.experience_years ?? 0;
    $('addressDetails').value = profile.address_details || '';
    $('bio').value = profile.bio || '';

    const categorySelect = $('category');
    categorySelect.replaceChildren();

    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = 'اختر المهنة';
    categorySelect.appendChild(placeholder);

    (categoriesResponse.categories || []).forEach(category => {
        const option = document.createElement('option');
        option.value = category.id;
        option.textContent = category.name;
        categorySelect.appendChild(option);
    });

    categorySelect.value = String(profile.category_id || '');
    setEditing(false);
}

$('editBtn').addEventListener('click', () => {
    $('alert').hidden = true;
    setEditing(true);
});

$('profileForm').addEventListener('submit', async event => {
    event.preventDefault();

    if (!isEditing) return;

    const saveButton = $('saveBtn');
    saveButton.disabled = true;

    try {
        const data = await call('../../../backend/worker/worker-profile.php', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRF-Token': csrf
            },
            body: JSON.stringify({
                phone: $('phone').value.trim(),
                category_id: $('category').value,
                location: $('location').value.trim(),
                experience_years: $('experience').value,
                address_details: $('addressDetails').value.trim(),
                bio: $('bio').value.trim()
            })
        });

        message(data.message || 'تم حفظ التعديلات بنجاح.');
        setEditing(false);
    } catch (error) {
        message(error.message, true);
        saveButton.disabled = false;
    }
});

(async () => {
    try {
        const tokenResponse = await call('../../../backend/auth/csrf-token.php');
        csrf = tokenResponse.csrf_token;
        await load();
    } catch (error) {
        message(error.message, true);
    }
})();
})();