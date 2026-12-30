const express = require('express') /*Bien thu vien Express*/
const { Pool } = require('pg')  /*Bien thu vien Postgre*/
const bcrypt = require('bcryptjs') /*Bien thu vien ham bam*/
const jwt = require('jsonwebtoken') /*Bien thu vien webtoken*/
const {parseCsv, headerName, cleanPhone} = require('./csv') /*Ham doc file CSV*/
require('dotenv').config()
const pool = new Pool({
      host: 'localhost',
    port: 5432,
    database: 'school',
    user: 'mac'
}) /*Ket noi Database cua DBeaver*/
const key = process.env.key
const app = express()   /*Tao express de khai bao route,server*/
app.use(express.json())
app.use(express.static(__dirname + '/public')) /*Phuc vu file giao dien trong thu muc public*/

function createToken(teacher){
  return jwt.sign({teacher_id: teacher.id, token_version: teacher.token_version},key,{expiresIn:'1h'})
}

/*Middleware kiem tra dang nhap*/
async function logincheck(req,res, next){
  const header = req.headers.authorization
  if(!header || !header.startsWith('Bearer ')){
    return res.status(401).json({error:'Loi khong co token'})
  }
  const token = header.split(' ')[1]
  let payload
  try{
    payload = jwt.verify(token, key)
  }
  catch(err){
    console.error(err)
    if(err.name == 'TokenExpiredError'){
      return res.status(401).json({error:'Token da het han, vui long dang nhap lai'})
    }
    return res.status(401).json({error:'Token khong hop le'})
  }
  /*Doc lai tu database moi request: ha quyen, doi mat khau hay xoa tai khoan deu co tac dung ngay*/
  try{
    const result = await pool.query('select role, token_version from teacher where id = $1',[payload.teacher_id])
    const teacher = result.rows[0]
    if(!teacher || teacher.token_version !== payload.token_version){
      return res.status(401).json({error:'Phien dang nhap khong con hieu luc, vui long dang nhap lai'})
    }
    req.teacher_id = payload.teacher_id /*route phia sau dung req.teacher_id de biet ai dang dang nhap*/
    req.role = teacher.role
  }
  catch(err){
    console.error(err)
    return res.status(500).json({error:'Error'})
  }
  next()
}

/*Chi cho admin di qua. Phai dung sau logincheck vi can req.role*/
function admincheck(req,res, next){
  if(req.role !== 'admin'){
    return res.status(403).json({error:'Chi admin moi duoc thuc hien'})
  }
  next()
}

app.post('/teacher',logincheck, admincheck, async (req,res) =>{
    const {name, username, password} = req.body
    if(!name || !username || !password){
        res.status(400).json({error:'Khong hop le'})
    } else {
        try{const hashedPassword = await bcrypt.hash(password,10)
        const result = await pool.query('insert into teacher (name, username, password_hash) values ($1,$2,$3) returning id,name,username',[name,username,hashedPassword])
        res.status(201).json(result.rows[0])}
        catch (err){
            console.error(err)
            if (err.code == '23505'){
                res.status(409).json({error:'Username existed'})
            }else{
                res.status(500).json({error:'Loi cu phap'})
            }
            }
    }
})
app.post('/class',logincheck, admincheck, async(req, res) =>{
    try {const {name, teacher_id} = req.body
    if(!name || !teacher_id){res.status(400).json({error:'Khong hop le'})}
    else{
        const result = await pool.query('insert into class (name, teacher_id) values ($1,$2) returning id, name, teacher_id', [name, teacher_id])
        res.status(201).json(result.rows[0])
    }}
    catch (err){
        console.error(err)
        if (err.code == '23503'){
            res.status(404).json({error:'Giao vien khong ton tai'})
        }else{
            res.status(500).json({error:'Error'})
        }

    }
})
app.post('/student',logincheck, admincheck, async(req, res) =>{
    const{name, class_id}=req.body
    try{if(!name||!class_id){res.status(400).json({error:'Khong hop le'})}
    else{
        const result = await pool.query('insert into student (name, class_id) values ($1,$2) returning id, name, class_id', [name, class_id])
        res.status(201).json(result.rows[0])
    }}
    catch(err){
        console.error(err)
        if(err.code == '23503'){
            res.status(404).json({error:'Lop khong hop le'})
        }else{
            res.status(500).json({error:'Error'})
        }
    }
})

