const express = require('express') /*Bien thu vien Express*/
const { Pool } = require('pg')  /*Bien thu vien Postgre*/
const bcrypt = require('bcryptjs') /*Bien thu vien ham bam*/
const pool = new Pool({
      host: 'localhost',
    port: 5432,
    database: 'school',
    user: 'mac'
}) /*Ket noi Database cua DBeaver*/

const app = express()   /*Tao express de khai bao route,server*/
app.use(express.json())

app.post('/teacher', async (req,res) =>{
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
app.post('/class', async(req, res) =>{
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
app.post('/student', async(req, res) =>{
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

app.get('/teacher', async (req,res) => {
    try{const result = await pool.query('SELECT id, name, username FROM teacher') /*Bang SQL*/
    res.json(result.rows)/*Gui ve dang JSON*/}
    catch(err){
        console.log(err)
        res.status(500).json({error:'Error'})
    }
})
app.get('/class', async (req,res) => {
    try{const result = await pool.query(' select id, name, teacher_id from class')
    res.json(result.rows)}
    catch(err){
        console.error(err)
        res.status(500).json({error:'Error'})
    }
})
app.get('/student', async (req,res)=>{
    try{const result = await pool.query('select id,name, class_id from student')
    res.json(result.rows)}
    catch(err){console.error(err)
    res.status(500).json({error:'Error'})}
})

app.listen(3001, () => console.log('Server chạy ở cổng 3001'))/*Bat Server*/