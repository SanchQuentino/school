const classSelect = document.getElementById('class-select')
const message = document.getElementById('message')
const content = document.getElementById('content')
/* token, logout(), api(), cell(), showUser() nam trong common.js (nap truoc file nay) */

/*Lop dang xem nam tren dia chi: class.html?id=1*/
const classId = Number(new URLSearchParams(window.location.search).get('id'))

/*API tra moi dong mot cap hoc sinh - phu huynh, gom lai thanh moi hoc sinh mot muc*/
function groupByStudent(rows) {
  const students = new Map()
  for (const r of rows) {
    if (!students.has(r.student_id)) {
      students.set(r.student_id, { name: r.student_name, parents: [] })
    }
    if (r.parent_id !== null) students.get(r.student_id).parents.push(r)
  }
  return [...students.values()]
}

/*Chi xet co tu choi cua kenh dang chon, giong POST /message*/
function receiveText(p) {
  const optedOut = p.channel === 'zalo' ? p.zalo_opt_out : p.sms_opt_out
  return optedOut ? 'Đã từ chối' : 'Có'
}

function renderStudents(students) {
  const table = document.createElement('table')
  const headRow = document.createElement('tr')
  for (const h of ['STT', 'Họ và tên', 'Phụ huynh', 'Quan hệ', 'Số điện thoại', 'Kênh', 'Nhận tin']) {
    headRow.appendChild(cell('th', h))
  }
  table.appendChild(headRow)

  students.forEach((s, index) => {
    const row = document.createElement('tr')
    const number = cell('td', index + 1)
    const name = cell('td', s.name)
    row.append(number, name)

    if (s.parents.length === 0) {
      const empty = cell('td', 'Chưa có phụ huynh')
      empty.colSpan = 5
      row.appendChild(empty)
      table.appendChild(row)
      return
    }

    /*Hoc sinh co nhieu phu huynh: o STT va ten keo dai qua cac dong*/
    number.rowSpan = s.parents.length
    name.rowSpan = s.parents.length
    s.parents.forEach((p, i) => {
      const target = i === 0 ? row : document.createElement('tr')
      target.append(
        cell('td', p.parent_name),
        cell('td', p.relationship),
        cell('td', p.phone),
        cell('td', p.channel === 'zalo' ? 'Zalo' : 'SMS'),
        cell('td', receiveText(p))
      )
      table.appendChild(target)
    })
  })
  content.appendChild(table)
}

async function loadStudents(id) {
  const { res, data } = await api('/class/' + id + '/students')
  if (!res.ok) {
    message.textContent = data.error || 'Không tải được danh sách học sinh'
    return
  }
  const students = groupByStudent(data)
  document.getElementById('class-size').textContent = students.length
  message.textContent = students.length === 0 ? 'Lớp chưa có học sinh' : ''
  if (students.length > 0) renderStudents(students)
}

async function loadPage() {
  message.textContent = 'Đang tải...'
  try {
    const { res: meRes, data: me } = await api('/me')
    if (!meRes.ok) {
      message.textContent = me.error || 'Không tải được thông tin người dùng'
      return
    }
    showUser(me)

    /*Admin xem moi lop, giao vien chi xem lop minh*/
    const isAdmin = me.role === 'admin'
    const { res, data: classes } = await api(isAdmin ? '/class' : '/me/classes')
    if (!res.ok) {
      message.textContent = classes.error || 'Không tải được danh sách lớp'
      return
    }
    if (classes.length === 0) {
      message.textContent = isAdmin ? 'Chưa có lớp nào' : 'Bạn chưa phụ trách lớp nào'
      return
    }
    classes.sort((a, b) => a.name.localeCompare(b.name, 'vi', { numeric: true }))
    for (const c of classes) {
      const option = cell('option', c.name)
      option.value = c.id
      classSelect.appendChild(option)
    }

    /*Khong co ?id= thi mo lop dau tien*/
    const current = classId ? classes.find(c => c.id === classId) : classes[0]
    if (!current) {
      classSelect.selectedIndex = -1
      message.textContent = 'Không tìm thấy lớp, hoặc lớp không thuộc bạn phụ trách'
      return
    }
    classSelect.value = current.id
    document.getElementById('class-name').textContent = 'Lớp ' + current.name
    /*POST /message chi cho gui toi lop minh phu trach, ke ca admin*/
    document.getElementById('new-message').hidden = isAdmin && current.teacher_id !== me.id
    await loadStudents(current.id)
  } catch (err) {
    console.error(err)
    message.textContent = 'Không kết nối được máy chủ'
  }
}

classSelect.addEventListener('change', () => {
  window.location.search = '?id=' + classSelect.value
})

document.getElementById('today').textContent = 'Ngày: ' + new Date().toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })

if (token) loadPage()
