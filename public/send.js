const form = document.getElementById('send-form')
const classSelect = document.getElementById('class-select')
const titleInput = document.getElementById('title')
const contentInput = document.getElementById('content')
const sendButton = document.getElementById('send-button')
const message = document.getElementById('message')
/* token, logout(), api() va nut Dang xuat nam trong common.js (nap truoc file nay) */

async function loadClasses() {
  try {
    const { res, data } = await api('/me/classes')
    if (!res.ok) {
      message.textContent = data.error || 'Khong tai duoc danh sach lop'
      return
    }
    if (data.length === 0) {
      message.textContent = 'Ban chua phu trach lop nao'
      sendButton.disabled = true
      return
    }
    for (const c of data) {
      const option = document.createElement('option')
      option.value = c.id        
      option.textContent = c.name
      classSelect.appendChild(option)
    }
  } catch (err) {
    console.error(err)
    if (token) message.textContent = 'Khong ket noi duoc may chu'
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault()
  sendButton.disabled = true
  message.textContent = 'Dang gui...'
  try {
    const { res, data } = await api('/message', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        class_id: classSelect.value,
        title: titleInput.value.trim(),
        content: contentInput.value.trim()
      })
    })
    if (res.ok) {
      message.textContent = 'Da gui toi ' + data.recipients + ' phu huynh'
      titleInput.value = ''
      contentInput.value = ''
    } else {
      message.textContent = data.error || 'Gui that bai'
    }
  } catch (err) {
    console.error(err)
    message.textContent = 'Khong ket noi duoc may chu'
  } finally {
    sendButton.disabled = false
  }
})

if (token) loadClasses()
