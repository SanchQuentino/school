const menu = document.getElementById('admin-menu')
const pageTitle = document.getElementById('page-title')
const message = document.getElementById('message')
const content = document.getElementById('content')
const dialog = document.getElementById('dialog')
const dialogForm = document.getElementById('dialog-form')
const dialogFields = document.getElementById('dialog-fields')
const dialogError = document.getElementById('dialog-error')
const dialogSave = document.getElementById('dialog-save')
/* token, api(), cell(), showUser() nam trong common.js (nap truoc file nay) */

let studentClassId = null /*lop dang chon o muc Hoc sinh, giu lai sau khi them, sua*/
let onSave = null         /*viec can lam khi bam Luu trong hop thoai*/

/* ---------- Ham dung chung ---------- */

/*GET, loi thi nem Error de noi goi hien ra*/
async function load(path) {
  const { res, data } = await api(path)
  if (!res.ok) throw new Error(data.error || 'Không tải được dữ liệu')
  return data
}

async function send(method, path, body) {
  const { res, data } = await api(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body)
  })
  if (!res.ok) throw new Error(data.error || 'Không lưu được')
  return data
}

function button(text, onClick) {
  const el = cell('button', text)
  el.type = 'button'
  el.addEventListener('click', onClick)
  return el
}

function toolbar(...items) {
  const el = document.createElement('div')
  el.className = 'toolbar'
  el.append(...items)
  return el
}

function addButton(text, onClick) {
  const el = button(text, onClick)
  el.className = 'button'
  return el
}

/*Moi o la chu, hoac la mot phan tu HTML da tao san*/
function table(headers, rows) {
  const el = document.createElement('table')
  const head = document.createElement('tr')
  head.append(...headers.map(h => cell('th', h)))
  el.appendChild(head)
  for (const r of rows) {
    const row = document.createElement('tr')
    for (const value of r) {
      const td = document.createElement('td')
      td.append(value)
      row.appendChild(td)
    }
    el.appendChild(row)
  }
  return el
}

function actions(...buttons) {
  const el = document.createElement('div')
  el.className = 'actions'
  el.append(...buttons)
  return el
}

/*fields: [{name, label, type, value, options, optional}]. save nhan object {name: gia tri}*/
function openForm(title, fields, save) {
  document.getElementById('dialog-title').textContent = title
  dialogError.textContent = ''
  dialogFields.textContent = ''
  for (const f of fields) {
    const label = cell('label', f.label)
    const input = document.createElement(f.options ? 'select' : 'input')
    if (f.options) {
      for (const o of f.options) {
        const option = cell('option', o.label)
        option.value = o.value
        input.appendChild(option)
      }
    } else {
      input.type = f.type || 'text'
    }
    input.name = f.name
    if (f.type === 'checkbox') {
      input.checked = f.value
      label.className = 'check'
    } else {
      if (f.value !== undefined) input.value = f.value
      input.required = !f.optional
      if (f.type === 'password') input.autocomplete = 'new-password'
    }
    label.appendChild(input)
    dialogFields.appendChild(label)
  }
  onSave = save
  dialog.showModal()
}

dialogForm.addEventListener('submit', async (event) => {
  event.preventDefault()
  const values = {}
  for (const input of dialogFields.querySelectorAll('input, select')) {
    if (input.type === 'checkbox') values[input.name] = input.checked
    else if (input.type === 'password') values[input.name] = input.value
    else values[input.name] = input.value.trim()
  }
  dialogSave.disabled = true
  dialogError.textContent = ''
  try {
    await onSave(values)
    dialog.close()
    await showSection('Đã lưu')
  } catch (err) {
    console.error(err)
    dialogError.textContent = err.message
  } finally {
    dialogSave.disabled = false
  }
})
document.getElementById('dialog-cancel').addEventListener('click', () => dialog.close())

async function remove(question, path) {
  if (!confirm(question)) return
  try {
    await send('DELETE', path)
    await showSection('Đã xóa')
  } catch (err) {
    console.error(err)
    message.textContent = err.message
  }
}

function sortByName(list) {
  return list.sort((a, b) => a.name.localeCompare(b.name, 'vi', { numeric: true }))
}

