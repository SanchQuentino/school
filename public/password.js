const form = document.getElementById('password-form')
const oldInput = document.getElementById('old-password')
const newInput = document.getElementById('new-password')
const repeatInput = document.getElementById('repeat-password')
const saveButton = document.getElementById('save-button')
const message = document.getElementById('message')

async function loadUser() {
  try {
    const { res, data } = await api('/me')
    if (res.ok) showUser(data)
  } catch (err) {
    console.error(err)
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault()
  if (newInput.value !== repeatInput.value) {
    message.textContent = 'Hai lần nhập mật khẩu mới không giống nhau'
    return
  }
  saveButton.disabled = true
  message.textContent = 'Đang lưu...'
  try {
    const { res, data } = await api('/me/password', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ old_password: oldInput.value, new_password: newInput.value })
    })
    if (res.ok) {
      /*Token cu vua het hieu luc, phai luu token moi thi moi khong bi dang xuat*/
      localStorage.setItem('token', data.token)
      form.reset()
      message.textContent = 'Đã đổi mật khẩu. Các thiết bị khác phải đăng nhập lại.'
    } else {
      message.textContent = data.error || 'Đổi mật khẩu thất bại'
    }
  } catch (err) {
    console.error(err)
    message.textContent = 'Không kết nối được máy chủ'
  } finally {
    saveButton.disabled = false
  }
})

if (token) loadUser()
