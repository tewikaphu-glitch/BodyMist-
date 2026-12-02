/* ==========================================================
   Body Scent — script.js (ใช้ร่วมกันทุกหน้า)
   ใส่ในทุกหน้าก่อนปิด </body> หรือใช้ <script src="script.js" defer></script>
   ตัวสคริปต์จะตรวจว่าหน้าไหนมี element อะไร แล้วทำงานเฉพาะส่วนของหน้านั้น
   ========================================================== */

(function () {
  'use strict';

  /* ---------- ค่าตั้งต้น ---------- */
  var APPS_SCRIPT_URL =
    'https://script.google.com/macros/s/AKfycbyWJG5TB6U3vzPcqzO8s3t8DnFshJJ2xjw4TthcKOMLvVQ9MIYIeFcuog1lavqY7ygP/exec';

  var SHEET_CSV_URL =
    'https://docs.google.com/spreadsheets/d/e/2PACX-1vRr7I5180d_Yh1DkBGfe43bA_vPC4n5Fdpwdw4VfCyAd7IbvKlrRv4CqwbjjcPLGv53k8PJprQRn2n6/pub?gid=0&single=true&output=csv';

  var MOODS = [
    { key: 'all', label: 'ทั้งหมด' },
    { key: 'fresh', label: 'Fresh' },
    { key: 'sweet', label: 'Sweet' },
    { key: 'confident', label: 'Confident' },
    { key: 'romance', label: 'Romance' }
  ];

  /* ---------- ตัวช่วย ---------- */
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function formatPrice(n) {
    return Number(n).toLocaleString('th-TH') + ' บาท';
  }

  function moodLabel(key) {
    for (var i = 0; i < MOODS.length; i++) {
      if (MOODS[i].key === key) return MOODS[i].label;
    }
    return key;
  }

  /* ==========================================================
     1) หน้า product.html — การ์ดสินค้า + ปุ่มกรอง mood
     ========================================================== */
  function initProductPage() {
    var list = document.getElementById('product-list');
    var bar = document.getElementById('filter-bar');
    if (!list || !bar) return;

    var products = [];
    var currentMood = 'all';

    // mood เริ่มต้นจาก ?mood=xxx (ถ้าไม่ตรงกับที่มี ใช้ "ทั้งหมด")
    var wanted = (new URLSearchParams(window.location.search).get('mood') || '').toLowerCase();
    for (var i = 0; i < MOODS.length; i++) {
      if (MOODS[i].key === wanted) currentMood = wanted;
    }

    function buildFilterBar() {
      bar.textContent = '';
      MOODS.forEach(function (m) {
        var btn = el('button', 'filter-btn', m.label);
        btn.type = 'button';
        btn.setAttribute('data-mood', m.key);
        btn.addEventListener('click', function () {
          currentMood = m.key;
          updateActiveButton();
          renderProducts();
        });
        bar.appendChild(btn);
      });
      updateActiveButton();
    }

    function updateActiveButton() {
      var btns = bar.querySelectorAll('.filter-btn');
      for (var i = 0; i < btns.length; i++) {
        var active = btns[i].getAttribute('data-mood') === currentMood;
        btns[i].classList.toggle('is-active', active);
        btns[i].setAttribute('aria-pressed', active ? 'true' : 'false');
      }
    }

    function buildOrderUrl(p) {
      // ชื่อที่ส่งไปช่อง items: ชื่อสินค้า + ไซส์ (ถ้ามี)
      var itemText = p.size ? p.name + ' ' + p.size : p.name;
      return 'order.html?item=' + encodeURIComponent(itemText) +
        '&price=' + encodeURIComponent(p.price);
    }

    function buildCard(p) {
      var card = el('article', 'card mood-' + p.mood);

      var imgWrap = el('div', 'card__img');
      var img = document.createElement('img');
      img.src = p.image;
      img.alt = p.name;
      img.loading = 'lazy';
      imgWrap.appendChild(img);

      var body = el('div', 'card__body');
      body.appendChild(el('h3', 'card__title', p.name));

      var meta = el('p', 'card__meta mood-dot', moodLabel(p.mood) + (p.size ? ' · ' + p.size : ''));
      body.appendChild(meta);

      var foot = el('div', 'card__foot');
      foot.appendChild(el('span', 'price', formatPrice(p.price)));

      var buy = el('a', 'btn btn--small', 'สั่งซื้อ');
      buy.href = buildOrderUrl(p);
      foot.appendChild(buy);

      body.appendChild(foot);
      card.appendChild(imgWrap);
      card.appendChild(body);
      return card;
    }

    function renderProducts() {
      list.textContent = '';
      var shown = products.filter(function (p) {
        return currentMood === 'all' || p.mood === currentMood;
      });
      if (!shown.length) {
        list.appendChild(el('p', 'text-soft', 'ยังไม่มีสินค้าในหมวดนี้'));
        return;
      }
      shown.forEach(function (p) { list.appendChild(buildCard(p)); });
    }

    buildFilterBar();

    fetch('products.json')
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (data) {
        products = data;
        renderProducts();
      })
      .catch(function (err) {
        console.error(err);
        list.textContent = '';
        list.appendChild(el('p', 'form-message', 'โหลดข้อมูลสินค้าไม่สำเร็จ กรุณารีเฟรชหน้าอีกครั้ง'));
      });
  }

  /* ==========================================================
     2) หน้า order.html — เติมฟอร์มอัตโนมัติ + ส่งคำสั่งซื้อ
     ========================================================== */
  function initOrderPage() {
    var form = document.getElementById('orderForm');
    if (!form) return;

    var itemsEl = document.getElementById('items');
    var totalEl = document.getElementById('total');

    // อ่าน item และ price จาก URL แล้วเติมทั้งสองช่อง
    var params = new URLSearchParams(window.location.search);
    var item = params.get('item');
    var price = params.get('price');
    if (itemsEl && item !== null) itemsEl.value = item;
    if (totalEl && price !== null) totalEl.value = price;

    form.addEventListener('submit', function (e) {
      e.preventDefault();

      var payload = {
        customerName: document.getElementById('customerName').value,
        contact: document.getElementById('contact').value,
        items: document.getElementById('items').value,
        total: document.getElementById('total').value,
        note: document.getElementById('note').value
      };

      // กันกดซ้ำระหว่างส่ง
      var submitBtn = form.querySelector('[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;

      fetch(APPS_SCRIPT_URL, {
        method: 'POST',
        body: JSON.stringify(payload)
      })
      .then(function () { window.location.href = 'thankyou.html'; })
      .catch(function (error) {
        console.error(error);
        alert('เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง');
        if (submitBtn) submitBtn.disabled = false;
      });
    });
  }

  /* ==========================================================
     3) หน้า admin.html — ตารางคำสั่งซื้อจาก Google Sheet (CSV)
     ========================================================== */

  // parse CSV เอง: รองรับค่าในเครื่องหมายคำพูด, "" แทน ", และขึ้นบรรทัดใหม่ในช่อง
  function parseCSV(text) {
    var rows = [];
    var row = [];
    var field = '';
    var inQuotes = false;

    if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1); // ตัด BOM

    for (var i = 0; i < text.length; i++) {
      var c = text[i];

      if (inQuotes) {
        if (c === '"') {
          if (text[i + 1] === '"') { field += '"'; i++; }
          else { inQuotes = false; }
        } else {
          field += c;
        }
      } else if (c === '"') {
        inQuotes = true;
      } else if (c === ',') {
        row.push(field); field = '';
      } else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(field); field = '';
        rows.push(row); row = [];
      } else {
        field += c;
      }
    }
    // แถวสุดท้ายที่ไม่มีขึ้นบรรทัดใหม่ปิดท้าย
    if (field !== '' || row.length) { row.push(field); rows.push(row); }

    // ตัดแถวว่าง
    return rows.filter(function (r) {
      return r.some(function (cell) { return cell.trim() !== ''; });
    });
  }

  function initAdminPage() {
    var tbody = document.querySelector('#ordersTable tbody');
    if (!tbody) return;

    function showMessage(text) {
      tbody.textContent = '';
      var tr = document.createElement('tr');
      var td = el('td', null, text);
      td.colSpan = 6;
      tr.appendChild(td);
      tbody.appendChild(tr);
    }

    showMessage('กำลังโหลดข้อมูล...');

    // ใส่ตัวเลขท้าย URL กันเบราว์เซอร์จำข้อมูลเก่า
    fetch(SHEET_CSV_URL + '&_=' + Date.now())
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.text();
      })
      .then(function (text) {
        var rows = parseCSV(text);

        // ถ้าแถวแรกเป็นหัวตาราง (คอลัมน์ A ไม่ได้ขึ้นต้นด้วยตัวเลขวันที่) ให้ข้ามไป
        if (rows.length && !/^\d/.test(rows[0][0].trim())) rows.shift();

        if (!rows.length) {
          showMessage('ยังไม่มีคำสั่งซื้อ');
          return;
        }

        rows.reverse(); // รายการล่าสุดขึ้นก่อน

        tbody.textContent = '';
        rows.forEach(function (r) {
          var tr = document.createElement('tr');
          for (var i = 0; i < 6; i++) {
            tr.appendChild(el('td', null, r[i] !== undefined ? r[i] : ''));
          }
          tbody.appendChild(tr);
        });
      })
      .catch(function (err) {
        console.error(err);
        showMessage('โหลดข้อมูลไม่สำเร็จ กรุณารีเฟรชหน้าอีกครั้ง');
      });
  }

  /* ---------- เริ่มทำงาน ---------- */
  function init() {
    initProductPage();
    initOrderPage();
    initAdminPage();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
