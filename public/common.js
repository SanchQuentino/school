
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

const logoutButton = document.getElementById('logout-button')
if (logoutButton) {
  logoutButton.addEventListener('click', logout)
}
