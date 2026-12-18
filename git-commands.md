# ลำดับคำสั่ง Git (แยก commit ตามความคืบหน้า)

```bash
git init
git branch -M main

# 1) โครงโปรเจกต์
git add package.json vite.config.js .gitignore .env.example
git commit -m "ตั้งค่าโครงโปรเจกต์และ .gitignore"

# 2) หน้าลงทะเบียน / เข้าสู่ระบบ
git add index.html style.css
git commit -m "เพิ่มหน้าลงทะเบียนและเข้าสู่ระบบ"

# 3) เชื่อมต่อ Supabase
git add app.js supabase/schema.sql
git commit -m "เชื่อมต่อ Supabase: สมัครสมาชิก ตรวจสอบสิทธิ์ และตาราง RLS"

# 4) หน้าปฏิทินกิจกรรม
git add calendar.html
git commit -m "เพิ่มหน้าปฏิทินกิจกรรมและการจัดการกิจกรรมสำหรับผู้ดูแล"

# 5) เอกสาร
git add README.md docs/
git commit -m "เพิ่ม README และผังงาน Flowchart"

# ส่งขึ้น GitHub (สร้าง repository เปล่าบน GitHub ก่อน แล้วแก้ URL)
git remote add origin https://github.com/<ชื่อผู้ใช้>/<ชื่อ-repo>.git
git push -u origin main
```