app.get('/teacher',logincheck, async (req,res) => {
    try{const result = await pool.query('SELECT id, name, username FROM teacher') /*Bang SQL*/
    res.json(result.rows)/*Gui ve dang JSON*/}
    catch(err){
        console.log(err)
        res.status(500).json({error:'Error'})
    }
})
app.get('/class',logincheck, async (req,res) => {
    try{const result = await pool.query(' select id, name, teacher_id from class')
    res.json(result.rows)}
    catch(err){
        console.error(err)
        res.status(500).json({error:'Error'})
    }
})
app.get('/student',logincheck, admincheck, async (req,res)=>{
    try{const result = await pool.query('select id,name, class_id from student')
    res.json(result.rows)}
    catch(err){console.error(err)
    res.status(500).json({error:'Error'})}
})

app.delete('/student/:id',logincheck, admincheck, async (req,res) =>{
    try{const id = req.params.id
    const result = await pool.query('delete from student where id = $1',[id])
    if(result.rowCount==1){
        res.status(200).json({message:'Da xoa'})
    }else{
        res.status(404).json({error:'Hoc sinh khong ton tai'})
    }
    }
    catch(err){
        console.error(err)
        if(err.code == '22P02'){
            res.status(404).json({error:'Ma khong hop le'})
        }else
        if(err.code == '23503'){
            res.status(409).json({error:'Hoc sinh dang co phu huynh, khong the xoa'})
        }else{
            res.status(500).json({error:'Error'})
        }
    }
})
app.delete('/teacher/:id',logincheck, admincheck, async (req, res) => {
    const client = await pool.connect()
    try {
        const id = req.params.id
        await client.query('BEGIN')
        /*for update khoa cac dong admin: hai admin xoa nhau cung luc thi nguoi sau phai cho*/
        const admins = await client.query(`select id from teacher where role = 'admin' order by id for update`)
        if(admins.rowCount == 1 && admins.rows[0].id === Number(id)){
            await client.query('ROLLBACK')
            return res.status(409).json({error:'Day la admin cuoi cung, khong the xoa'})
        }
        const result = await client.query('delete from teacher where id = $1',[id])
        await client.query('COMMIT')
        if (result.rowCount == 1) {
            res.status(200).json({message:'Da xoa'})
        }else{res.status(404).json({error:'Giao vien khong ton tai'})}
    }
    catch(err) {
        await client.query('ROLLBACK')
        console.error(err)
        if (err.code == '22P02') {res.status(400).json({error:'Ma giao vien khong hop le'})
        }else if(err.code == '23503') {res.status(409).json({error:'Giao vien dang phu trach lop hoac da gui tin, khong the xoa'})
        } else {
            res.status(500).json({error:'Error'})
        }
    }finally{
        client.release()
    }
})
app.delete('/class/:id',logincheck, admincheck, async (req, res) => {
    try {const id = req.params.id
        const result = await pool.query('delete from class where id = $1',[id])
        if (result.rowCount == 1) {res.status(200).json({message:'Da xoa lop'})
        }else{
            res.status(404).json({error:'Khong tim thay lop'})}
    }
    catch(err) {
        console.error(err)
        if (err.code == '22P02') {res.status(400).json({error:'Ma lop khong hop le'})
        }else if(err.code == '23503') {res.status(409).json({error:'Lop con hoc sinh hoac tin nhan, khong the xoa'})
        } else {res.status(500).json({error:'Error'})
        }
    }
})

