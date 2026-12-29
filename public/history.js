
const list = document.getElementById('list')
const detail = document.getElementById('detail')
const message = document.getElementById('message')

function formatTime(value) {
  return new Date(value).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })
}

function cell(tag, text) {
  const el = document.createElement(tag)
  el.textContent = text
  return el
}

async function loadMessages() {
  message.textContent = 'Dang tai...'
  try {
    const { res, data } = await api('/message')
    if (!res.ok) {
      message.textContent = data.error || 'Khong tai duoc danh sach tin'
      return
    }
    if (data.length === 0) {
      message.textContent = 'Ban chua gui tin nao'
      return
    }
    message.textContent = ''
    for (const m of data) {
      
      const item = document.createElement('button')
      item.type = 'button'
      item.className = 'message-item'

      const title = document.createElement('strong')
      title.textContent = m.title
      const info = document.createElement('div')
      info.textContent = 'Lop ' + m.class_name + ' · ' + m.recipients + ' nguoi nhan · ' + formatTime(m.created_at)

      item.appendChild(title)
      item.appendChild(info)
      
      item.addEventListener('click', () => {
        document.querySelectorAll('.message-item.selected').forEach(el => el.classList.remove('selected'))
        item.classList.add('selected')
        loadDetail(m)
      })
      list.appendChild(item)
    }
  } catch (err) {
    console.error(err)
    message.textContent = 'Khong ket noi duoc may chu'
  }
}


async function loadDetail(m) {
  detail.textContent = 'Dang tai...'
  try {
    const { res, data } = await api('/message/' + m.id + '/deliveries')
    if (!res.ok) {
      detail.textContent = data.error || 'Khong tai duoc chi tiet'
      return
    }
    detail.textContent = ''
    detail.appendChild(cell('h3', m.title))
    detail.appendChild(cell('p', m.content))

    if (data.deliveries.length === 0) {
      detail.appendChild(cell('p', 'Tin nay chua gui toi phu huynh nao'))
      return
    }

    const table = document.createElement('table')
    const headRow = document.createElement('tr')
    for (const h of ['Phu huynh', 'So dien thoai', 'Kenh', 'Trang thai', 'Gio gui']) {
      headRow.appendChild(cell('th', h))
    }
    table.appendChild(headRow)

    for (const d of data.deliveries) {
      const row = document.createElement('tr')
      row.appendChild(cell('td', d.parent_name))
      row.appendChild(cell('td', d.phone))
      row.appendChild(cell('td', d.channel === 'zalo' ? 'Zalo' : 'SMS'))
      row.appendChild(cell('td', d.status))
      row.appendChild(cell('td', d.sent_at ? formatTime(d.sent_at) : 'chua gui'))
      table.appendChild(row)
    }
    detail.appendChild(table)
  } catch (err) {
    console.error(err)
    detail.textContent = 'Khong ket noi duoc may chu'
  }
}

if (token) loadMessages()
