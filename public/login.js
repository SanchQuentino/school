/* 1. Tim cac the bang id */
const form = document.getElementById('login-form')
const usernameInput = document.getElementById('username')
const passwordInput = document.getElementById('password')
const button = document.getElementById('login-button')
const message = document.getElementById('message')

/* 2. Bat su kien gui form */
form.addEventListener('submit', async (event) => {
  event.preventDefault() /*chan trinh duyet tai lai trang*/

  const username = usernameInput.value.trim()
  const password = passwordInput.value

  button.disabled = true /*tranh bam nhieu lan khi dang cho API*/
  message.textContent = 'Dang dang nhap...'

  try {
    /* 3. Goi API, giong Postman: POST + raw JSON */
    const res = await fetch('/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    })

    /* 4. Doc ket qua */
    const data = await res.json()
    if (res.ok) {
      localStorage.setItem('token', data.token)
      message.textContent = 'Xin chao ' + data.teacher_name
      passwordInput.value = ''
    } else {
      message.textContent = data.error || 'Dang nhap that bai'
    }
  } catch (err) {
    /* server tat, mat mang, hoac server tra ve khong phai JSON */
    console.error(err)
    message.textContent = 'Khong ket noi duoc may chu'
  } finally {
    button.disabled = false
  }
})
