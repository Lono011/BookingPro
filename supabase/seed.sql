-- Demo catalog. Do not copy customer data into a real deployment.
insert into public.businesses(id,slug,name,description,address,timezone,accent_color) values ('10000000-0000-4000-8000-000000000001','bookingpro','BookingPro','Онлайн-запись к специалистам.','','Asia/Yekaterinburg','#94513f') on conflict(id) do nothing;
insert into public.services(id,business_id,name,description,price_amount,duration_minutes,sort_order) values
('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','Мужская стрижка','Классическая и современная форма с укладкой.',1200,45,0),
('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','Оформление бороды','Чёткие контуры, выравнивание и уход.',700,30,1),
('20000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000001','Стрижка + борода','Полный комплекс для аккуратного образа.',1700,75,2),
('20000000-0000-4000-8000-000000000004','10000000-0000-4000-8000-000000000001','Детская стрижка','Комфортное и бережное обслуживание.',900,40,3),
('20000000-0000-4000-8000-000000000005','10000000-0000-4000-8000-000000000001','Камуфляж седины','Естественное выравнивание оттенка волос.',1000,45,4) on conflict(id) do nothing;
insert into public.staff(id,business_id,name,title,bio,sort_order) values
('30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','Александр Морозов','Арт-директор','Классические формы и точные фейды.',0),
('30000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','Дмитрий Волков','Барбер','Современные стрижки и оформление бороды.',1),
('30000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000001','Илья Соколов','Барбер','Индивидуальный подход и уход за волосами.',2) on conflict(id) do nothing;
insert into public.staff_services(business_id,staff_id,service_id) select st.business_id,st.id,s.id from public.staff st join public.services s on s.business_id=st.business_id where st.business_id='10000000-0000-4000-8000-000000000001' and (st.sort_order<>2 or s.sort_order<>4) on conflict do nothing;
insert into public.working_hours(staff_id,weekday,start_local,end_local) select st.id,d,interval_start,interval_end from public.staff st cross join generate_series(0,6) d cross join (values('10:00'::time,'13:00'::time),('14:00'::time,'20:00'::time)) as intervals(interval_start,interval_end) where st.business_id='10000000-0000-4000-8000-000000000001' and d<>mod(st.sort_order+1,7) on conflict do nothing;
-- After creating an Auth user in Supabase Dashboard (disable public signup), create the profile:
-- insert into public.profiles(user_id,business_id,role,display_name) values ('AUTH_USER_UUID','10000000-0000-4000-8000-000000000001','admin','Administrator');