app.put('/student/:id',logincheck, admincheck, async (req,res) => {
    const id = req.params.id
    const{name, class_id}=req.body
    try{if(!name||!class_id){res.status(400).json({error:'Khong hop le'})}
    else{
    const result = await pool.query('update student set name = $1, class_id = $2 where id = $3 returning name, class_id, id', [name, class_id, id])
    if (result.rowCount == 0) {res.status(404).json({error:'Khong tim thay hoc sinh'})}
    else{res.status(200).json({message:'Da cap nhat thong tin!'})}}}
    catch(err){
        console.error(err)
        if(err.code == '22P02'){
            res.status(400).json({error:'Ma hoc sinh khong hop le'})
        } else if(err.code == '23503'){
            res.status(400).json({error:'Ma lop khong ton tai'})
        }else{
            res.status(500).json({error:'Error'})
        }
    }
})
app.put('/class/:id',logincheck, admincheck, async (req,res) => {
    const id = req.params.id
    const {name, teacher_id} = req.body
    try{if(!name || !teacher_id){res.status(400).json({error:'Khong hop le'})}
    else{
        const result = await pool.query('update class set name = $1, teacher_id = $2 where id = $3 returning id, name, teacher_id',[name, teacher_id, id])
        if (result.rowCount == 0) {res.status(404).json({error:'Khong tim thay lop'})}
        else{res.status(200).json(result.rows[0])}
    }}
    catch(err){
        console.error(err)
        if(err.code == '22P02'){
            res.status(400).json({error:'Ma lop khong hop le'})
        } else if(err.code == '23503'){
            res.status(400).json({error:'Giao vien khong ton tai'})
        }else{
            res.status(500).json({error:'Error'})
        }
    }
})
app.put('/teacher/:id',logincheck, admincheck, async (req,res) => {
    const id = req.params.id
    const {name, username, password} = req.body || {} /*password khong bat buoc: co thi doi mat khau*/
    try{if(!name || !username){res.status(400).json({error:'Khong hop le'})}
    else{
        let result
        if(password){
            const hashedPassword = await bcrypt.hash(password,10)
            result = await pool.query('update teacher set name = $1, username = $2, password_hash = $3, token_version = token_version + 1 where id = $4 returning id, name, username', [name, username, hashedPassword, id])
        }else{
            result = await pool.query('update teacher set name = $1, username = $2 where id = $3 returning id, name, username', [name, username, id])
        }
        if (result.rowCount == 0) {res.status(404).json({error:'Khong tim thay giao vien'})}
        else{res.status(200).json(result.rows[0])}
    }}
    catch(err){
        console.error(err)
        if(err.code == '22P02'){
            res.status(400).json({error:'Ma giao vien khong hop le'})
        } else if(err.code == '23505'){
            res.status(409).json({error:'Username existed'})
        }else{
            res.status(500).json({error:'Error'})
        }
    }
})

