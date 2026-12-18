import { createClient } from '@supabase/supabase-js'

/* =====================================================================
   1) เชื่อมต่อ Supabase (ค่ามาจากไฟล์ .env)
   ===================================================================== */
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY

const configured =
  SUPABASE_URL && SUPABASE_ANON_KEY && !SUPABASE_URL.includes('YOUR-PROJECT-ID')

const supabase = configured ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null

/* =====================================================================
   2) ฟังก์ชันช่วยทั่วไป
   ===================================================================== */
const $ = (selector) => document.querySelector(selector)

const THAI_MONTHS = [
  'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
  'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม',
]

function showMessage(text, type = 'error') {
  const box = $('#message')
  if (!box) return
  box.textContent = text
  box.className = type === 'ok' ? 'message ok' : 'message'
  box.hidden = !text
}

function translateError(error) {
  const msg = (error?.message || '').toLowerCase()
  if (msg.includes('invalid login credentials')) return 'อีเมลหรือรหัสผ่านไม่ถูกต้อง'
  if (msg.includes('email not confirmed')) return 'ยังไม่ได้ยืนยันอีเมล กรุณาตรวจสอบกล่องจดหมายของคุณ'
  if (msg.includes('already registered')) return 'อีเมลนี้ถูกใช้สมัครแล้ว ลองเข้าสู่ระบบแทน'
  if (msg.includes('password should be at least')) return 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร'
  if (msg.includes('rate limit')) return 'ส่งคำขอบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่'
  if (msg.includes('row-level security')) return 'คุณไม่มีสิทธิ์ทำรายการนี้'
  return error?.message || 'เกิดข้อผิดพลาด กรุณาลองใหม่'
}

// แปลงข้อความ 'YYYY-MM-DD' เป็นวันที่ตามเวลาท้องถิ่น (กันปัญหาวันเลื่อนจาก timezone)
function parseDate(text) {
  const [y, m, d] = text.split('-').map(Number)
  return new Date(y, m - 1, d)
}

