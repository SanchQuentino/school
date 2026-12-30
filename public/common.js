
const token = localStorage.getItem('token')
if (!token) {
  window.location.href = 'index.html'
}

/*Xoa token va quay ve trang dang nhap*/
function logout() {
  localStorage.removeItem('token')
  window.location.href = 'index.html'
}

async function api(path, options = {}) {
  
  const currentToken = localStorage.getItem('token')
  if (!currentToken) {
    logout()
    throw new Error('Chua dang nhap')
  }
  const res = await fetch(path, {
    ...options,
    headers: {
      ...options.headers,
      'Authorization': 'Bearer ' + currentToken
    }
  })
  if (res.status === 401) {
    logout()
    throw new Error('Het phien dang nhap')
  }
  const data = await res.json()
  return { res, data }
}

/*Tao mot the chua chu. Dung textContent nen the HTML trong du lieu khong chay duoc*/
function cell(tag, text) {
  const el = document.createElement(tag)
  el.textContent = text
  return el
}

/*Ten va vai tro o thanh tren. Link co class admin-link chi hien voi admin*/
function showUser(me) {
  document.getElementById('user-name').textContent = me.name
  document.getElementById('user-role').textContent = me.role === 'admin' ? 'Quản trị' : 'Giáo viên'
  document.getElementById('user-avatar').textContent = me.name.charAt(0).toUpperCase()
  document.querySelectorAll('.admin-link').forEach(el => { el.hidden = me.role !== 'admin' })
}

const logoutButton = document.getElementById('logout-button')
if (logoutButton) {
  logoutButton.addEventListener('click', logout)
}

/*Link Quan tri mac dinh an, chi hien khi /me tra ve role admin*/
async function showAdminMenu() {
  const teacherLink = document.getElementById('teacher-link')
  if (!teacherLink) return /*trang khong co link nay, vi du class.html*/
  try {
    const { res, data } = await api('/me')
    if (res.ok && data.role === 'admin') {
      teacherLink.hidden = false
    }
  } catch (err) {
    console.error(err)
  }
}

if (token) showAdminMenu()