app.get('/parent',logincheck, admincheck, async (req,res) => {
    try{const result = await pool.query(`select p.id, p.name, p.phone, p.channel, p.sms_opt_out, p.zalo_opt_out,
        count(sp.student_id)::int as student_count
        from parent p left join student_parent sp on sp.parent_id = p.id
        group by p.id order by p.id`)
    res.json(result.rows)}
    catch(err){
        console.error(err)
        res.status(500).json({error:'Error'})
    }
})
app.post('/parent',logincheck, admincheck, async (req,res) => {
    const {name, phone, channel, sms_opt_out, zalo_opt_out} = req.body
    try{if(!name || !phone){res.status(400).json({error:'Khong hop le'})}
    else if(channel !== undefined && channel !== 'sms' && channel !== 'zalo'){res.status(400).json({error:'channel phai la sms hoac zalo'})}
    else if(sms_opt_out !== undefined && typeof sms_opt_out !== 'boolean'){res.status(400).json({error:'sms_opt_out phai la true/false'})}
    else if(zalo_opt_out !== undefined && typeof zalo_opt_out !== 'boolean'){res.status(400).json({error:'zalo_opt_out phai la true/false'})}
    else{
        const result = await pool.query('insert into parent (name, phone, channel, sms_opt_out, zalo_opt_out) values ($1,$2,$3,$4,$5) returning id, name, phone, channel, sms_opt_out, zalo_opt_out', [name, phone, channel ?? 'sms', sms_opt_out ?? false, zalo_opt_out ?? false])
        res.status(201).json(result.rows[0])
    }}
    catch(err){
        console.error(err)
        if(err.code == '23505'){
            res.status(409).json({error:'So dien thoai da ton tai'})
        }else if(err.code == '23502'){
            res.status(400).json({error:'Thieu thong tin bat buoc'})
        }else{
            res.status(500).json({error:'Error'})
        }
    }
})
app.put('/parent/:id',logincheck, admincheck, async (req,res) => {
    const id = req.params.id
    const {name, phone, channel, sms_opt_out, zalo_opt_out} = req.body /*channel, sms_opt_out, zalo_opt_out khong gui thi giu nguyen*/
    try{if(!name || !phone){res.status(400).json({error:'Khong hop le'})}
    else if(channel !== undefined && channel !== 'sms' && channel !== 'zalo'){res.status(400).json({error:'channel phai la sms hoac zalo'})}
    else if(sms_opt_out !== undefined && typeof sms_opt_out !== 'boolean'){res.status(400).json({error:'sms_opt_out phai la true/false'})}
    else if(zalo_opt_out !== undefined && typeof zalo_opt_out !== 'boolean'){res.status(400).json({error:'zalo_opt_out phai la true/false'})}
    else{
        const result = await pool.query('update parent set name = $1, phone = $2, channel = coalesce($3, channel), sms_opt_out = coalesce($4, sms_opt_out), zalo_opt_out = coalesce($5, zalo_opt_out) where id = $6 returning id, name, phone, channel, sms_opt_out, zalo_opt_out', [name, phone, channel ?? null, sms_opt_out ?? null, zalo_opt_out ?? null, id])
        if (result.rowCount == 0) {res.status(404).json({error:'Khong tim thay phu huynh'})}
        else{res.status(200).json(result.rows[0])}
    }}
    catch(err){
        console.error(err)
        if(err.code == '22P02'){res.status(400).json({error:'Ma phu huynh khong hop le'})
        }else if(err.code == '23505'){res.status(409).json({error:'So dien thoai da ton tai'})
        }else{
            res.status(500).json({error:'Error'})
        }
    }
})
app.delete('/parent/:id',logincheck, admincheck, async (req,res) => {
    try {const id = req.params.id
        const result = await pool.query('delete from parent where id = $1',[id])
        if (result.rowCount == 1) {res.status(200).json({message:'Da xoa phu huynh'})
        }else{
            res.status(404).json({error:'Phu huynh khong ton tai'})}
    }
    catch(err) {
        console.error(err)
        if (err.code == '22P02') {res.status(400).json({error:'Ma phu huynh khong hop le'})
        }else if(err.code == '23503') {res.status(409).json({error:'Phu huynh dang lien ket hoc sinh hoac tin nhan, khong the xoa'})
        } else {res.status(500).json({error:'Error'})
        }
    }
})
/*Student_Parent*/
/*Hoc sinh kem phu huynh cua mot lop. Moi dong la mot cap hoc sinh - phu huynh,
em chua co phu huynh van hien voi cac cot phu huynh la null*/
app.get('/class/:id/students',logincheck, async (req,res) =>{
    const class_id = req.params.id
    try{
        const check = await pool.query('select id, teacher_id from class where id = $1', [class_id])
        if(!check.rows[0]){
            return res.status(404).json({error:'Khong tim thay lop'})
        }
        if(req.role !== 'admin' && check.rows[0].teacher_id !== req.teacher_id){
            return res.status(403).json({error:'Lop khong thuoc giao vien'})
        }
        const result = await pool.query(`select s.id as student_id, s.name as student_name,
            p.id as parent_id, p.name as parent_name, p.phone, sp.relationship,
            p.channel, p.sms_opt_out, p.zalo_opt_out
            from student s
            left join student_parent sp on sp.student_id = s.id
            left join parent p on p.id = sp.parent_id
            where s.class_id = $1
            order by s.name, s.id, p.id`, [class_id])
        res.status(200).json(result.rows)
    }
    catch(err){
        console.error(err)
        if(err.code == '22P02'){res.status(400).json({error:'Ma lop khong hop le'})
        }else{res.status(500).json({error:'Error'})}
    }
})
app.post('/student/:id/parent',logincheck, admincheck, async (req,res) =>{
    const student_id = req.params.id
    const {parent_id, relationship} = req.body
    try{if(!student_id||!parent_id||!relationship){
        res.status(400).json({error:'Khong hop le'})
    }else{
        const result = await pool.query('insert into student_parent (student_id, parent_id, relationship) values ($1,$2,$3) returning student_id, parent_id, relationship',[student_id, parent_id, relationship])
        res.status(201).json(result.rows[0])}
    }
    catch(err){
        console.error(err)
        if(err.code =='23505'){res.status(409).json({error:'Loi trung lap'})
        }else if(err.code == '22P02'){res.status(400).json({error:'Ma khong hop le'})}
        else if(err.code == '23503'){res.status(400).json({error:'Ma phu huynh khong hop le'})}
        else{res.status(500).json({error:'Error'})}
    }
})
app.get('/student/:id/parent',logincheck, async(req,res) =>{
    const student_id = req.params.id
    try{const student = await pool.query('select s.id, c.teacher_id from student s join class c on c.id = s.class_id where s.id = $1', [student_id])
        if(student.rowCount == 0){
            return res.status(404).json({error:'Hoc sinh khong ton tai'})
        }
        if(req.role !== 'admin' && student.rows[0].teacher_id !== req.teacher_id){
            return res.status(403).json({error:'Hoc sinh khong thuoc lop cua giao vien'})
        }
        const result = await pool.query('select p.id, p.name, p.phone, sp.relationship from student_parent sp join parent p on p.id = sp.parent_id where sp.student_id = $1 order by p.id', [student_id])
        res.status(200).json(result.rows)
        }
    catch(err){
        console.error(err)
        if(err.code == '22P02'){res.status(400).json({error:'Ma hoc sinh khong hop le'})}
        else
        {res.status(500).json({error:'Error'})}
    }
})
app.delete('/student/:id/parent/:parent_id',logincheck, admincheck, async(req,res) =>{
    const student_id = req.params.id
    const parent_id = req.params.parent_id 
    try{const result = await pool.query('delete from student_parent where student_id = $1 and parent_id = $2', [student_id, parent_id])
    if(result.rowCount == 1 ){
        res.status(200).json({message:'Da xoa'})
    }else if(result.rowCount == 0){res.status(404).json({error:'Lien ket khong ton tai'})}
    }
    catch(err){
        console.error(err)
        if(err.code == '22P02'){res.status(400).json({error:'Ma hoc sinh hoac phu huynh khong phu hop'})}
        else{
            res.status(500).json({error:'Error'})
        }
    }
})

