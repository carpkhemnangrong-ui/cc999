-- =====================================================================
-- ระบบปฏิทินกิจกรรม วิทยาลัยเทคนิคนางรอง
-- นำไปรันใน Supabase > SQL Editor (กด Run ทั้งไฟล์ได้ครั้งเดียว)
-- =====================================================================

-- 1) ตารางข้อมูลผู้ลงทะเบียน (ผูกกับ Supabase Auth) -----------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  student_id  text not null,                 -- รหัสนักศึกษา / รหัสบุคลากร
  full_name   text not null,                 -- ชื่อ-นามสกุล
  department  text not null,                 -- แผนกวิชา
  email       text not null,
  role        text not null default 'user' check (role in ('user', 'admin')),
  created_at  timestamptz not null default now()
);

-- 2) ตารางปฏิทินกิจกรรม -------------------------------------------------
create table if not exists public.activities (
  id             bigint generated always as identity primary key,
  activity_name  text not null,
  activity_date  date not null,
  location       text,
  description    text,
  created_at     timestamptz not null default now()
);

create index if not exists activities_date_idx on public.activities (activity_date);

-- 3) สร้างโปรไฟล์อัตโนมัติเมื่อมีคนสมัครสมาชิก ----------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, student_id, full_name, department, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'student_id', ''),
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce(new.raw_user_meta_data->>'department', ''),
    new.email
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 4) ฟังก์ชันตรวจว่าเป็นผู้ดูแลระบบหรือไม่ --------------------------------
create or replace function public.is_admin()
returns boolean
language sql
security definer set search_path = public
stable
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  );
$$;

-- 5) Row Level Security -------------------------------------------------
alter table public.profiles   enable row level security;
alter table public.activities enable row level security;

-- profiles: อ่านได้เฉพาะของตัวเอง (แอดมินอ่านได้ทั้งหมด)
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_admin());

-- activities: ผู้ใช้ที่ล็อกอินแล้วอ่านได้ทุกคน
drop policy if exists "activities_select_authenticated" on public.activities;
create policy "activities_select_authenticated" on public.activities
  for select to authenticated
  using (true);

-- activities: เพิ่ม/แก้ไข/ลบ ได้เฉพาะแอดมิน
drop policy if exists "activities_insert_admin" on public.activities;
create policy "activities_insert_admin" on public.activities
  for insert to authenticated
  with check (public.is_admin());

drop policy if exists "activities_update_admin" on public.activities;
create policy "activities_update_admin" on public.activities
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "activities_delete_admin" on public.activities;
create policy "activities_delete_admin" on public.activities
  for delete to authenticated
  using (public.is_admin());

-- 6) ตัวอย่างข้อมูลกิจกรรม (ลบทิ้งได้) --------------------------------------
insert into public.activities (activity_name, activity_date, location, description) values
  ('ปฐมนิเทศนักเรียน นักศึกษาใหม่', current_date + 3,  'หอประชุมวิทยาลัย', 'แนะนำวิทยาลัย กฎระเบียบ และการจัดการเรียนการสอนสำหรับผู้เข้าใหม่'),
  ('กีฬาสีภายในวิทยาลัย',           current_date + 10, 'สนามกีฬาวิทยาลัย', 'แข่งขันกีฬาสีระหว่างแผนกวิชา เริ่มพิธีเปิดเวลา 08.00 น.'),
  ('วันไหว้ครู',                     current_date + 17, 'หอประชุมวิทยาลัย', 'พิธีไหว้ครูประจำปีการศึกษา'),
  ('อบรมการใช้งาน Git และ GitHub',   current_date - 5,  'ห้องปฏิบัติการคอมพิวเตอร์', 'อบรมเชิงปฏิบัติการสำหรับนักศึกษาแผนกวิชาเทคโนโลยีสารสนเทศ');

-- =====================================================================
-- วิธีตั้งผู้ดูแลระบบ: สมัครสมาชิกผ่านเว็บก่อน แล้วรันคำสั่งนี้ (แก้อีเมล)
--   update public.profiles set role = 'admin' where email = 'admin@example.com';
-- =====================================================================
