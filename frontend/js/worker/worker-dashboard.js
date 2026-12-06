
(() => {
  'use strict';

  const API = '../../../backend/requests/';
  const $ = id => document.getElementById(id);

  let csrf = '';

  const labels = {
    pending: 'قيد الانتظار',
    accepted: 'مقبول',
    rejected: 'مرفوض',
    completed: 'مكتمل',
    cancelled: 'ملغي'
  };

  async function call(url, options = {}) {
    const r = await fetch(url, {
      credentials: 'same-origin',
      ...options
    });

    let d;

    try {
      d = await r.json();
    } catch {
      throw Error('استجابة غير صحيحة من الخادم');
    }

    if (r.status === 401) {
      location.replace('../login.html');
      throw Error('سجّل الدخول أولاً');
    }

    if (!r.ok || !d.success) {
      throw Error(d.message || 'حدث خطأ');
    }

    return d;
  }

  function alertMsg(msg, error = false) {
    $('alert').textContent = msg;
    $('alert').className = error ? 'alert error' : 'alert';
    $('alert').hidden = false;
  }

  function render(items) {
    const keys = [
      'pending',
      'accepted',
      'rejected',
      'completed',
      'cancelled'
    ];

    $('stats').innerHTML = [
      ['كل الطلبات', items.length],
      ...keys.map(k => [
        labels[k],
        items.filter(x => x.status === k).length
      ])
    ]
      .map(([l, n]) =>
        '<div class="stat"><span>' +
        l +
        '</span><strong>' +
        n +
        '</strong></div>'
      )
      .join('');

    const root = $('requests');
    root.replaceChildren();

    if (!items.length) {
      root.innerHTML =
        '<div class="empty">لا توجد طلبات حتى الآن.</div>';
      return;
    }

    items.forEach(item => {
      const card = document.createElement('article');
      card.className = 'request';

      const title = document.createElement('h3');
      title.textContent = item.service_name || 'طلب خدمة';

      const status = document.createElement('span');
      status.className = 'status ' + item.status;
      status.textContent = labels[item.status] || item.status;

      const meta = document.createElement('div');
      meta.className = 'meta';
      meta.textContent =
        'العميل: ' + item.customer_name +
        ' | المكان: ' + item.service_location +
        ' | التاريخ: ' + item.created_at +
        (item.customer_phone
          ? ' | الهاتف: ' + item.customer_phone
          : '');

      card.append(title, status, meta);

      if (item.description) {
        const description = document.createElement('p');
        description.className = 'request-description';
        description.textContent = 'تفاصيل الطلب: ' + item.description;
        card.append(description);
      }

      const actions = document.createElement('div');
      actions.className = 'actions';

      const add = (label, next, cls) => {
        const b = document.createElement('button');
        b.textContent = label;
        b.className = cls || '';
        b.addEventListener('click', () => update(item.id, next, b));
        actions.append(b);
      };

      if (item.status === 'pending') {
        add('قبول الطلب', 'accepted');
        add('رفض الطلب', 'rejected', 'reject');
      }

      if (item.status === 'accepted') {
        add('تحديد كمكتمل', 'completed', 'complete');
      }

      if (actions.childElementCount) {
        card.append(actions);
      }

      root.append(card);
    });
  }

  async function load() {
    const d = await call(API + 'list.php');
    render(d.data || []);
  }

  async function update(id, status, button) {
    button.disabled = true;

    try {
      await call(API + 'update-status.php', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          request_id: id,
          status: status,
          csrf_token: csrf
        })
      });

      alertMsg('تم تحديث حالة الطلب.');
      await load();

    } catch (e) {
      alertMsg(e.message, true);
      button.disabled = false;
    }
  }

  $('refreshBtn').addEventListener('click', () =>
    load().catch(e => alertMsg(e.message, true))
  );

  // Re-check after browser Back/Forward restores this page.
  window.addEventListener('pageshow', event => {
    if (event.persisted) {
      location.reload();
    }
  });

  // Check worker session before loading dashboard data.
  (async () => {
    try {
      const response = await fetch(
        '../../../backend/auth/check-session.php',
        {
          credentials: 'same-origin',
          cache: 'no-store'
        }
      );

      if (!response.ok) {
        throw Error('تعذر التحقق من تسجيل الدخول. حاول مرة أخرى.');
      }

      const session = await response.json();

      if (
        session.logged_in !== true ||
        session.user_role !== 'worker'
      ) {
        location.replace('../login.html');
        return;
      }

      const token = await call(
        '../../../backend/auth/csrf-token.php'
      );

      csrf = token.csrf_token;

      await load();

    } catch (e) {
      alertMsg(e.message, true);
    }
  })();

})();