/*Nhap hoc sinh va phu huynh tu CSV. Moi dong la mot hoc sinh, toi da 2 phu huynh.
Co mot dong loi thi khong ghi gi ca. ?check=1 thi chi kiem tra roi ROLLBACK*/
const IMPORT_COLUMNS = ['lop','hoc_sinh','phu_huynh_1','sdt_1','quan_he_1','kenh_1','phu_huynh_2','sdt_2','quan_he_2','kenh_2']

app.post('/import/students',logincheck, admincheck, express.text({type:'text/csv', limit:'2mb'}), async (req,res) =>{
    if(typeof req.body !== 'string' || !req.body.trim()){
        return res.status(400).json({error:'File trong, hoac thieu header Content-Type: text/csv'})
    }
    if(req.body.includes('\uFFFD')){
        return res.status(400).json({error:'File khong phai UTF-8. Trong Excel chon Save As > CSV UTF-8'})
    }
    let rows
    try{rows = parseCsv(req.body)}
    catch(err){return res.status(400).json({error: err.message})}

    const header = rows[0].cells.map(headerName)
    const unknown = header.filter(h => !IMPORT_COLUMNS.includes(h))
    if(!header.includes('lop') || !header.includes('hoc_sinh')){
        return res.status(400).json({error:'Dong dau phai co cot lop va hoc_sinh'})
    }
    if(unknown.length > 0 || new Set(header).size !== header.length){
        return res.status(400).json({error:'Cot la hoac bi lap. Cac cot dung duoc: ' + IMPORT_COLUMNS.join(', ')})
    }
    if(rows.length === 1){
        return res.status(400).json({error:'File chi co dong tieu de'})
    }

    const client = await pool.connect()
    try{
        await client.query('BEGIN')
        /*Khoa de hai lan nhap cung luc khong tao trung hoc sinh. Doc van binh thuong*/
        await client.query('lock table student, parent in share row exclusive mode')
        const errors = [], warnings = []
        const same = text => text.normalize('NFC').toLowerCase()

        const classes = new Map() /*ten lop -> danh sach id, vi ten lop co the trung*/
        for(const c of (await client.query('select id, name from class')).rows){
            const name = same(c.name.trim())
            classes.set(name, [...(classes.get(name) || []), c.id])
        }
        const students = new Set((await client.query('select name, class_id from student')).rows.map(s => s.class_id + ' ' + same(s.name.trim())))
        const parents = new Map((await client.query('select id, name, phone from parent')).rows.map(p => [cleanPhone(p.phone), p]))
        let studentCount = 0, parentCount = 0, linkCount = 0

        for(const {line, cells} of rows.slice(1)){
            const fail = text => errors.push({line, error: text})
            if(cells.length > header.length){fail('Nhieu o hon dong tieu de'); continue}
            const row = Object.fromEntries(header.map((h, i) => [h, (cells[i] || '').normalize('NFC')]))
            const before = errors.length

            if(!row.hoc_sinh) fail('Thieu ten hoc sinh')
            const classIds = classes.get(same(row.lop)) || []
            if(!row.lop) fail('Thieu lop')
            else if(classIds.length === 0) fail('Chua co lop ' + row.lop + ', hay tao lop truoc')
            else if(classIds.length > 1) fail('Co nhieu lop cung ten ' + row.lop)

            const studentKey = classIds[0] + ' ' + same(row.hoc_sinh)
            if(classIds.length === 1 && row.hoc_sinh && students.has(studentKey)){
                fail('Lop ' + row.lop + ' da co hoc sinh ten ' + row.hoc_sinh + '. Neu la hai em khac nhau, ghi them ngay sinh vao ten')
            }

            const rowParents = []
            for(const n of [1, 2]){
                const name = row['phu_huynh_' + n], relationship = row['quan_he_' + n]
                const phone = cleanPhone(row['sdt_' + n] || ''), channel = (row['kenh_' + n] || 'sms').toLowerCase()
                if(!name && !phone && !relationship && !row['kenh_' + n]) continue
                if(!name || !phone || !relationship){fail('Phu huynh ' + n + ' phai co du ten, so dien thoai va quan he'); continue}
                if(!/^0\d{9,10}$/.test(phone)){fail('So dien thoai phu huynh ' + n + ' khong hop le: ' + phone + ' (Excel co the da lam mat so 0 o dau)'); continue}
                if(channel !== 'sms' && channel !== 'zalo'){fail('Kenh phu huynh ' + n + ' phai la sms hoac zalo'); continue}
                if(rowParents.some(p => p.phone === phone)){fail('Hai phu huynh trung so dien thoai'); continue}
                rowParents.push({name, phone, relationship, channel})
            }
            if(errors.length > before) continue

            students.add(studentKey)
            const student = await client.query('insert into student (name, class_id) values ($1,$2) returning id',[row.hoc_sinh, classIds[0]])
            studentCount++
            for(const p of rowParents){
                let parent = parents.get(p.phone)
                if(!parent){
                    parent = (await client.query('insert into parent (name, phone, channel) values ($1,$2,$3) returning id, name, phone',[p.name, p.phone, p.channel])).rows[0]
                    parents.set(p.phone, parent)
                    parentCount++
                }else if(same(parent.name.trim()) !== same(p.name)){ /*trung so: dung nguoi da co, khong sua ten*/
                    warnings.push({line, warning:'So ' + p.phone + ' da thuoc ve ' + parent.name + ', se gan nguoi nay thay vi ' + p.name})
                }
                await client.query('insert into student_parent (student_id, parent_id, relationship) values ($1,$2,$3)',[student.rows[0].id, parent.id, p.relationship])
                linkCount++
            }
        }

        if(errors.length > 0){
            await client.query('ROLLBACK')
            return res.status(400).json({error:'File co ' + errors.length + ' loi, chua ghi gi vao database', errors})
        }
        const check = req.query.check === '1'
        await client.query(check ? 'ROLLBACK' : 'COMMIT')
        res.status(check ? 200 : 201).json({saved: !check, students: studentCount, parents: parentCount, links: linkCount, warnings})
    }
    catch(err){
        await client.query('ROLLBACK')
        console.error(err)
        res.status(500).json({error:'Error'})
    }finally{
        client.release()
    }
})

