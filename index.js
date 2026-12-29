const express = require('express') /*Bien thu vien Express*/
const { Pool } = require('pg')  /*Bien thu vien Postgre*/
const bcrypt = require('bcryptjs') /*Bien thu vien ham bam*/
const jwt = require('jsonwebtoken') /*Bien thu vien webtoken*/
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

/*Middleware kiem tra dang nhap*/
function logincheck(req,res, next){
  const header = req.headers.authorization
  if(!header || !header.startsWith('Bearer ')){
    return res.status(401).json({error:'Loi khong co token'})
  }
  const token = header.split(' ')[1]
  try{
    const payload = jwt.verify(token, key)
    req.teacher_id = payload.teacher_id /*route phia sau dung req.teacher_id de biet ai dang dang nhap*/
    req.role = payload.role
    next()
  }
  catch(err){
    console.error(err)
    if(err.name == 'TokenExpiredError'){
      return res.status(401).json({error:'Token da het han, vui long dang nhap lai'})
    }
    return res.status(401).json({error:'Token khong hop le'})
  }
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
app.get('/student',logincheck, async (req,res)=>{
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
    try {
        const id = req.params.id
        const result = await pool.query('delete from teacher where id = $1',[id])
        if (result.rowCount == 1) {
            res.status(200).json({message:'Da xoa'})
        }else{res.status(404).json({error:'Giao vien khong ton tai'})}
    }
    catch(err) {
        console.error(err)
        if (err.code == '22P02') {res.status(400).json({error:'Ma giao vien khong hop le'})
        }else if(err.code == '23503') {res.status(409).json({error:'Giao vien dang phu trach lop, khong the xoa'})
        } else {
            res.status(500).json({error:'Error'})
        }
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
            result = await pool.query('update teacher set name = $1, username = $2, password_hash = $3 where id = $4 returning id, name, username', [name, username, hashedPassword, id])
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

app.get('/parent',logincheck, async (req,res) => {
    try{const result = await pool.query('select id, name, phone, channel, sms_opt_out, zalo_opt_out from parent order by id')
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
    try{const student = await pool.query('select id from student where id = $1', [student_id])
        if(student.rowCount == 0){
            return res.status(404).json({error:'Hoc sinh khong ton tai'})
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

/*Login*/
app.post('/login', async(req,res) =>{
    const {username, password} = req.body
    try{if(!username ||!password){
        return res.status(400).json({error:'Khong du thong tin'})
    }
    const result = await pool.query('select id,name,username,password_hash,role from teacher where username = $1', [username])
    const teacher = result.rows[0]
    if(!result.rows[0]){
        return res.status(401).json({error:'Sai ten dang nhap hoac mat khau'})
    }
    const ok = await bcrypt.compare(password,teacher.password_hash)
    if(!ok){return res.status(401).json({error:'Sai ten dang nhap hoac mat khau'})
    }
    const token = jwt.sign({teacher_id: teacher.id,role:teacher.role},key,{expiresIn:'1h'})
    res.status(200).json({message:'Dang nhap thanh cong',
    teacher_name: teacher.name,
    teacher_username: teacher.username,
    teacher_id: teacher.id,token:token})
    }
    catch(err){
        console.error(err)
        res.status(500).json({err:'Error'})
    }
})

/*Token*/

app.get('/me',logincheck, async (req,res)=>{
  const id = req.teacher_id
  try {const result = await pool.query('select id,name, username from teacher where id=$1',[id])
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
    await pool.query('update teacher set password_hash = $1 where id = $2',[hashedPassword, req.teacher_id])
    res.status(200).json({message:'Da doi mat khau'})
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

app.listen(3001, () => console.log('Server chạy ở cổng 3001'))/*Bat Server*/