function toKey(date) {
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${m}-${d}`
}

function formatThaiDate(text) {
  const d = parseDate(text)
  return `${d.getDate()} ${THAI_MONTHS[d.getMonth()]} ${d.getFullYear() + 543}`
}

// สถานะกิจกรรม คำนวณจากวันที่จัดกิจกรรมเทียบกับวันนี้
function getStatus(dateText) {
  const today = toKey(new Date())
  if (dateText === today) return { key: 'today', label: 'จัดวันนี้' }
  if (dateText > today) return { key: 'upcoming', label: 'กำลังจะมาถึง' }
  return { key: 'past', label: 'จัดแล้ว' }
}

/* =====================================================================
   3) หน้าเข้าสู่ระบบ / สมัครสมาชิก (index.html)
   ===================================================================== */
async function initAuthPage() {
  if (!configured) {
    showMessage('ยังไม่ได้ตั้งค่า .env กรุณาใส่ VITE_SUPABASE_URL และ VITE_SUPABASE_ANON_KEY แล้วรันใหม่')
    return
  }

  // ถ้าเข้าสู่ระบบอยู่แล้ว ไปหน้าปฏิทินเลย
  const { data } = await supabase.auth.getSession()
  if (data.session) {
    window.location.replace('/calendar.html')
    return
  }

  const tabLogin = $('#tab-login')
  const tabRegister = $('#tab-register')
  const formLogin = $('#form-login')
  const formRegister = $('#form-register')

  function switchTab(toRegister) {
    tabLogin.classList.toggle('is-active', !toRegister)
    tabRegister.classList.toggle('is-active', toRegister)
    tabLogin.setAttribute('aria-selected', String(!toRegister))
    tabRegister.setAttribute('aria-selected', String(toRegister))
    formLogin.hidden = toRegister
    formRegister.hidden = !toRegister
    showMessage('')
  }
  tabLogin.addEventListener('click', () => switchTab(false))
  tabRegister.addEventListener('click', () => switchTab(true))

  // เข้าสู่ระบบ
  formLogin.addEventListener('submit', async (event) => {
    event.preventDefault()
    const form = new FormData(formLogin)
    const email = form.get('email').trim()
    const password = form.get('password')
    if (!email || !password) return showMessage('กรุณากรอกอีเมลและรหัสผ่าน')

    const button = formLogin.querySelector('button[type=submit]')
    button.disabled = true
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    button.disabled = false

    if (error) return showMessage(translateError(error))
    window.location.href = '/calendar.html'
  })

  // สมัครสมาชิก
  formRegister.addEventListener('submit', async (event) => {
    event.preventDefault()
    const form = new FormData(formRegister)
    const student_id = form.get('student_id').trim()
    const full_name = form.get('full_name').trim()
    const department = form.get('department').trim()
    const email = form.get('email').trim()
    const password = form.get('password')

    if (!student_id || !full_name || !department || !email || !password) {
      return showMessage('กรุณากรอกข้อมูลให้ครบทุกช่อง')
    }
    if (password.length < 6) return showMessage('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร')

    const button = formRegister.querySelector('button[type=submit]')
    button.disabled = true
    // ข้อมูลเพิ่มเติมส่งไปใน metadata แล้ว trigger ในฐานข้อมูลจะบันทึกลงตาราง profiles ให้
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { student_id, full_name, department } },
    })
    button.disabled = false

    if (error) return showMessage(translateError(error))

    if (data.session) {
      // ปิดการยืนยันอีเมลไว้ จึงเข้าสู่ระบบได้ทันที
      window.location.href = '/calendar.html'
    } else {
      formRegister.reset()
      switchTab(false)
      showMessage('สมัครสมาชิกสำเร็จ กรุณายืนยันอีเมลของคุณ แล้วกลับมาเข้าสู่ระบบ', 'ok')
    }
  })
}

/* =====================================================================
   4) หน้าปฏิทินกิจกรรม (calendar.html)
   ===================================================================== */
const state = {
  activities: [],
  isAdmin: false,
  year: new Date().getFullYear(),
  month: new Date().getMonth(),
  selectedDay: null, // 'YYYY-MM-DD' หรือ null (แสดงทั้งเดือน)
}

async function initCalendarPage() {
  if (!configured) {
    showMessage('ยังไม่ได้ตั้งค่า .env')
    return
  }

  // ตรวจสิทธิ์: ต้องเข้าสู่ระบบก่อนจึงจะดูได้
  const { data } = await supabase.auth.getSession()
  if (!data.session) {
    window.location.replace('/index.html')
    return
  }

  // ถ้า session หมดอายุหรือถูกออกจากระบบจากแท็บอื่น ให้กลับหน้าแรก
  supabase.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT') window.location.replace('/index.html')
  })

  await loadProfile(data.session.user)
  bindCalendarEvents()
  await loadActivities()
}

async function loadProfile(user) {
  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, role')
    .eq('id', user.id)
    .maybeSingle()

  $('#user-name').textContent = profile?.full_name || user.email
  state.isAdmin = profile?.role === 'admin'
  $('#admin-badge').hidden = !state.isAdmin
  $('#btn-add').hidden = !state.isAdmin
}

async function loadActivities() {
  const { data, error } = await supabase
    .from('activities')
    .select('*')
    .order('activity_date', { ascending: true })

  if (error) {
    showMessage('โหลดข้อมูลกิจกรรมไม่สำเร็จ: ' + translateError(error))
    return
  }
  state.activities = data
  render()
}

function bindCalendarEvents() {
  $('#btn-logout').addEventListener('click', async () => {
    await supabase.auth.signOut()
    window.location.replace('/index.html')
  })

  $('#prev').addEventListener('click', () => changeMonth(-1))
  $('#next').addEventListener('click', () => changeMonth(1))
  $('#today').addEventListener('click', () => {
    const now = new Date()
    state.year = now.getFullYear()
    state.month = now.getMonth()
    state.selectedDay = null
    render()
  })

  // ปุ่มจัดการกิจกรรม (เฉพาะแอดมิน)
  $('#btn-add').addEventListener('click', () => openDialog())
  $('#btn-cancel').addEventListener('click', () => $('#dialog').close())
  $('#form-activity').addEventListener('submit', saveActivity)
}

function changeMonth(step) {
  const d = new Date(state.year, state.month + step, 1)
  state.year = d.getFullYear()
  state.month = d.getMonth()
  state.selectedDay = null
  render()
}

function render() {
  renderGrid()
  renderList()
}

function renderGrid() {
  $('#month-title').textContent = `${THAI_MONTHS[state.month]} ${state.year + 543}`

  const grid = $('#grid')
  grid.innerHTML = ''

  const firstWeekday = new Date(state.year, state.month, 1).getDay()
  const daysInMonth = new Date(state.year, state.month + 1, 0).getDate()
  const todayKey = toKey(new Date())

  // นับจำนวนกิจกรรมในแต่ละวัน
  const counts = {}
  for (const a of state.activities) {
    counts[a.activity_date] = (counts[a.activity_date] || 0) + 1
  }

  for (let i = 0; i < firstWeekday; i++) {
    const blank = document.createElement('div')
    blank.className = 'day is-empty'
    grid.appendChild(blank)
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const key = toKey(new Date(state.year, state.month, day))
    const cell = document.createElement('button')
    cell.type = 'button'
    cell.className = 'day'
    cell.textContent = day
    if (key === todayKey) cell.classList.add('is-today')
    if (key === state.selectedDay) cell.classList.add('is-selected')
    if (counts[key]) {
      cell.classList.add('has-event')
      cell.dataset.count = counts[key]
      cell.setAttribute('aria-label', `วันที่ ${day} มี ${counts[key]} กิจกรรม`)
    }
    cell.addEventListener('click', () => {
      // กดซ้ำวันเดิมเพื่อกลับไปดูทั้งเดือน
      state.selectedDay = state.selectedDay === key ? null : key
      render()
    })
    grid.appendChild(cell)
  }
}

function renderList() {
  const list = $('#list')
  list.innerHTML = ''

  const monthPrefix = `${state.year}-${String(state.month + 1).padStart(2, '0')}`
  let items

  if (state.selectedDay) {
    items = state.activities.filter((a) => a.activity_date === state.selectedDay)
    $('#list-title').textContent = `กิจกรรมวันที่ ${formatThaiDate(state.selectedDay)}`
  } else {
    items = state.activities.filter((a) => a.activity_date.startsWith(monthPrefix))
    $('#list-title').textContent = `กิจกรรมเดือน${THAI_MONTHS[state.month]}`
  }

  if (items.length === 0) {
    const empty = document.createElement('li')
    empty.className = 'empty'
    empty.textContent = state.selectedDay
      ? 'ไม่มีกิจกรรมในวันนี้'
      : 'ยังไม่มีกิจกรรมในเดือนนี้'
    list.appendChild(empty)
    return
  }

  for (const item of items) {
    list.appendChild(buildActivityItem(item))
  }
}

function buildActivityItem(item) {
  const status = getStatus(item.activity_date)
  const li = document.createElement('li')
  li.className = `activity s-${status.key}`

  const title = document.createElement('h3')
  title.textContent = item.activity_name
  const badge = document.createElement('span')
  badge.className = `status ${status.key}`
  badge.textContent = status.label
  title.appendChild(badge)

  const meta = document.createElement('p')
  meta.className = 'meta'
  const place = item.location ? ` | สถานที่: ${item.location}` : ''
  meta.textContent = `วันที่ ${formatThaiDate(item.activity_date)}${place}`

  li.append(title, meta)

  if (item.description) {
    const desc = document.createElement('p')
    desc.className = 'desc'
    desc.textContent = item.description
    li.appendChild(desc)
  }

  if (state.isAdmin) {
    const actions = document.createElement('div')
    actions.className = 'admin-actions'

    const edit = document.createElement('button')
    edit.type = 'button'
    edit.className = 'btn btn-ghost btn-small'
    edit.textContent = 'แก้ไข'
    edit.addEventListener('click', () => openDialog(item))

    const del = document.createElement('button')
    del.type = 'button'
    del.className = 'btn btn-ghost btn-small btn-danger'
    del.textContent = 'ลบ'
    del.addEventListener('click', () => deleteActivity(item))

    actions.append(edit, del)
    li.appendChild(actions)
  }
  return li
}

/* ---------- เพิ่ม / แก้ไข / ลบ กิจกรรม (เฉพาะแอดมิน) ---------- */
function openDialog(item = null) {
  const form = $('#form-activity')
  form.reset()
  $('#dialog-title').textContent = item ? 'แก้ไขกิจกรรม' : 'เพิ่มกิจกรรม'
  form.elements.id.value = item?.id ?? ''
  form.elements.activity_name.value = item?.activity_name ?? ''
  form.elements.activity_date.value = item?.activity_date ?? state.selectedDay ?? ''
  form.elements.location.value = item?.location ?? ''
  form.elements.description.value = item?.description ?? ''
  $('#dialog').showModal()
}

async function saveActivity(event) {
  event.preventDefault()
  const form = event.target
  const payload = {
    activity_name: form.elements.activity_name.value.trim(),
    activity_date: form.elements.activity_date.value,
    location: form.elements.location.value.trim() || null,
    description: form.elements.description.value.trim() || null,
  }
  if (!payload.activity_name || !payload.activity_date) {
    return showMessage('กรุณากรอกชื่อกิจกรรมและวันที่จัดกิจกรรม')
  }

  const id = form.elements.id.value
  const { error } = id
    ? await supabase.from('activities').update(payload).eq('id', id)
    : await supabase.from('activities').insert(payload)

  if (error) return showMessage('บันทึกไม่สำเร็จ: ' + translateError(error))

  $('#dialog').close()
  showMessage(id ? 'แก้ไขกิจกรรมแล้ว' : 'เพิ่มกิจกรรมแล้ว', 'ok')
  // ไปที่เดือนของกิจกรรมที่เพิ่งบันทึก
  const saved = parseDate(payload.activity_date)
  state.year = saved.getFullYear()
  state.month = saved.getMonth()
  state.selectedDay = null
  await loadActivities()
}

async function deleteActivity(item) {
  if (!window.confirm(`ลบกิจกรรม "${item.activity_name}" ใช่หรือไม่?`)) return
  const { error } = await supabase.from('activities').delete().eq('id', item.id)
  if (error) return showMessage('ลบไม่สำเร็จ: ' + translateError(error))
  showMessage('ลบกิจกรรมแล้ว', 'ok')
  await loadActivities()
}

/* =====================================================================
   5) เริ่มทำงานตามหน้าที่เปิดอยู่
   ===================================================================== */
const page = document.body.dataset.page
if (page === 'auth') initAuthPage()
if (page === 'calendar') initCalendarPage()
