/*Doc noi dung CSV thanh mang cac dong: [{line, cells}]. line la so dong trong file, dung de bao loi.
Excel tieng Viet hay ngan cach bang dau ; nen tu nhan biet dau ngan cach theo dong tieu de*/
function parseCsv(text){
  text = text.replace(/^\uFEFF/, '') /*Excel ghi ky tu BOM o dau file UTF-8*/
  const header = text.split(/\r?\n/, 1)[0]
  const separator = header.split(';').length > header.split(',').length ? ';' : ','

  const rows = []
  let cells = [], value = '', quoted = false, line = 1, startLine = 1

  function endRow(){
    cells.push(value.trim())
    if(cells.some(c => c !== '')) rows.push({line: startLine, cells}) /*bo qua dong trong*/
    cells = []
    value = ''
  }

  for(let i = 0; i < text.length; i++){
    const c = text[i]
    if(c === '\n') line++
    if(quoted){ /*trong dau nhay: dau phay va xuong dong la chu binh thuong, "" la mot dau nhay*/
      if(c === '"' && text[i+1] === '"'){ value += '"'; i++ }
      else if(c === '"') quoted = false
      else value += c
    }
    else if(c === '"' && value.trim() === ''){ quoted = true; value = '' }
    else if(c === separator){ cells.push(value.trim()); value = '' }
    else if(c === '\n'){ endRow(); startLine = line }
    else value += c
  }
  if(quoted) throw new Error('Dong ' + startLine + ': dau nhay kep chua dong')
  endRow()
  return rows
}

/*'Học sinh' -> 'hoc_sinh', de tieu de co dau hay khong dau deu nhan*/
function headerName(text){
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().trim().replace(/[\s-]+/g, '_')
}

/*'+84 912.345.678' -> '0912345678'*/
function cleanPhone(text){
  return text.replace(/[\s.()-]/g, '').replace(/^\+84/, '0')
}

module.exports = {parseCsv, headerName, cleanPhone}