/*Gioi han dang nhap sai. Dem trong bo nho nen khoi dong lai server thi dem lai tu dau.
Dem theo cap IP + username (doan mat khau mot nguoi) va theo IP (thu nhieu username).
Khong khoa rieng theo username, vi nguoi la co the co tinh go sai de khoa tai khoan nguoi khac*/
const LOGIN_WINDOW = 15 * 60 * 1000
const MAX_PER_USER = 5
const MAX_PER_IP = 50
const loginFails = new Map() /*khoa -> {count, until}*/

function getFails(id){
    const item = loginFails.get(id)
    if(item && item.until > Date.now()) return item
    return {count: 0, until: Date.now() + LOGIN_WINDOW}
}
function changeFails(id, amount){
    const item = getFails(id)
    item.count += amount
    if(item.count > 0) loginFails.set(id, item)
    else loginFails.delete(id)
}
/*Don cac muc het han. unref de bo hen gio nay khong giu server chay mai*/
setInterval(() => {
    for(const [id, item] of loginFails){
        if(item.until <= Date.now()) loginFails.delete(id)
    }
}, LOGIN_WINDOW).unref()

/*Login*/
app.post('/login', async(req,res) =>{
    const {username, password} = req.body || {}
    if(typeof username !== 'string' || typeof password !== 'string' || !username || !password){
        return res.status(400).json({error:'Khong du thong tin'})
    }
    const ipKey = 'ip ' + req.ip
    const userKey = 'user ' + req.ip + ' ' + username
    const blocked = [[userKey, MAX_PER_USER], [ipKey, MAX_PER_IP]].filter(([id, max]) => getFails(id).count >= max)
    if(blocked.length > 0){
        const until = Math.max(...blocked.map(([id]) => getFails(id).until))
        const seconds = Math.ceil((until - Date.now()) / 1000)
        res.set('Retry-After', String(seconds))
        return res.status(429).json({error:'Dang nhap sai qua nhieu lan, thu lai sau ' + Math.ceil(seconds / 60) + ' phut'})
    }
    /*Cong truoc khi so mat khau, dung thi tru lai. Neu cong sau thi gui nhieu request cung luc se vuot gioi han*/
    changeFails(userKey, 1)
    changeFails(ipKey, 1)
    try{
    const result = await pool.query('select id,name,username,password_hash,token_version from teacher where username = $1', [username])
    const teacher = result.rows[0]
    if(!result.rows[0]){
        return res.status(401).json({error:'Sai ten dang nhap hoac mat khau'})
    }
    const ok = await bcrypt.compare(password,teacher.password_hash)
    if(!ok){return res.status(401).json({error:'Sai ten dang nhap hoac mat khau'})
    }
    loginFails.delete(userKey)
    changeFails(ipKey, -1)
    const token = createToken(teacher)
    res.status(200).json({message:'Dang nhap thanh cong',
    teacher_name: teacher.name,
    teacher_username: teacher.username,
    teacher_id: teacher.id,token:token})
    }
    catch(err){
        changeFails(userKey, -1) /*loi cua server, khong tinh la go sai*/
        changeFails(ipKey, -1)
        console.error(err)
        res.status(500).json({error:'Error'})
    }
})