function toOptions(list, text = item => item.name) {
  return list.map(item => ({ value: item.id, label: text(item) }))
}

/* ---------- Tung muc: moi ham tra ve cac phan tu can hien ---------- */

async function teacherSection() {
  const teachers = sortByName(await load('/teacher'))
  const fields = t => [
    { name: 'name', label: 'Họ và tên', value: t?.name },
    { name: 'username', label: 'Tên đăng nhập', value: t?.username },
    { name: 'password', label: t ? 'Mật khẩu mới (để trống nếu không đổi)' : 'Mật khẩu', type: 'password', optional: Boolean(t) }
  ]
  return [
    toolbar(addButton('Thêm giáo viên', () => openForm('Thêm giáo viên', fields(), v => send('POST', '/teacher', v)))),
    table(['Họ và tên', 'Tên đăng nhập', ''], teachers.map(t => [
      t.name,
      t.username,
      actions(
        button('Sửa', () => openForm('Sửa giáo viên', fields(t), v => send('PUT', '/teacher/' + t.id, v))),
        button('Xóa', () => remove('Xóa tài khoản ' + t.name + '?', '/teacher/' + t.id))
      )
    ]))
  ]
}

async function classSection() {
  const [classes, teachers] = await Promise.all([load('/class'), load('/teacher')])
  sortByName(classes)
  sortByName(teachers)
  const teacherOptions = toOptions(teachers, t => t.name + ' (' + t.username + ')')
  const fields = c => [
    { name: 'name', label: 'Tên lớp', value: c?.name },
    { name: 'teacher_id', label: 'Giáo viên phụ trách', value: c?.teacher_id, options: teacherOptions }
  ]
  return [
    toolbar(addButton('Thêm lớp', () => openForm('Thêm lớp', fields(), v => send('POST', '/class', v)))),
    table(['Lớp', 'Giáo viên phụ trách', ''], classes.map(c => [
      c.name,
      teachers.find(t => t.id === c.teacher_id)?.name || '',
      actions(
        button('Sửa', () => openForm('Sửa lớp', fields(c), v => send('PUT', '/class/' + c.id, v))),
        button('Xóa', () => remove('Xóa lớp ' + c.name + '?', '/class/' + c.id))
      )
    ]))
  ]
}

async function studentSection() {
  const classes = sortByName(await load('/class'))
  if (classes.length === 0) return [cell('p', 'Chưa có lớp nào. Hãy tạo lớp trước.')]
  if (!classes.some(c => c.id === studentClassId)) studentClassId = classes[0].id

  const [rows, parents] = await Promise.all([load('/class/' + studentClassId + '/students'), load('/parent')])
  sortByName(parents)
  const students = new Map() /*API tra moi dong mot cap hoc sinh - phu huynh*/
  for (const r of rows) {
    if (!students.has(r.student_id)) students.set(r.student_id, { id: r.student_id, name: r.student_name, parents: [] })
    if (r.parent_id !== null) students.get(r.student_id).parents.push(r)
  }

  const picker = document.createElement('select')
  for (const c of classes) {
    const option = cell('option', c.name)
    option.value = c.id
    picker.appendChild(option)
  }
  picker.value = studentClassId
  picker.addEventListener('change', () => {
    studentClassId = Number(picker.value)
    showSection()
  })
  const pickerLabel = cell('label', 'Lớp ')
  pickerLabel.appendChild(picker)

  const fields = s => [
    { name: 'name', label: 'Họ và tên', value: s?.name },
    { name: 'class_id', label: 'Lớp', value: studentClassId, options: toOptions(classes) }
  ]
  const linkFields = s => [
    { name: 'parent_id', label: 'Phụ huynh', options: toOptions(parents.filter(p => !s.parents.some(x => x.parent_id === p.id)), p => p.name + ' - ' + p.phone) },
    { name: 'relationship', label: 'Quan hệ (mẹ, bố, ông...)' }
  ]
  const parentCell = s => {
    const box = document.createElement('div')
    for (const p of s.parents) {
      const line = cell('div', p.parent_name + ' (' + p.relationship + ') - ' + p.phone + ' ')
      line.className = 'parent-line'
      line.appendChild(button('Gỡ', () => remove('Gỡ ' + p.parent_name + ' khỏi ' + s.name + '?', '/student/' + s.id + '/parent/' + p.parent_id)))
      box.appendChild(line)
    }
    box.appendChild(button('Gắn phụ huynh', () => openForm('Gắn phụ huynh cho ' + s.name, linkFields(s), v => send('POST', '/student/' + s.id + '/parent', v))))
    return box
  }

  const result = [toolbar(pickerLabel, addButton('Thêm học sinh', () => openForm('Thêm học sinh', fields(), v => send('POST', '/student', v))))]
  if (students.size === 0) return [...result, cell('p', 'Lớp chưa có học sinh')]
  return [...result, table(['Họ và tên', 'Phụ huynh', ''], [...students.values()].map(s => [
    s.name,
    parentCell(s),
    actions(
      button('Sửa', () => openForm('Sửa học sinh', fields(s), v => send('PUT', '/student/' + s.id, v))),
      button('Xóa', () => remove('Xóa học sinh ' + s.name + '?', '/student/' + s.id))
    )
  ]))]
}

