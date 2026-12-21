/* ─── Пользователи (TEST): берётся из gate.js, без SQL ─── */

function roleTitleOf(entry) {
  if (entry.roleTitle) return entry.roleTitle;
  if (typeof roleLabel === 'function') return roleLabel(entry.role || 'user');
  return entry.role || 'Игрок';
}

function loadUsers() {
  var list = document.getElementById('usersList');
  if (!list) return;

  var codes = (window.STFLOOD_GATE && Array.isArray(window.STFLOOD_GATE.CODES))
    ? window.STFLOOD_GATE.CODES
    : [];

  if (!codes.length) {
    list.innerHTML = '<div class="users-loading">Пока нет пользователей</div>';
    return;
  }

  list.innerHTML = '';
  codes.forEach(function (u) {
    var row = document.createElement('div');
    row.className = 'users-row';

    var name = u.name || 'Без имени';
    var avatar = u.avatar || '';
    var role = roleTitleOf(u);

    row.innerHTML =
      '<span class="users-row-av">' + avatarHtml(avatar, 38) + '</span>' +
      '<span class="users-row-name">' + esc(name) + '</span>' +
      '<span class="users-row-meta">' +
        '<span class="users-row-admin">' + esc(role) + '</span>' +
      '</span>';

    if (u.description) {
      row.innerHTML += '<span class="users-row-desc">' + esc(u.description) + '</span>';
    }

    list.appendChild(row);
  });
}

document.addEventListener('DOMContentLoaded', loadUsers);