/*Token*/

app.get('/me',logincheck, async (req,res)=>{
  const id = req.teacher_id
  try {const result = await pool.query('select id,name, username, role from teacher where id=$1',[id])
  if(!result.rows[0]){
    return res.status(404).json({error:'Thong tin khong co'})
  }else{res.status(200).json(result.rows[0])}}
  catch(err){
    console.error(err)
    res.status(500).json({error:'Error'})
  }
})
/*Tu doi mat khau: id lay tu token nen chi doi duoc cua chinh minh*/
app.put('/me/password',logincheck, async (req,res)=>{
  const {old_password, new_password} = req.body || {}
  if(typeof old_password !== 'string' || typeof new_password !== 'string' || !old_password || !new_password){
    return res.status(400).json({error:'Khong du thong tin'})
  }
  try{
    const result = await pool.query('select password_hash from teacher where id = $1',[req.teacher_id])
    if(!result.rows[0]){
      return res.status(404).json({error:'Thong tin khong co'})
    }
    const ok = await bcrypt.compare(old_password, result.rows[0].password_hash)
    if(!ok){ /*khong dung 401: giao dien gap 401 se tu dang xuat*/
      return res.status(400).json({error:'Mat khau hien tai khong dung'})
    }
    const hashedPassword = await bcrypt.hash(new_password,10)
    const updated = await pool.query('update teacher set password_hash = $1, token_version = token_version + 1 where id = $2 returning id, token_version',[hashedPassword, req.teacher_id])
    if(!updated.rows[0]){
      return res.status(404).json({error:'Thong tin khong co'})
    }
    /*Moi token cu het hieu luc, ke ca token dang dung, nen tra ve token moi cho nguoi vua doi*/
    res.status(200).json({message:'Da doi mat khau', token: createToken(updated.rows[0])})
  }
  catch(err){
    console.error(err)
    res.status(500).json({error:'Error'})
  }
})
/*Lop cua giao vien dang dang nhap (dung cho o chon lop)*/
app.get('/me/classes',logincheck, async (req,res)=>{
  try{const result = await pool.query('select id, name from class where teacher_id = $1 order by name, id',[req.teacher_id])
    res.status(200).json(result.rows)}
  catch(err){
    console.error(err)
    res.status(500).json({error:'Error'})
  }
})