async function parentSection() {
  const parents = sortByName(await load('/parent'))
  const fields = p => [
    { name: 'name', label: 'Họ và tên', value: p?.name },
    { name: 'phone', label: 'Số điện thoại', type: 'tel', value: p?.phone },
    { name: 'channel', label: 'Kênh nhận tin', value: p?.channel || 'sms', options: [{ value: 'sms', label: 'SMS' }, { value: 'zalo', label: 'Zalo' }] },
    { name: 'sms_opt_out', label: 'Từ chối nhận SMS', type: 'checkbox', value: p?.sms_opt_out || false },
    { name: 'zalo_opt_out', label: 'Từ chối nhận Zalo', type: 'checkbox', value: p?.zalo_opt_out || false }
  ]
  const search = document.createElement('input')
  search.type = 'search'
  search.placeholder = 'Tìm theo tên hoặc số điện thoại'
  search.setAttribute('aria-label', search.placeholder)
  const unlinked = document.createElement('input')
  unlinked.type = 'checkbox'
  const unlinkedLabel = document.createElement('label')
  unlinkedLabel.append(unlinked, ' Chỉ hiện người chưa gắn học sinh')

  const result = document.createElement('div')
  function draw() {
    const text = search.value.trim().toLowerCase()
    const shown = parents.filter(p => (p.name.toLowerCase().includes(text) || p.phone.includes(text)) && (!unlinked.checked || p.student_count === 0))
    result.textContent = ''
    result.append(cell('p', shown.length + ' phụ huynh'), table(['Họ và tên', 'Số điện thoại', 'Số con', 'Kênh', 'Từ chối', ''], shown.map(p => [
      p.name,
      p.phone,
      p.student_count,
      p.channel === 'zalo' ? 'Zalo' : 'SMS',
      [p.sms_opt_out && 'SMS', p.zalo_opt_out && 'Zalo'].filter(Boolean).join(', '),
      actions(
        button('Sửa', () => openForm('Sửa phụ huynh', fields(p), v => send('PUT', '/parent/' + p.id, v))),
        button('Xóa', () => remove('Xóa phụ huynh ' + p.name + '?', '/parent/' + p.id))
      )
    ])))
  }
  search.addEventListener('input', draw)
  unlinked.addEventListener('change', draw)
  draw()
  return [
    toolbar(addButton('Thêm phụ huynh', () => openForm('Thêm phụ huynh', fields(), v => send('POST', '/parent', v))), search, unlinkedLabel),
    result
  ]
}

