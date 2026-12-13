const form = document.getElementById('login-form')
const usernameInput = document.getElementById('username')
const passwordInput = document.getElementById('password')
const button = document.getElementById('login-button')
const message = document.getElementById('message')


form.addEventListener('submit', async (event) => {
  event.preventDefault() 

  const username = usernameInput.value.trim()
  const password = passwordInput.value

  button.disabled = true 
  message.textContent = 'Dang dang nhap...'

  try {
    
    const res = await fetch('/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    })

    const data = await res.json()
    if (res.ok) {
      localStorage.setItem('token', data.token)
      window.location.href = 'send.html' /*dang nhap xong thi sang trang gui tin*/
      return
    } else {
      message.textContent = data.error || 'Dang nhap that bai'
    }
  } catch (err) {
    console.error(err)
    message.textContent = 'Khong ket noi duoc may chu'
  } finally {
    button.disabled = false
  }
})