/*Message*/

app.post('/message', logincheck, async (req,res) =>{
    const teacher_id = req.teacher_id
    const {class_id, title, content} = req.body || {} /*body khong phai JSON thi req.body la undefined*/
    try{
        if(!class_id || !title || !content){
       return res.status(400).json({error:'Thieu thong tin'})
    }
    const check = await pool.query('select id from class where id = $1 and teacher_id = $2', [class_id, teacher_id])
    if(!check.rows[0]){
        return res.status(403).json({error:'Lop khong thuoc giao vien'})
    }
    }
    catch(err){
        console.error(err)
        if(err.code == '22P02'){return res.status(400).json({error:'Ma lop khong hop le'})
        }else
       { return res.status(500).json({error:'Error'})}
    }

    const client = await pool.connect()
    try{
        await client.query('BEGIN')
        const result = await client.query('insert into message (teacher_id, class_id, title, content) values ($1, $2, $3, $4) returning id, title, content, created_at',[teacher_id,class_id,title,content])
        const delivery = await client.query(`insert into message_delivery (message_id, parent_id, phone, channel)
            select distinct $1::int, p.id, p.phone, p.channel
            from student_parent sp
            join student s on s.id = sp.student_id
            join parent p on p.id = sp.parent_id
            where s.class_id = $2::int
            and ((p.channel = 'sms' and p.sms_opt_out = false) or (p.channel = 'zalo' and p.zalo_opt_out = false))
            on conflict do nothing`,[result.rows[0].id, class_id])
        await client.query('COMMIT')
        res.status(201).json({id: result.rows[0].id, title: result.rows[0].title, content: result.rows[0].content, created_at:result.rows[0].created_at, recipients:delivery.rowCount})
    }
    catch(err){
        await client.query('ROLLBACK')
        console.error(err)
        res.status(500).json({error:'Error'})
    }finally{
        client.release()
    }
})
app.get('/message', logincheck, async (req,res) =>{
    const teacher_id = req.teacher_id
    try{
        const result = await pool.query(`select m.id, m.class_id, c.name as class_name, m.title, m.content, m.created_at,
            count(d.parent_id)::int as recipients
            from message m
            join class c on c.id = m.class_id
            left join message_delivery d on d.message_id = m.id
            where m.teacher_id = $1 and m.deleted_at is null
            group by m.id, c.name
            order by m.created_at desc, m.id desc`, [teacher_id])
        res.status(200).json(result.rows)
    }
    catch(err){
        console.error(err)
        res.status(500).json({error:'Error'})
    }
})
app.get('/message/:id/deliveries',logincheck, async(req,res)=>{
    const id = req.params.id
    const teacher_id = req.teacher_id
    try{
        const msg = await pool.query('select id, teacher_id, class_id, title from message where id = $1 and deleted_at is null', [id])
        if(!msg.rows[0]){
            return res.status(404).json({error:'Tin nhan khong ton tai'})
        }
        if(msg.rows[0].teacher_id != teacher_id){
            return res.status(403).json({error:'Tin nhan khong thuoc giao vien'})
        }
        const result = await pool.query(`select d.parent_id, p.name as parent_name, d.phone, d.channel, d.status, d.sent_at, d.error_message from message_delivery d join parent p on p.id = d.parent_id where d.message_id = $1 order by d.parent_id`, [id])
        res.status(200).json({message_id: msg.rows[0].id, title: msg.rows[0].title, class_id: msg.rows[0].class_id, total: result.rowCount, deliveries: result.rows
        })
    }
    catch(err){
        console.error(err)
        if(err.code == '22P02'){return res.status(400).json({error:'Ma tin nhan khong hop le'})}
        res.status(500).json({error:'Error'})
    }
})

/*Loi khong route nao bat, vi du JSON sai hoac file qua lon. Tra JSON thay cho trang HTML mac dinh.
Phai dat sau tat ca route va du 4 tham so thi Express moi coi la middleware xu ly loi*/
app.use((err, req, res, next) => {
    console.error(err)
    if(res.headersSent) return next(err)
    if(err.status === 413) return res.status(413).json({error:'Du lieu gui len qua lon'})
    if(err.status >= 400 && err.status < 500) return res.status(err.status).json({error:'Du lieu gui len khong hop le'})
    res.status(500).json({error:'Error'})
})

app.listen(3001, () => console.log('Server chạy ở cổng 3001'))/*Bat Server*/