async function importSection() {
  const guide = cell('p', 'Mỗi dòng là một học sinh, tối đa hai phụ huynh. Lớp phải được tạo trước. File có lỗi thì không dòng nào được ghi. ')
  const sample = cell('a', 'Tải file mẫu')
  sample.href = 'mau-nhap.csv'
  sample.download = 'mau-nhap.csv'
  guide.appendChild(sample)

  const fileInput = document.createElement('input')
  fileInput.type = 'file'
  fileInput.accept = '.csv,text/csv'
  fileInput.setAttribute('aria-label', 'File CSV')
  const result = document.createElement('div')
  let text = '' /*noi dung da kiem tra, nut Nhap gui dung noi dung nay*/

  async function upload(checkOnly) {
    return api('/import/students' + (checkOnly ? '?check=1' : ''), {
      method: 'POST',
      headers: { 'Content-Type': 'text/csv' },
      body: text
    })
  }
  function summary(data) {
    return data.students + ' học sinh, ' + data.parents + ' phụ huynh mới, ' + data.links + ' liên kết'
  }

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files[0]
    result.textContent = ''
    message.textContent = ''
    if (!file) return
    message.textContent = 'Đang kiểm tra...'
    fileInput.disabled = true
    try {
      text = await file.text()
      const { res, data } = await upload(true)
      message.textContent = res.ok ? 'File hợp lệ, chưa ghi vào hệ thống' : data.error
      if (data.errors) result.appendChild(table(['Dòng', 'Lỗi'], data.errors.map(e => [e.line, e.error])))
      if (!res.ok) return

      result.appendChild(cell('p', 'Sẽ thêm ' + summary(data) + '.'))
      if (data.warnings.length > 0) result.appendChild(table(['Dòng', 'Cần xem lại'], data.warnings.map(w => [w.line, w.warning])))
      const importButton = addButton('Nhập vào hệ thống', async () => {
        importButton.disabled = true
        fileInput.disabled = true
        message.textContent = 'Đang nhập...'
        try {
          const saved = await upload(false)
          message.textContent = saved.res.ok ? 'Đã thêm ' + summary(saved.data) : saved.data.error
          result.textContent = ''
          if (saved.data.errors) result.appendChild(table(['Dòng', 'Lỗi'], saved.data.errors.map(e => [e.line, e.error])))
        } catch (err) {
          /*Mat ket noi giua chung thi khong biet server da ghi chua*/
          console.error(err)
          message.textContent = 'Mất kết nối. Hãy xem mục Học sinh trước khi nhập lại.'
          result.textContent = ''
        } finally {
          fileInput.disabled = false
          fileInput.value = ''
        }
      })
      result.appendChild(importButton)
    } catch (err) {
      console.error(err)
      message.textContent = 'Không kiểm tra được file'
    } finally {
      fileInput.disabled = false
      fileInput.value = '' /*de chon lai cung mot file sau khi sua van chay*/
    }
  })
  return [guide, toolbar(fileInput), result]
}

/* ---------- Chon muc theo phan sau dau # ---------- */

const sections = {
  teacher: { title: 'Giáo viên', build: teacherSection },
  class: { title: 'Lớp', build: classSection },
  student: { title: 'Học sinh', build: studentSection },
  parent: { title: 'Phụ huynh', build: parentSection },
  import: { title: 'Nhập từ CSV', build: importSection }
}

let latest = 0 /*bam nhanh qua nhieu muc: chi ve ket qua cua lan bam cuoi*/

async function showSection(doneText = '') {
  const turn = ++latest
  const hash = window.location.hash.slice(1)
  const name = Object.hasOwn(sections, hash) ? hash : 'teacher'
  for (const link of menu.querySelectorAll('a')) {
    link.classList.toggle('active', link.hash === '#' + name)
  }
  pageTitle.textContent = sections[name].title
  message.textContent = 'Đang tải...'
  try {
    const items = await sections[name].build()
    if (turn !== latest) return
    content.replaceChildren(...items)
    message.textContent = doneText
  } catch (err) {
    console.error(err)
    if (turn !== latest) return
    content.textContent = ''
    message.textContent = err.message
  }
}

async function loadPage() {
  try {
    const me = await load('/me')
    showUser(me)
    if (me.role !== 'admin') {
      message.textContent = 'Trang này chỉ dành cho quản trị'
      return
    }
    menu.hidden = false
    window.addEventListener('hashchange', () => showSection())
    await showSection()
  } catch (err) {
    console.error(err)
    message.textContent = 'Không kết nối được máy chủ'
  }
}

if (token) loadPage()
