const list = document.getElementById('list')
const message = document.getElementById('message')
/* token, logout(), api(), cell() nam trong common.js (nap truoc file nay) */

/*Chi xet co tu choi cua kenh dang chon, giong POST /message*/
function isOptedOut(p) {
  return p.channel === 'zalo' ? p.zalo_opt_out : p.sms_opt_out
}

async function loadParents() {
  message.textContent = 'Dang tai...'
  try {
    const { res, data } = await api('/parent')
    if (!res.ok) {
      message.textContent = data.error || 'Khong tai duoc danh sach phu huynh'
      return
    }
    if (data.length === 0) {
      message.textContent = 'Chua co phu huynh nao'
      return
    }
    message.textContent = ''

    const table = document.createElement('table')
    const headRow = document.createElement('tr')
    for (const h of ['Phu huynh', 'So dien thoai', 'Kenh', 'Nhan tin']) {
      headRow.appendChild(cell('th', h))
    }
    table.appendChild(headRow)

    for (const p of data) {
      const row = document.createElement('tr')
      row.appendChild(cell('td', p.name))
      row.appendChild(cell('td', p.phone))
      row.appendChild(cell('td', p.channel === 'zalo' ? 'Zalo' : 'SMS'))
      row.appendChild(cell('td', isOptedOut(p) ? 'Da tu choi' : 'Co'))
      table.appendChild(row)
    }
    list.appendChild(table)
  } catch (err) {
    console.error(err)
    message.textContent = 'Khong ket noi duoc may chu'
  }
}

if (token) loadParents()
