/* ภาษาไทย / อังกฤษ — แปลข้อความที่วาดลงหน้าจอแล้ว จึงไม่ต้องแก้ทุกจุดที่สร้าง HTML
   ชื่อคน ชื่อบริษัท และข้อความที่ผู้ใช้พิมพ์เอง ไม่ถูกแปล (ไม่อยู่ในพจนานุกรม) */
// shortcut: แปลด้วยการจับคู่ข้อความตรง ๆ — ถ้าชื่อบริษัท/ข้อความลูกค้ามีคำเดียวกับในพจนานุกรม จะถูกแปลไปด้วย, ถ้าต้องการแม่นยำกว่านี้ต้องเปลี่ยนไปใช้คีย์ข้อความทุกจุดที่สร้าง HTML
const LANGS = [['th', 'ไทย'], ['en', 'English']];
let lang = (() => { try { return localStorage.getItem('gitsd-lang') === 'en' ? 'en' : 'th'; } catch { return 'th'; } })();

/* คำที่อาจอยู่ในชื่อบริษัทของลูกค้า — แปลเฉพาะเมื่อข้อความทั้งก้อนตรงกันเท่านั้น */
const WHOLE_ONLY = new Set(['บริษัท', 'จำกัด', 'มหาชน', 'ห้างหุ้นส่วน', 'ร้าน', 'สาขา', 'คลินิก']);

const EN = {
  /* ทั่วไป */
  'หน้าหลัก': 'Home', 'งาน': 'Jobs', 'งานของฉัน': 'My jobs', 'งานทั้งหมด': 'All jobs', 'ฉัน': 'Me', 'ของฉัน': 'my', 'เมนูหลัก': 'Main menu',
  'โปรเจกต์': 'Projects', 'ทีมช่าง': 'Technicians', 'ภารกิจ': 'Mission', 'บริษัทลูกค้า': 'Customer companies',
  'รายงาน': 'Reports', 'ผู้ใช้และสิทธิ์': 'Users & permissions', 'บันทึกตรวจสอบ': 'Audit log',
  'ทั้งหมด': 'All', 'บันทึก': 'Save', 'ยกเลิก': 'Cancel', 'ปิด': 'Close', 'ลบ': 'Delete', 'แก้ไข': 'Edit',
  'เพิ่ม': 'Add', 'ยืนยัน': 'Confirm', 'ส่ง': 'Send', 'ค้นหา': 'Search', 'ล้าง': 'Clear', 'ย่อ': 'Collapse', 'ขยาย': 'Expand',
  'กลับ': 'Back', 'กลับไปหน้าก่อนหน้า': 'Back to previous page', 'กลับหน้าหลัก': 'Back to home', 'ไว้ทีหลัง': 'Later',
  'ไม่มี': 'None', 'ยังไม่มี': 'None yet', 'ยังไม่ระบุ': 'Not set', 'ไม่มีให้เว้นว่าง': 'Leave blank if none',
  'คน': 'people', 'รายการ': 'items', 'ชม.': 'h', 'ชั่วโมง': 'hours', 'นาที': 'minutes', 'ดาว': 'stars', 'บริษัท': 'Company',
  'เมื่อสักครู่': 'just now', 'นาทีที่แล้ว': 'minutes ago', 'ชม.ที่แล้ว': 'h ago', 'อีก': 'in', 'ล่าช้า': 'overdue',
  'โดย': 'by', 'ให้': 'to', 'แล้ว': 'done', 'ด้านล่าง': 'below', 'ว่าง': 'Available', 'ค้าง': 'open',

  /* สถานะงาน */
  'ใหม่': 'New', 'มอบหมายแล้ว': 'Assigned', 'กำลังดำเนินการ': 'In progress', 'พักงาน': 'On hold',
  'รอลูกค้าเซ็นรับ': 'Awaiting sign-off', 'ปิดงาน': 'Closed', 'ปิดแล้ว': 'Closed', 'เสร็จแล้ว': 'Done',
  'ได้รับเรื่องแล้ว': 'Received', 'มอบหมายช่างแล้ว': 'Technician assigned', 'ช่างกำลังแก้ไข': 'Technician working',
  'รอดำเนินการ': 'Pending', 'รอคุณยืนยันงาน': 'Waiting for your confirmation', 'เสร็จสิ้น': 'Completed',
  'รับเรื่อง': 'Received', 'มอบหมายช่าง': 'Assign technician', 'กำลังแก้ไข': 'Working', 'ยังไม่มอบหมาย': 'Unassigned',
  'รอมอบหมาย': 'To assign', 'กำลังทำ': 'In progress', 'รอเซ็นรับ': 'To sign off', 'ต้องทำ': 'To do',
  'ยังไม่เสร็จ': 'Not finished', 'เปิดอยู่': 'open', 'งานเปิด': 'open jobs', 'งานเปิดอยู่': 'Open jobs', 'งานเสร็จ': 'Jobs done',

  /* ความสำคัญ */
  'ความสำคัญ': 'Priority', 'ด่วนมาก': 'Urgent', 'ด่วน': 'Urgent', 'สูง': 'High', 'ปานกลาง': 'Medium', 'ต่ำ': 'Low',
  'ไม่เร่งด่วน': 'Not urgent', 'กระทบงานหลายคน': 'Affects several people', 'มีงานด่วน': 'has urgent jobs',

  /* ประเภทงาน / หมวดหมู่ */
  'ประเภท': 'Type', 'ประเภทงาน': 'Job type', 'งานบริการ': 'Service', 'ร้องเรียน': 'Complaint', 'งานโครงการ': 'Project work',
  'เครื่องพิมพ์': 'Printer', 'อินเทอร์เน็ต/เครือข่าย': 'Internet / network', 'บัญชี/รหัสผ่าน': 'Account / password',
  'ติดตั้งเครื่อง': 'Installation', 'ซ่อมอุปกรณ์': 'Repair', 'กล้องวงจรปิด': 'CCTV', 'อื่น ๆ': 'Other',

  /* บทบาท */
  'ลูกค้า': 'Customer', 'ช่างเทคนิค': 'Technician', 'หัวหน้าทีม': 'Team leader', 'ผู้ดูแลระบบ': 'Administrator',
  'ช่าง': 'Technician', 'Contact Person': 'Contact person', 'ทีมบริการภาคสนาม': 'Field service team',
  'ผู้ใช้ตามบทบาท': 'Users by role', 'ตารางสิทธิ์ตามบทบาท': 'Permissions by role', 'ผู้ใช้ในระบบ': 'Users',

  /* เข้าสู่ระบบ */
  'เข้าสู่ระบบ': 'Sign in', 'เข้าสู่ระบบเจ้าหน้าที่': 'Staff sign-in', 'ออกจากระบบ': 'Sign out',
  'สำหรับช่าง หัวหน้าทีม และผู้ดูแลระบบ': 'For technicians, team leaders and administrators',
  'Guru IT Service Desk · สำหรับลูกค้า': 'Guru IT Service Desk · for customers',
  'อีเมลที่ลงทะเบียน': 'Registered email', 'เข้าสู่ระบบสำหรับช่าง / เจ้าหน้าที่': 'Sign in as technician / staff',
  'กลับไปเข้าสู่ระบบลูกค้า': 'Back to customer sign-in', 'กลับไปหน้าเข้าสู่ระบบ': 'Back to sign-in', 'ยังไม่มีบัญชี?': 'No account yet?',
  'เปิดลิงก์สมัครที่ได้จากContact Person หรือค้นหาบริษัทของคุณ': 'Open the invite link from your contact person, or search for your company',
  'รหัส หรือชื่อบริษัท': 'Company code or name', 'สมัคร': 'Sign up', 'สมัครใช้งาน': 'Sign up',
  'เริ่มต้นใช้งาน': 'Get started', 'สร้างบัญชีผู้ดูแลระบบคนแรก': 'Create the first administrator account',
  'สร้างบัญชีและเข้าใช้งาน': 'Create account and sign in', 'สร้างผู้ดูแลระบบคนแรก': 'Created the first administrator',
  'เริ่มต้นระบบ': 'System setup',
  'จากนั้นเพิ่มหัวหน้าทีม ช่าง และบริษัทลูกค้าได้ในระบบ': 'You can then add team leaders, technicians and customer companies',
  'อีเมลไม่ถูกต้อง (เช่น name@company.com)': 'Invalid email (e.g. name@company.com)',
  'อีเมลนี้มีในระบบแล้ว': 'That email is already in use',
  'อีเมลนี้เป็นบัญชีลูกค้า — กด': 'That email is a customer account — press',
  'อีเมลนี้เป็นบัญชีเจ้าหน้าที่ — กด': 'That email is a staff account — press',
  'ไม่พบบัญชีของอีเมลนี้ — สมัครด้วยลิงก์จากContact Person หรือรอการอนุมัติ': 'No account for that email — sign up with the invite link from your contact person, or wait for approval',
  'ไม่พบบัญชีเจ้าหน้าที่ของอีเมลนี้ — ติดต่อหัวหน้าทีมหรือผู้ดูแลระบบ': 'No staff account for that email — contact your team leader or an administrator',
  'เข้าใช้งานในฐานะ': 'Signed in as', 'ยืนยันตัวตนด้วยการเข้าสู่ระบบ': 'Identity confirmed by sign-in',
  'พิมพ์รหัส หรือชื่อบริษัทอย่างน้อย 3 ตัวอักษร': 'Enter the company code, or at least 3 letters of the name',
  'ไม่พบบริษัท — ตรวจชื่ออีกครั้ง หรือขอลิงก์จากContact Person': 'Company not found — check the name, or ask your representative for a link',
  'แตะเพื่อสมัครในนามบริษัทนี้': 'Tap to sign up with this company',

  /* สมัคร / อนุมัติสมาชิก */
  'ชื่อ-นามสกุล': 'Full name', 'ชื่อ': 'Name', 'อีเมล': 'Email', 'อีเมล (ใช้เข้าสู่ระบบ)': 'Email (used to sign in)',
  'เบอร์โทร': 'Phone', 'โทร': 'Phone', 'ทำงานที่': 'Works at', 'รูปของคุณ (ไม่บังคับ)': 'Your photo (optional)',
  'รูปของคุณ': 'Your photo', 'เปลี่ยนรูป': 'Change photo', 'รูปโปรไฟล์': 'Profile photo',
  'ส่งคำขอ': 'Send request', 'ส่งคำขอแล้ว': 'Request sent', 'กลับหน้าเข้าสู่ระบบ': 'Back to sign-in',
  'Contact Personจะยืนยันว่าคุณเป็นพนักงานจริง ก่อนเข้าใช้งาน': 'Your contact person will confirm you work there before you get access',
  'จะยืนยันว่าคุณเป็นพนักงานจริง': 'will confirm that you work there',
  'เมื่ออนุมัติแล้วคุณจะเข้าใช้งานได้ทันที': 'Once approved you can sign in right away',
  'ตัวแทนของ': 'The representative of', 'ลิงก์สมัคร': 'Invite link',
  'ลิงก์สมัครไม่ถูกต้อง — ขอลิงก์ใหม่จากContact Personของคุณ': 'Invalid invite link — ask your contact person for a new one',
  'คำขอเข้าใช้งาน': 'Access requests', 'คำขอเข้าใช้งานใหม่': 'New access request', 'ขอเข้าใช้งานในนาม': 'requests access for',
  'ยอมรับ': 'Accept', 'ปฏิเสธ': 'Reject', 'ปฏิเสธคำขอแล้ว': 'Request rejected', 'เข้าใช้งานได้แล้ว': 'can now sign in',
  'สมาชิกใหม่': 'new member', 'อนุมัติ': 'Approve', 'อนุมัติไม่ได้:': 'Cannot approve:',
  '— กดปฏิเสธ แล้วให้สมัครด้วยอีเมลอื่น': '— reject it and ask them to sign up with another email',
  'อีเมล/เบอร์นี้ส่งคำขอแล้ว รอContact Personอนุมัติ': 'That email or phone already has a request waiting for approval',
  'ชวนพนักงานเข้าใช้งาน': 'Invite staff', 'ส่งลิงก์สมัคร — คุณเป็นผู้อนุมัติ': 'Send an invite link — you approve the requests',
  'ส่งลิงก์นี้ให้พนักงาน (เช่นทาง LINE) — เมื่อมีคนสมัคร คำขอจะขึ้นที่หน้าหลักของคุณให้กดยอมรับ': 'Send this link to your staff (for example on LINE) — requests appear on your home page for you to accept',
  'แชร์ลิงก์': 'Share link', 'คัดลอกลิงก์': 'Copy link', 'คัดลอกลิงก์แล้ว — ส่งให้พนักงานได้เลย': 'Link copied — send it to your staff',
  'กดค้างที่ลิงก์ด้านบนเพื่อคัดลอก': 'Press and hold the link above to copy it',
  'บริษัทของฉัน': 'My company', 'ชวนและอนุมัติพนักงานของบริษัทได้': 'Can invite and approve the company’s staff',

  /* แจ้งปัญหา */
  'แจ้งปัญหา': 'Report an issue', 'แจ้งปัญหาใหม่': 'Report a new issue', 'สร้างงาน': 'Create job', 'สร้างงานใหม่': 'New job',
  'ร้องเรียน / ติชม': 'Complaint / feedback', 'ร้องเรียน / ติชมบริการ': 'Complaint / service feedback',
  'บอกเราสั้น ๆ ว่าเกิดอะไรขึ้น': 'Tell us briefly what happened', 'ปัญหาที่พบ': 'The problem',
  'เรื่องที่ร้องเรียน': 'What the complaint is about',
  'เล่าสิ่งที่ไม่พอใจ — หัวหน้าทีมจะดูแลเรื่องนี้โดยตรง': 'Tell us what went wrong — the team leader handles this directly',
  'เช่น เครื่องพิมพ์ชั้น 2 พิมพ์ไม่ออก': 'e.g. the printer on floor 2 will not print',
  'เช่น ช่างมาช้ากว่านัด ไม่มีใครโทรแจ้ง': 'e.g. the technician arrived late and nobody called',
  'เช่น คอมพิวเตอร์เปิดไม่ติด': 'e.g. the computer will not start',
  'เช่น ชั้น 2 ห้องบัญชี': 'e.g. floor 2, accounts room', 'ชั้น / ห้อง / จุด': 'Floor / room / spot',
  'ที่ไหน?': 'Where?', 'สถานที่': 'Site', 'สถานที่และรายละเอียด': 'Site and details', 'รายละเอียด': 'Details',
  'อาการที่พบ เกิดตั้งแต่เมื่อไร': 'What happens, and since when', 'หัวข้อ': 'Subject',
  'พูดแทนพิมพ์': 'Speak instead of typing', 'พูดแจ้งปัญหา': 'Report by voice', 'พูด': 'Speak', 'พิมพ์ด้วยเสียง': 'Voice typing',
  'ถ่าย / แนบรูป': 'Take / attach photo', 'ถ่ายรูปแจ้ง': 'Report with a photo', 'แนบรูป': 'Attach photo',
  'แจ้งปัญหาพร้อมรูปภาพ': 'Report with photos', 'รูป': 'photos', 'รูปที่': 'photo', 'ลบรูปที่': 'Remove photo',
  'แนบได้สูงสุด': 'You can attach at most', 'แนบได้อีก': 'You can attach',
  'เปิดไฟล์รูปนี้ไม่ได้': 'Cannot open that image', 'ดูรูปขนาดใหญ่': 'View larger', 'รูปขนาดใหญ่': 'Larger image', 'ปิดรูป': 'Close image',
  'กำลังฟัง… พูดได้เลย แตะไมค์อีกครั้งเมื่อพูดจบ': 'Listening… speak now, tap the mic again when you are done',
  'กรุณาอนุญาตให้ใช้ไมโครโฟน': 'Please allow microphone access',
  'ใช้เสียงไม่ได้ในตอนนี้ — พิมพ์แทนได้': 'Voice is unavailable right now — you can type instead',
  'ไม่ได้ยินเสียง ลองใหม่อีกครั้ง': 'Nothing heard, please try again',
  'กรุณาพิมพ์ พูด หรือแนบรูปปัญหาที่พบ': 'Please type, speak or attach a photo of the problem',
  'ส่งเรื่อง': 'Submit', 'ส่งเรื่องเรียบร้อย': 'Submitted', 'เราได้รับเรื่องแล้ว': 'We have received your report',
  'ทีมงานจะจัดช่างและติดต่อกลับ': 'Our team will assign a technician and get back to you',
  'ทีมงานกำลังจัดช่างที่เหมาะสมให้คุณ': 'We are finding the right technician for you',
  'ทีมงานจะแจ้งความคืบหน้า': 'We will keep you posted', 'เราจะแจ้งทันทีเมื่อเสร็จ': 'We will tell you as soon as it is done',
  'ใช้งานไม่ได้เลย / กระทบหลายคน': 'Completely down / affects many people',
  'ใช้งานไม่ได้ทั้งหมด': 'Completely down', 'ใช้งานได้บางส่วน': 'Partly working',
  'กรุณาเลือกสถานที่': 'Please choose a site', 'กรุณาเลือกประเภทปัญหา': 'Please choose a problem type',
  'กรุณากรอกหัวข้อ': 'Please enter a subject', 'กรุณากรอกข้อมูลนี้': 'Please fill this in',

  /* รายการงาน / รายละเอียดงาน */
  'เฉพาะงานที่มอบหมายให้คุณ': 'Only jobs assigned to you', 'ทุกงานในระบบ': 'Every job in the system',
  'ค้นหาเลขงาน หัวข้อ สถานที่…': 'Search job number, subject, site…', 'ค้นหางาน': 'Search jobs',
  'ไม่พบงานที่ตรงเงื่อนไข': 'No jobs match', 'ไม่พบงานนี้': 'Job not found', 'ไม่พบข้อมูล': 'Not found',
  'ยังไม่มีงาน — มีอะไรให้ช่วย กดปุ่ม + ได้เลย': 'No jobs yet — press + if we can help with anything',
  'ยังไม่มีงาน': 'No jobs yet', 'ไม่มีงาน': 'No jobs', 'ไม่มีงานค้าง': 'No jobs outstanding',
  'ไม่มีงานค้าง — ทุกอย่างเรียบร้อย': 'Nothing outstanding — all clear',
  'งานล่าสุด': 'Recent jobs', 'งานที่กำลังทำ': 'Jobs in progress', 'งานที่ทำเสร็จ': 'Completed jobs',
  'รายละเอียดงาน': 'Job details', 'ปัญหาที่แจ้ง': 'Reported problem', 'การสนทนา': 'Conversation',
  'ประวัติ': 'History', 'ขั้นตอนงาน': 'Job steps', 'ขั้นตอนถัดไป': 'Next step',
  'ไม่มีขั้นตอนถัดไปสำหรับบทบาทนี้': 'No next step for this role',
  'ผู้รับผิดชอบ': 'Assigned to', 'ผู้ปฏิบัติงาน ·': 'Technician ·', 'ช่าง:': 'Technician:',
  'มอบหมาย': 'Assign', 'มอบหมายงาน': 'Assign job', 'ย้ายผู้รับผิดชอบ': 'Reassign', 'มอบหมาย / ย้ายงาน': 'Assign / reassign',
  'กรุณาเลือกผู้รับผิดชอบ': 'Please choose someone', 'แนะนำ': 'Suggested', '— ถนัด': '— skilled in', 'ถนัด': 'Skills',
  'เปลี่ยนสถานะ': 'Change status', 'เปลี่ยนสถานะงาน': 'Change job status', 'เปลี่ยนสถานะงานของตัวเอง': 'Change status of their own jobs',
  'เปลี่ยนสถานะได้เฉพาะช่างที่รับผิดชอบงานนี้': 'Only the assigned technician can change the status',
  'เริ่มงาน': 'Start', 'เริ่มดำเนินการ': 'Start work', 'กลับมาทำต่อ': 'Resume', 'พักงานชั่วคราว': 'Put on hold',
  'เหตุผลที่พักงาน (ลูกค้าเห็น)': 'Reason for the hold (customers see this)',
  'เช่น รออะไหล่ 2-3 วัน / รอลูกค้าสะดวก': 'e.g. waiting for parts for a few days / waiting for the customer',
  'เปิดงานอีกครั้ง': 'Reopen', 'เหตุผลที่เปิดงานอีกครั้ง': 'Reason for reopening',
  'เช่น ลูกค้าแจ้งว่าปัญหากลับมาอีก': 'e.g. the customer says the problem came back',
  'งานนี้ปิดแล้ว — หัวหน้าทีมเปิดงานอีกครั้งได้': 'This job is closed — a team leader can reopen it',
  'ปิดงานโดยไม่มีลายเซ็น': 'Close without a signature', 'ปิดงาน (ไม่มีลายเซ็น)': 'Close (no signature)',
  'ปิดงานโดยไม่มีลายเซ็นลูกค้า': 'Closing without the customer’s signature',
  'ปิดงาน (ไม่มีลายเซ็น) / เปิดซ้ำ': 'Close (no signature) / reopen',
  'เช่น ลูกค้ายืนยันทางโทรศัพท์ / ติดต่อลูกค้าไม่ได้เกิน 7 วัน': 'e.g. confirmed by phone / customer unreachable for over 7 days',
  'ปิดแล้ว ขอบคุณที่ใช้บริการ': 'Closed — thank you', 'ขอบคุณที่ใช้บริการ': 'Thank you for your business',
  'เสร็จเรียบร้อย': 'All done', 'แจ้งเมื่อ': 'reported', 'แจ้ง': 'reported', 'วันที่แจ้ง': 'Reported on',

  /* ความเห็น / work log / โน้ต */
  'ตอบลูกค้า': 'Reply to customer', 'คุยกับทีมงาน': 'Talk to the team', 'บันทึกภายใน': 'Internal note',
  'พิมพ์ข้อความถึงทีมงาน…': 'Write a message to the team…', 'พิมพ์ข้อความถึงลูกค้า…': 'Write a message to the customer…',
  'ลูกค้าจะเห็นข้อความนี้': 'The customer will see this', 'เห็นเฉพาะทีมงาน — ลูกค้าไม่เห็น': 'Team only — customers cannot see this',
  'ส่งข้อความแล้ว': 'Message sent', 'บันทึกภายในแล้ว': 'Internal note saved', 'ยังไม่มีข้อความ': 'No messages yet',
  'เพิ่มข้อความ': 'Add a message', 'ข้อความ': 'Message', '(ภายใน)': '(internal)', '(ทีมงาน)': '(team)', '(สาธารณะ)': '(public)',
  'บันทึกการทำงาน': 'Work log', 'บันทึกการทำงานแล้ว': 'Work log saved', 'ยังไม่มีบันทึกการทำงาน': 'No work log yet',
  'ทำอะไรไป ใช้เวลาเท่าไร…': 'What you did and how long it took…',
  'บันทึกสำหรับทีมงาน…': 'Note for the team…', 'เห็นบันทึกภายใน / Work log': 'See internal notes / work log',
  'โน้ตส่วนตัว': 'Private notes', 'โน้ตใหม่': 'New note', 'ยังไม่มีโน้ต': 'No notes yet', 'ลบโน้ต': 'Delete note',
  'จดอะไรก็ได้…': 'Jot anything down…', 'เห็นเฉพาะคุณ': 'Only you can see this', 'โน้ต · เห็นเฉพาะคุณ': 'Notes · only you',

  /* ใบรายงาน / เซ็นรับ / คะแนน */
  'ใบรายงาน': 'Service report', 'ใบรายงานการปฏิบัติงาน': 'Service report', 'ดูใบรายงาน': 'View report',
  'ดูใบรายงานฉบับเต็ม': 'View the full report', 'ดู / พิมพ์ใบรายงาน': 'View / print reports',
  'ออกใบรายงาน': 'Issue report', 'ทำเสร็จ — ออกใบรายงาน': 'Finish — issue report', 'ทำเสร็จ': 'Finish',
  'ออกใบรายงานเมื่อทำเสร็จ': 'Issue a report when the work is done', 'ออกใบรายงานเมื่อเสร็จงาน': 'Issue a report on completion',
  'สรุปงานที่ทำ': 'Summary of the work', 'สรุปงาน': 'Work summary', 'กรุณาสรุปงานที่ทำ': 'Please summarise the work',
  'รายละเอียดการดำเนินงาน': 'What was done',
  'เช่น เปลี่ยนลูกกลิ้งดึงกระดาษ ทดสอบพิมพ์ 20 แผ่นปกติ': 'e.g. replaced the paper roller, test-printed 20 pages fine',
  'ลูกค้าจะเห็นใบรายงานนี้และใช้เซ็นรับงาน — เขียนให้ลูกค้าเข้าใจ': 'The customer reads this report and signs it — write it plainly',
  'อุปกรณ์ / อะไหล่ที่ใช้': 'Parts used', 'อุปกรณ์/อะไหล่': 'Parts', 'เวลาที่ใช้': 'Time spent', 'เวลาที่ใช้ (ชั่วโมง)': 'Time spent (hours)',
  'ชั่วโมงทำงานรวม': 'Total hours', 'รูปหลังซ่อม': 'Photos after the work', 'รูปหลังดำเนินการ': 'Photo after the work',
  'รูปภาพประกอบ': 'Photos', 'รูปปัญหาที่ลูกค้าถ่าย': 'Photo taken by the customer',
  'เซ็นรับงาน': 'Sign off', 'เซ็นรับ': 'Sign off', 'เซ็นชื่อ': 'Sign', 'ลงนาม': 'Sign', 'เซ็นแล้ว': 'Signed',
  'เซ็นรับแล้ว': 'Signed off', 'ลูกค้าเซ็นรับแล้ว': 'Customer signed off', 'ลูกค้าเซ็นรับงาน': 'Customer sign-off',
  'เซ็นรับงานเรียบร้อย': 'Signed off', 'เซ็นรับงานแล้ว — ปิดงานเรียบร้อย': 'Signed off — the job is closed',
  'เซ็นรับงานและให้คะแนน': 'Sign off and rate', 'ตรวจสอบและเซ็นรับงาน': 'Review and sign off',
  'ตรวจสอบผลงานแล้วเซ็นรับได้เลย': 'Check the work, then sign off',
  'งานเสร็จแล้ว — กรุณาเซ็นรับ': 'The work is done — please sign off',
  'งานเสร็จแล้ว — รอคุณเซ็นรับ': 'The work is done — waiting for your sign-off',
  'งานเสร็จแล้ว — กรุณาตรวจสอบใบรายงาน': 'The work is done — please check the report',
  'รอคุณเซ็นรับ': 'Waiting for your sign-off', 'รอลงนาม': 'Awaiting signature', 'สถานะลงนาม': 'Signature status',
  'รอลูกค้าเซ็นรับงาน — เมื่อเซ็นแล้วงานจะปิดอัตโนมัติ': 'Waiting for the customer to sign — the job closes automatically once they do',
  'ให้ลูกค้าเซ็น': 'Let the customer sign', 'เซ็นหน้างาน': 'Sign on site', 'เซ็นผ่านแอป': 'Signed in the app',
  'ให้ลูกค้าเซ็นบนเครื่องนี้': 'Let the customer sign on this device',
  'ให้ลูกค้าเซ็นบนเครื่องนี้ทันที': 'Hand the device to the customer to sign now',
  'ให้ลูกค้าเซ็นรับงานบนเครื่องนี้': 'Let the customer sign off on this device',
  'ให้ลูกค้าเซ็นรับงานหน้างาน': 'Let the customer sign on site', 'ให้ลูกค้าเซ็นหน้างาน': 'Customer signs on site',
  'ยื่นเครื่องให้ลูกค้าตรวจสอบและเซ็นรับงาน': 'Hand the device to the customer to check and sign',
  'เหมาะเมื่ออยู่หน้างานกับลูกค้า': 'Best when you are on site with the customer',
  'ส่งให้ลูกค้าเซ็นในแอป': 'Send to the customer to sign in the app',
  'ลงนามบนอุปกรณ์ของช่าง ณ หน้างาน': 'Signed on the technician’s device on site',
  'ลงนามผ่านแอปของลูกค้า': 'Signed in the customer’s app',
  'ช่องเซ็นชื่อ': 'Signature box', 'ลายเซ็น': 'Signature', 'ลายเซ็นผู้รับบริการ': 'Customer signature',
  'ใช้นิ้วหรือเมาส์เซ็นในกรอบนี้': 'Sign in this box with your finger or mouse',
  'กรุณาเซ็นชื่อในกรอบ': 'Please sign in the box', 'กรุณากรอกชื่อผู้รับงาน': 'Please enter the name of the person signing',
  'ชื่อผู้รับงาน': 'Name of person signing', 'ผู้ลงนาม': 'Signed by', 'ผู้รับบริการ': 'Customer', 'วันที่ลงนาม': 'Signed on',
  'เช่น ผู้จัดการสาขา': 'e.g. branch manager', 'ตำแหน่ง': 'Position',
  'การเซ็นนี้ยืนยันว่าได้รับบริการตามใบรายงานนี้เรียบร้อยแล้ว': 'Signing confirms the service in this report was delivered',
  'ปิดโดยไม่มีลายเซ็น': 'Closed without a signature',
  'หมายเหตุ: ปิดงานโดยไม่มีลายเซ็นลูกค้า —': 'Note: closed without the customer’s signature —',
  'งานยังไม่เรียบร้อย': 'The work is not right', 'ยังไม่เรียบร้อย': 'Not right', 'ยังไม่เรียบร้อย:': 'Not right:',
  'ส่งกลับให้ช่าง': 'Send back to the technician', 'ส่งกลับให้ช่างแล้ว': 'Sent back to the technician',
  'ส่งกลับไปแก้ไข': 'Send back for more work', 'สิ่งที่ต้องแก้ไขเพิ่ม': 'What still needs fixing',
  'ลูกค้าส่งงานกลับ': 'Customer sent the job back', 'ปัญหาที่ยังพบ': 'What is still wrong',
  'กรุณาระบุปัญหาที่ยังพบ': 'Please say what is still wrong',
  'เช่น ยังพิมพ์ไม่ออกที่เครื่องชั้น 2': 'e.g. the printer on floor 2 still will not print',
  'เช่น ทดสอบไม่ผ่านที่เครื่องลูกค้าอีก 1 เครื่อง': 'e.g. one more of the customer’s machines failed the test',
  'งานจะถูกส่งกลับให้ช่างดำเนินการต่อ': 'The job goes back to the technician',
  'ให้คะแนน': 'Rate', 'ให้คะแนนบริการ': 'Rate the service', 'ให้คะแนนความพึงพอใจ': 'Rate your satisfaction',
  'ให้ลูกค้าให้คะแนนบริการ': 'Let the customer rate the service', 'ให้ลูกค้าให้คะแนนหน้างาน': 'Let the customer rate on site',
  'บริการครั้งนี้เป็นอย่างไร?': 'How was the service?', 'บริการครั้งล่าสุดเป็นอย่างไร?': 'How was your last service?',
  'แตะดาวเพื่อให้คะแนน': 'Tap a star to rate', 'แตะเพื่อให้คะแนน': 'Tap to rate',
  'แตะเพื่อให้คะแนน — ใช้เวลา 5 วินาที': 'Tap to rate — it takes 5 seconds',
  'อยากบอกอะไรเพิ่มเติม (ไม่บังคับ)': 'Anything else you want to tell us (optional)',
  'ส่งคะแนน': 'Send rating', 'ขอบคุณสำหรับคะแนน': 'Thank you for the rating', 'คะแนน': 'Rating',
  'คะแนน (1-5)': 'Rating (1-5)', 'ความพึงพอใจ': 'Satisfaction', 'ความพึงพอใจเฉลี่ย': 'Average satisfaction',
  'ความคิดเห็น': 'Comment', 'ความคิดเห็นลูกค้า': 'Customer comment', 'จาก 5 ดาว': 'out of 5',
  'ต้องปรับปรุง': 'Poor', 'พอใช้': 'Fair', 'ดี': 'Good', 'ดีมาก': 'Excellent',

  /* ภารกิจ / GPS */
  'ติดตามช่าง': 'Track technicians', 'ติดตามช่างภาคสนาม': 'Track field technicians', 'ภารกิจภาคสนาม': 'Field mission',
  'ไม่มีภารกิจในขณะนี้': 'No missions right now', 'เห็นตำแหน่งเฉพาะช่างในทีมของคุณ': 'You only see technicians in your team',
  'แชร์ตำแหน่งเฉพาะระหว่างภารกิจ · ลูกค้าเห็นแค่': 'Location is shared only during a mission · customers only see',
  'กำลังเดินทาง': 'On the way', 'กำลังเดินทางไปหาคุณ': 'On the way to you', 'ออกเดินทาง': 'Set off',
  'ถึงหน้างาน': 'Arrive on site', 'ถึงหน้างานแล้ว': 'Arrived on site', 'ถึงที่หมายแล้ว': 'Arrived',
  'อยู่ที่หน้างานแล้ว': 'On site', 'กำลังปฏิบัติงาน': 'Working', 'เริ่มปฏิบัติงาน': 'Start working',
  'จบภารกิจ': 'End mission', 'รับงานแล้ว': 'Accepted', 'ออกเมื่อ': 'left at', 'ตำแหน่งล่าสุด': 'Last position',
  'เริ่มแชร์ตำแหน่ง': 'Start sharing location', 'สิ้นสุดการแชร์ตำแหน่ง': 'Stopped sharing location',
  'จะเริ่มแชร์ตำแหน่งเมื่อกด': 'Location sharing starts when you press',
  'ช่างยังไม่เริ่มแชร์ตำแหน่ง': 'The technician has not started sharing location',
  'ดูตำแหน่ง GPS': 'See GPS location', 'ดูตำแหน่ง GPS ของช่าง (ความเป็นส่วนตัว)': 'See technicians’ GPS location (privacy)',
  'ผู้ดูแลระบบไม่เห็นตำแหน่ง GPS ของช่าง': 'Administrators cannot see technicians’ GPS location',
  'ข้อมูลตำแหน่งเปิดให้เฉพาะช่างเจ้าของภารกิจและหัวหน้าทีมของเขา เพื่อความเป็นส่วนตัว': 'Location is visible only to the technician on the mission and their team leader, for privacy',
  'ไม่แสดงตำแหน่ง — อยู่นอกขอบเขตสิทธิ์ของบทบาทนี้': 'Location hidden — outside this role’s permissions',
  'เห็นตำแหน่งช่าง': 'See the technician’s location', 'แผนที่': 'Map', 'เปิดแผนที่': 'Open map',
  '— แตะเพื่อดูแผนที่': '— tap to open the map', 'กม. · ประมาณ': 'km · about',
  'ช่างจะถึงในไม่ช้า': 'The technician will arrive shortly', 'ติดตามได้ที่': 'Follow along at',
  '— เราจะแจ้งเมื่อช่างออกเดินทาง': '— we will tell you when the technician sets off',
  'ดูสถานะงาน': 'See job status', 'ขาดการเชื่อมต่อ': 'Disconnected',

  /* ทีมช่าง */
  'เพิ่มช่าง': 'Add technician', 'แก้ไขข้อมูลช่าง': 'Edit technician', 'ลบช่าง': 'Remove technician',
  'เพิ่ม / ลบช่าง': 'Add / remove technicians', 'ยังไม่มีช่าง — กด + เพิ่มช่าง': 'No technicians yet — press + to add one',
  'ยังไม่มีช่างในทีม': 'No technicians in the team', 'ภาระงานของช่าง': 'Technician workload',
  'ความถนัด': 'Skills', 'ถนัดงาน': 'Skilled in', 'ยังไม่ระบุความถนัด': 'No skills set',
  'ช่างคนนี้จะเข้าระบบไม่ได้อีก ประวัติงานเดิมยังอยู่ครบ': 'This technician can no longer sign in; their job history is kept',
  'คนนี้จะเข้าระบบไม่ได้อีก ประวัติงานเดิมยังอยู่ครบ': 'They can no longer sign in; their job history is kept',
  'มีงาน/โปรเจกต์ค้าง': 'still has open jobs or projects',
  'รายการ — ย้ายให้คนอื่นก่อนจึงลบได้': 'items — reassign them before removing this person',
  'ต้องมีผู้ดูแลระบบอย่างน้อย 1 คน': 'There must be at least one administrator',
  'เบอร์นี้มีในระบบแล้ว': 'That phone number is already in use',
  'เบอร์โทรไม่ถูกต้อง': 'Invalid phone number', 'เบอร์โทรไม่ถูกต้อง (เช่น 0812345678)': 'Invalid phone number (e.g. 0812345678)',
  'กรุณากรอกชื่อ': 'Please enter a name', 'ช่างผู้ดูแลงานของคุณ': 'Your technician', 'ช่างผู้ปฏิบัติงาน': 'Technician',
  'ช่างที่รับผิดชอบเป็นผู้อัปเดตขั้นตอน': 'The assigned technician updates the steps',
  'เห็นงานของช่างคนอื่น': 'See other technicians’ jobs',

  /* โปรเจกต์ */
  'สร้างโปรเจกต์': 'New project', 'สร้างโปรเจกต์แล้ว': 'Project created', 'ชื่อโปรเจกต์': 'Project name',
  'กรุณากรอกชื่อโปรเจกต์': 'Please enter a project name', 'เช่น ติดตั้งกล้องวงจรปิด 8 จุด': 'e.g. install 8 CCTV cameras',
  'ขั้นตอนงาน (บรรทัดละ 1 ขั้น)': 'Steps (one per line)', 'ขั้นตอนใหม่': 'New step', 'เพิ่มขั้นตอน': 'Add step',
  'เพิ่มขั้นตอน…': 'Add a step…', 'ยังไม่มีขั้นตอน': 'No steps yet',
  'สำรวจหน้างาน&#10;เดินสาย&#10;ติดตั้ง&#10;ส่งมอบ': 'Site survey\nCabling\nInstallation\nHandover',
  'กำหนดเสร็จ': 'Due', 'กรุณาเลือกวันกำหนดเสร็จ': 'Please choose a due date', 'แล้วเสร็จ': 'completed',
  'ไม่มีโปรเจกต์': 'No projects', 'ไม่พบโปรเจกต์': 'Project not found', 'ไม่มีโปรเจกต์ที่กำลังทำ': 'No projects in progress',
  'โปรเจกต์ของบริษัท': 'Company projects', 'โปรเจกต์เสร็จแล้ว': 'Project completed',
  'งานติดตั้งและผู้รับผิดชอบ': 'Installation work and owners', 'ดูโปรเจกต์': 'See projects',
  'ได้รับมอบหมายโปรเจกต์': 'Assigned to a project', 'ที่รับผิดชอบ': 'they own',

  /* บริษัทลูกค้า */
  'บริษัทลูกค้าและสถานที่': 'Customer companies and sites', 'เพิ่มบริษัทลูกค้า': 'Add customer company', 'แก้ไขบริษัทลูกค้า': 'Edit customer company',
  'จัดการบริษัทลูกค้า': 'Manage customer companies', 'จัดการบริษัทลูกค้าและสถานที่': 'Manage customer companies and sites',
  'จัดการบริษัทลูกค้า / สถานที่': 'Manage customer companies / sites', 'ค้นหาบริษัทลูกค้า': 'Search customer companies',
  'ค้นหาชื่อ สถานที่ หรือที่อยู่…': 'Search name, site or address…', 'ไม่พบบริษัทลูกค้าที่ตรงเงื่อนไข': 'No customer companies match',
  'ชื่อบริษัท / องค์กร': 'Company / organisation name', 'เช่น บริษัท ตัวอย่าง จำกัด': 'e.g. Example Co., Ltd.',
  'กรุณากรอกชื่อบริษัทลูกค้า': 'Please enter the customer company name', 'รูปแบบสัญญา': 'Contract type',
  'สัญญาดูแลรายปี (MA)': 'Annual maintenance (MA)', 'บริการรายครั้ง': 'Pay per call',
  'ผู้ติดต่อหลัก': 'Main contact', 'ผู้ติดต่อ': 'Contact', 'ผู้ติดต่อ:': 'Contact:', 'ผู้ติดต่อที่สถานที่': 'Site contact',
  'อีเมลContact Person': 'Contact person’s email',
  'ผู้ติดต่อหลักใช้อีเมลนี้เข้าระบบ และอนุมัติพนักงาน': 'The main contact signs in with this email and approves staff',
  'กรุณากรอกชื่อผู้ติดต่อหลัก (Contact Person)': 'Please enter the main contact (contact person)',
  'เพิ่มContact Person': 'Added a contact person', 'แล้ว — ตัวแทนเข้าระบบด้วย': '— the representative signs in with',
  'สถานที่ที่ดูแล': 'Sites we look after', 'สถานที่แรก': 'First site', 'เพิ่มสถานที่': 'Add site',
  'แก้ไขสถานที่': 'Edit site', 'ชื่อสถานที่': 'Site name', 'บันทึกสถานที่แล้ว': 'Site saved',
  'เช่น สำนักงานใหญ่': 'e.g. Head office', 'เช่น สาขาบางนา': 'e.g. Bangna branch',
  'ที่อยู่': 'Address', 'เลขที่ ถนน แขวง/ตำบล เขต/อำเภอ จังหวัด รหัสไปรษณีย์': 'Number, street, sub-district, district, province, postcode',
  'กรุณากรอกชื่อและที่อยู่': 'Please enter a name and address',
  'กรุณากรอกชื่อและที่อยู่ของสถานที่แรก': 'Please enter the name and address of the first site',
  'ยังไม่มีสถานที่': 'No sites yet', 'ทุกบริษัท': 'All customer companies', 
  'กรุณาเลือกบริษัท': 'Please choose a company',
  'เพิ่มบริษัทลูกค้าก่อน แล้วจึงเพิ่มพนักงานของบริษัทนั้น': 'Add a customer company first, then add that company’s customers',
  'ดูแลอยู่': 'under contract', 'สถานที่ จาก': 'sites from', 'แยกตามบริษัทลูกค้า': 'By customer company', 'สรุปตามบริษัทลูกค้า': 'Summary by customer company',

  /* รายงาน */
  'รายงานผลงาน': 'Performance report', 'รายงานสรุปผลงาน': 'Summary report', 'สรุปผลงาน': 'Summary',
  'รายงานสรุปผลการให้บริการ': 'Service summary report', 'รายงานผลงานของบริษัทลูกค้านี้': 'Performance report for this customer company',
  'สรุปงานที่ทำ พร้อมพิมพ์ส่งลูกค้า': 'A summary of the work, ready to print for the customer',
  'โหมดกลางคืน': 'Night mode', 'โหมดกลางวัน': 'Day mode', 'ภาษาไทย': 'Thai', 'Switch to English': 'Switch to English',
  'ผลงาน 7 วัน': 'Last 7 days', '7 วันล่าสุด': 'Last 7 days', '30 วันล่าสุด': 'Last 30 days', '90 วันล่าสุด': 'Last 90 days',
  'ช่วงเวลา': 'Period', 'ยังไม่มีงานที่ทำเสร็จในช่วงนี้': 'No jobs completed in this period',
  'ไม่มีข้อมูลในช่วงนี้': 'No data for this period', 'พิมพ์รายงานสรุป': 'Print summary',
  'พิมพ์ / PDF': 'Print / PDF', 'พิมพ์': 'Print', '· พิมพ์เมื่อ': '· printed', 'ดาวน์โหลด CSV': 'Download CSV',
  'ดาวน์โหลด CSV แล้ว (เปิดด้วย Excel ได้)': 'CSV downloaded (opens in Excel)',
  'ดู / พิมพ์รายงานสรุป': 'View / print summary reports', 'เลขที่': 'No.', 'เลขที่งาน': 'Job no.', 'เลขที่รายงาน': 'Report no.',
  'วันที่': 'Date', 'วันที่เสร็จ': 'Completed on', 'งาน / ผลการดำเนินงาน': 'Jobs / results',
  'เอกสารนี้สร้างจากระบบ Guru IT Service Desk · สถานะ:': 'Generated by Guru IT Service Desk · status:',
  'เอกสารนี้สร้างจากระบบ Guru IT Service Desk · ใบรายงานแต่ละฉบับพร้อมลายเซ็นลูกค้าเปิดดูได้ในระบบ · พิมพ์เมื่อ': 'Generated by Guru IT Service Desk · each report with its customer signature can be opened in the system · printed',
  'ทุกการกระทำถูกบันทึกและแก้ไขไม่ได้': 'Every action is logged and cannot be changed',
  'ดูบันทึกตรวจสอบ': 'See the audit log', 'เหตุการณ์ล่าสุด': 'Recent events', 'ยังไม่มีเหตุการณ์': 'No events yet',
  // @ts-ignore คีย์ซ้ำในพจนานุกรม: ค่าที่อยู่หลังสุดชนะ (พฤติกรรมเหมือนเดิม) — ลบคีย์ซ้ำทีหลังได้
  'รายงานสรุปผลงาน': 'Performance summary', 'เห็นงาน': 'See jobs', 'เห็นงานทั้งหมด': 'See every job',
  'งานของตัวเอง': 'their own jobs', 'งานของบริษัท': 'their company’s jobs', 'ของบริษัท': 'their company’s',
  'ของตัวเอง': 'their own', 'ในทีม': 'in their team', 'ตัวเอง': 'themselves',

  /* การแจ้งเตือน */
  'การแจ้งเตือน': 'Notifications', 'ยังไม่มีการแจ้งเตือน': 'No notifications yet', 'ยังไม่อ่าน': 'unread',
  'อ่านแล้วทั้งหมด': 'Mark all as read', 'งานใหม่': 'New job', 'เรื่องร้องเรียนใหม่': 'New complaint',
  'ได้รับมอบหมายงาน': 'You have been assigned a job',
  'เปิดการแจ้งเตือนบนเครื่องนี้': 'Turn on notifications on this device',
  'เปิดการแจ้งเตือนบนเครื่องนี้แล้ว': 'Notifications are on for this device',
  'เด้งเตือนพร้อมเสียงเมื่อมีงานใหม่': 'Pop up with a sound when a new job arrives',
  'เด้งเตือนบนเครื่องนี้: เปิดอยู่': 'Device notifications: on',
  'แตะเพื่อเปิดเด้งเตือนบนเครื่องนี้': 'Tap to turn on notifications for this device',
  'ยังไม่ได้อนุญาตการแจ้งเตือน — เปิดได้ในการตั้งค่าเบราว์เซอร์': 'Notifications are blocked — turn them on in your browser settings',
  'เบราว์เซอร์นี้ไม่รองรับการแจ้งเตือน': 'This browser does not support notifications',
  'เบราว์เซอร์นี้แจ้งเตือนได้เฉพาะในแอป': 'This browser can only notify you inside the app',

  /* หน้า "ฉัน" / ตั้งค่า */
  'การแสดงผล': 'Display', 'ตั้งค่า': 'Settings', 'ตั้งค่าการแจ้งเตือน': 'Notification settings', 'โหมดสี': 'Colour mode', 'กลางวัน': 'Day', 'กลางคืน': 'Night', 'ภาษา': 'Language',
  'มุมมองรายการ': 'List view', 'แบบย่อ — แถวเดียว': 'Compact — one line', 'แบบเต็ม — แสดงรายละเอียด': 'Full — with details',
  'ย่อรายการ (แสดงแบบสั้น)': 'Compact list', 'ขยายรายการ (แสดงรายละเอียด)': 'Full list',
  'ย่อ / ขยายทั้งหมด': 'Collapse / expand all', 'ย่อทั้งหมดแล้ว': 'All collapsed', 'ขยายทั้งหมดแล้ว': 'All expanded',
  'บัญชี': 'Account', 'จัดการ': 'Manage', 'จัดการผู้ใช้และสิทธิ์': 'Manage users and permissions',
  'ข้อมูลในเครื่องนี้': 'Data on this device', 'สำรองข้อมูล': 'Back up data',
  'ดาวน์โหลดไฟล์ไว้กันข้อมูลหาย': 'Download a file so nothing is lost',
  'ดาวน์โหลดไฟล์สำรองแล้ว — เก็บไว้ที่ปลอดภัย': 'Backup downloaded — keep it somewhere safe',
  'กู้คืนจากไฟล์สำรอง': 'Restore from a backup', 'แทนที่ข้อมูลทั้งหมดในเครื่องนี้': 'Replaces all data on this device',
  'กู้คืน': 'Restore', 'กู้คืนข้อมูล?': 'Restore data?',
  'ข้อมูลทั้งหมดในเครื่องนี้จะถูกแทนที่ด้วยไฟล์': 'All data on this device will be replaced by the file',
  'งาน) และต้องเข้าสู่ระบบใหม่': 'jobs) and you will have to sign in again',
  'ไฟล์นี้ไม่ใช่ไฟล์สำรองของระบบ': 'That is not a backup file from this system',
  'พื้นที่ในเครื่องไม่พอสำหรับไฟล์นี้': 'Not enough space on this device for that file',
  'บันทึกไม่สำเร็จ: พื้นที่ในเครื่องเต็ม — สำรองข้อมูลแล้วลบรูปที่ไม่จำเป็น': 'Save failed: this device is out of space — back up, then delete photos you do not need',
  'เฉพาะผู้ดูแลระบบ': 'Administrators only', 'ดูแลระบบ ผู้ใช้ และสิทธิ์': 'Look after the system, users and permissions',
  'ดูผู้ใช้และตารางสิทธิ์': 'View users and the permissions table', 'ยังไม่มีอีเมล': 'no email yet',

  /* บทบาท: เป้าหมาย/สิทธิ์ */
  'แจ้งปัญหา ติดตามงาน และเซ็นรับงาน': 'Report issues, follow jobs and sign them off',
  'แจ้งปัญหา (พิมพ์ / พูด / แนบรูป)': 'Report issues (type / speak / attach photos)',
  'ติดตามว่าช่างถึงไหนแล้ว': 'See where the technician is',
  'ทำงานที่ได้รับมอบหมายให้เสร็จ': 'Finish the jobs they are assigned',
  'กระจายงานและดูแลทีมให้ทันเวลา': 'Spread the work and keep the team on time',
  'บันทึก Work log': 'Keep a work log', 'และเซ็นรับงาน': 'and sign off',
  'อนุมัติพนักงานใหม่ของบริษัท': 'Approve the company’s new staff',

  /* อื่น ๆ */
  'สวัสดี คุณ': 'Hello, ', 'สวัสดี': 'Hello', 'ระบบ': 'System', 'หน้าต่าง': 'window', 'แผนที่จำลอง': 'simplified map',
  // @ts-ignore คีย์ซ้ำในพจนานุกรม: ค่าที่อยู่หลังสุดชนะ (พฤติกรรมเหมือนเดิม) — ลบคีย์ซ้ำทีหลังได้
  '· แผนที่จำลอง': '· simplified map', 'กำหนด': 'due', 'ทำงานที่': 'Works at',
  'ยังไม่เข้าสู่ระบบ': 'Not signed in', 'กำลังตรวจสอบและแก้ไข': 'Checking and fixing',
  'จะเริ่มดำเนินการเร็ว ๆ นี้': 'Starting shortly', 'รอหัวหน้าทีมมอบหมายช่าง': 'Waiting for a team leader to assign a technician',
  /* รอบปรับปรุง: เรียงงาน · ลืมรหัสผ่าน · สมัครด้วยรหัสบริษัท · ตารางงาน MA ประจำเดือน */
  'เรียงตามความสำคัญ': 'Sort by priority', 'วันที่แจ้ง (เก่าสุดก่อน)': 'Submitted date (oldest first)', 'เรียงงานตาม': 'Sort jobs by',
  'ลืมรหัสผ่าน?': 'Forgot password?', 'ลืมรหัสผ่าน': 'Forgot password', 'ส่งลิงก์ทางอีเมล': 'Email me a reset link',
  'วิธีที่ 1 — รับลิงก์ตั้งรหัสใหม่ทางอีเมลที่ลงทะเบียนไว้': 'Option 1 — get a reset link by email',
  'วิธีที่ 2 — ติดต่อผู้ดูแลระบบให้ตั้งรหัสใหม่ให้': 'Option 2 — contact the administrator to reset it for you',
  'ถ้ามีบัญชีที่ใช้อีเมลนี้ ระบบจะส่งลิงก์ตั้งรหัสใหม่ไปให้ (ลิงก์ใช้ได้ 30 นาที) — ไม่ได้รับ? ติดต่อผู้ดูแลระบบด้านล่าง': 'If an account uses this email, we will send a reset link (valid for 30 minutes). Not received? Contact the administrator below.',
  'ตั้งรหัสผ่านใหม่': 'Set a new password', 'รหัสผ่านใหม่ (อย่างน้อย 8 ตัว)': 'New password (at least 8 characters)', 'พิมพ์อีกครั้ง': 'Type it again',
  // @ts-ignore คีย์ซ้ำในพจนานุกรม: ค่าที่อยู่หลังสุดชนะ (พฤติกรรมเหมือนเดิม) — ลบคีย์ซ้ำทีหลังได้
  'บันทึกรหัสผ่านใหม่': 'Save new password', 'กลับหน้าเข้าสู่ระบบ': 'Back to sign in', 'รหัสผ่านทั้งสองช่องไม่ตรงกัน': 'The two passwords do not match',
  'ตั้งรหัสผ่านใหม่แล้ว — เข้าสู่ระบบด้วยรหัสใหม่ได้เลย': 'Password updated — sign in with the new password',
  'ลิงก์รีเซ็ตไม่ถูกต้องหรือหมดอายุ/ใช้ไปแล้ว — ขอลิงก์ใหม่จากหน้าเข้าสู่ระบบ': 'The reset link is invalid, expired or already used — request a new one from the sign-in page',
  'ลงชื่อเข้าใช้': 'Request access', 'รหัสบริษัท': 'Company ID', 'ขอรหัสจากContact Personของคุณ': 'Ask your contact person for the ID',
  'ถัดไป': 'Next', 'กรุณากรอกรหัสบริษัท': 'Please enter the company ID', 'ไม่พบรหัสบริษัทนี้ — ตรวจรหัสอีกครั้ง': 'Company ID not found — please check it',
  'ลงชื่อเข้าใช้ครั้งแรกด้วยรหัสบริษัท (Contact Personของคุณยืนยันก่อนจึงใช้งานได้) หรือขอลิงก์สมัครจากContact Person': 'First-time access with your company ID (your contact person must approve before you can sign in), or ask your representative for an invite link',
  'ตารางงาน MA': 'MA schedules', 'MA ประจำเดือน': 'Monthly MA', 'เพิ่มตารางงาน MA': 'Add MA schedule', 'แก้ไขตารางงาน MA': 'Edit MA schedule',
  'ชื่องาน': 'Task name', 'รายละเอียด (ช่างเห็น)': 'Description (visible to technicians)', 'วันที่ของเดือน': 'Day of month', 'เวลาเริ่ม': 'Start time',
  // @ts-ignore คีย์ซ้ำในพจนานุกรม: ค่าที่อยู่หลังสุดชนะ (พฤติกรรมเหมือนเดิม) — ลบคีย์ซ้ำทีหลังได้
  'ทุกสถานที่': 'All sites', 'ผู้รับผิดชอบ (ช่าง)': 'Responsible technician', 'ยังไม่กำหนด': 'Not assigned', 'ความสำคัญ': 'Priority',
  'เปิดใช้งาน (ปิด = พัก ไม่สร้างงานใหม่)': 'Active (off = paused, no new jobs are created)', 'ใช้งาน': 'Active', 'พักอยู่': 'Paused', 'พัก': 'Pause', 'เปิดใช้งาน': 'Resume',
  // @ts-ignore คีย์ซ้ำในพจนานุกรม: ค่าที่อยู่หลังสุดชนะ (พฤติกรรมเหมือนเดิม) — ลบคีย์ซ้ำทีหลังได้
  'รอบ': 'Schedule', 'ครั้งถัดไป': 'Next run', 'งานล่าสุด': 'Latest job', 'ผู้รับผิดชอบ': 'Responsible', 'สถานที่': 'Site',
  '(เดือนสั้นใช้วันสุดท้าย)': '(short months use the last day)', 'สร้างที่ถึงกำหนดตอนนี้': 'Create due jobs now',
  'ยังไม่มีตารางงาน MA — เพิ่มเพื่อให้ระบบสร้างงานให้ทุกเดือน': 'No MA schedules yet — add one so jobs are created every month',
  'บันทึกตารางงาน MA แล้ว': 'MA schedule saved', 'พักตารางงานแล้ว': 'Schedule paused', 'เปิดใช้งานแล้ว': 'Schedule resumed', 'กรุณากรอกชื่องาน': 'Please enter a task name',
  'วันที่ของเดือนต้องเป็น 1–31': 'Day of month must be 1–31', 'ยังไม่ได้รัน migration ล่าสุด (004–006) ในฐานข้อมูล (ดู TODO.md)': 'Latest database migrations (004–006) have not been run yet (see TODO.md)', 'ชื่อเล่น (แสดงแทนชื่อเต็มในที่แคบ)': 'Nickname (shown instead of the full name where space is tight)',
  'ไม่มีงานที่ถึงกำหนดและยังไม่ได้สร้าง': 'No due jobs left to create',

  'ส่งคำขอแล้ว — Contact Personของคุณจะยืนยัน เมื่อยืนยันแล้วเข้าสู่ระบบด้วยอีเมลและรหัสผ่านที่ตั้งไว้': 'Request sent — your contact person will confirm it. Once confirmed, sign in with your email and password.',
  'เบอร์โทร (ไม่บังคับ)': 'Phone (optional)', 'รหัสผ่านที่ใช้เข้าระบบ (อย่างน้อย 8 ตัว)': 'Password for signing in (at least 8 characters)',
  'Contact Personจะยืนยันว่าคุณเป็นพนักงานจริงก่อนเข้าใช้งาน': 'Your contact person will confirm you are an employee before you can sign in',

  // @ts-ignore คีย์ซ้ำในพจนานุกรม: ค่าที่อยู่หลังสุดชนะ (พฤติกรรมเหมือนเดิม) — ลบคีย์ซ้ำทีหลังได้
  'ความสำคัญ': 'Priority', 'วันที่แจ้ง · เก่าสุดก่อน': 'Submitted · oldest first',

  /* เติมจากการสแกนข้อความที่ยังไม่แปล (ทุกบทบาท) */
  'แจ้งเหตุ': 'Report issue', 'ติดต่อ': 'Contact', 'ดูทั้งหมด': 'View all', 'สถานะงาน': 'Job status', 'แตะเพื่อสลับ': 'tap to switch', 'แก้ไขข้อมูลของฉัน': 'Edit my details', 'เปลี่ยนรหัสผ่าน': 'Change password', 'นัดวันนี้': 'Today', 'เสร็จเดือนนี้': 'Done this month', 'ปฏิทินงาน': 'Job calendar', 'ไม่มีนัดในวันนี้': 'No appointments today', 'เพิ่มนัดของฉัน': 'Add my appointment', 'เดือนก่อน': 'Previous month', 'เดือนถัดไป': 'Next month', 'งาน MA': 'MA jobs', 'นัดหมายที่ยังไม่ถึง/ยังไม่เสร็จ': 'upcoming / unfinished appointments', 'ประวัติการทำงาน': 'Work history', 'แยกตามเดือน': 'Grouped by month', 'สรุปผล': 'Summary', 'MA เดือนนี้': 'MA this month', 'ยังไม่มีงานเดือนนี้': 'No job this month', 'ไม่มีงานในหมวดนี้ตอนนี้': 'No jobs in this category right now', 'นัดของฉัน': 'My appointment', 'เตือนความจำ': 'Reminder', 'เรื่อง': 'Subject',
  /* เติมจากการสแกนข้อความที่ยังไม่แปล (ทุกบทบาท) */
  'เปลี่ยนรูปโปรไฟล์': 'Change profile photo', 'ลบรูปโปรไฟล์': 'Remove profile photo', 'รหัสผ่านปัจจุบัน (ยืนยันการเปลี่ยนอีเมล)': 'Current password (confirms the email change)', 'LINE (รับแจ้งเตือนงานใน LINE)': 'LINE (get job alerts in LINE)', 'เชื่อมต่อ LINE': 'Connect LINE', 'เลิกเชื่อมต่อ': 'Disconnect', 'เชื่อมต่อ LINE แล้ว': 'LINE connected', 'ติดตั้งตัวช่วย Outlook': 'Install Outlook helper', 'เช่น 081-234-5678': 'e.g. 081-234-5678', 'รหัสผ่านปัจจุบัน': 'Current password', 'รหัสผ่านใหม่': 'New password', 'พิมพ์รหัสผ่านใหม่อีกครั้ง': 'Retype the new password', 'อย่างน้อย 8 ตัว': 'At least 8 characters', 'ยังไม่มีนัดหมาย — หัวหน้าทีมวางวันและเวลาได้ในหน้ารายละเอียดงาน': 'No appointments yet — your team leader can set a date and time on the job details page', 'ติดต่อร้องขอ': 'Contact request', 'ขอสร้างบัญชีพนักงาน': 'Request an employee account', 'ส่งถึงผู้ดูแลระบบ': 'Sent to the administrator', 'เรื่องอื่น ๆ': 'Other', 'ทีมงานจะติดต่อกลับ': 'Our team will get back to you', 'งานที่ต้องการเลื่อน': 'Job to reschedule', 'วันที่สะดวก': 'Preferred date', 'เหตุผล (ไม่บังคับ)': 'Reason (optional)', 'ชื่อพนักงานใหม่': 'New employee name', 'เช่น ไม่มีคนรับในช่วงนั้น': 'e.g. nobody is available then', 'บอกเราสั้น ๆ ว่าต้องการอะไร': 'Tell us briefly what you need', 'แชท': 'Chat', 'ช่างผู้ดูแลงาน': 'Assigned technician', 'ส่งอีเมลยืนยัน': 'Send confirmation email', 'แนบรูปหลักฐาน': 'Attach photo evidence', 'แนบรูปหลักฐานได้': 'photo evidence can be attached', 'บันทึกสิ่งที่ทำและเวลาที่ใช้…': 'What you did and how long it took…', 'ลูกค้าลงนามรับงานหน้างาน': 'Customer signed off on site', 'มอบหมายให้': 'Assigned to', 'เช่น ตรวจเช็กเครือข่ายและเครื่องผู้ใช้': 'e.g. check the network and user computers', 'เพิ่มผู้ใช้': 'Add user', 'พนักงานบริษัท': 'company employee', 'รหัสผ่านเริ่มต้น': 'Initial password', 'อย่างน้อย 8 ตัว — แจ้งเจ้าของบัญชีเอง': 'At least 8 characters — tell the account owner yourself', 'รหัสผ่านเริ่มต้นของตัวแทน': 'Representative\'s initial password', 'อย่างน้อย 8 ตัว — ใส่เมื่อกรอกอีเมลตัวแทน': 'At least 8 characters — fill in when you enter the representative\'s email', 'สำรวจหน้างาน เดินสาย ติดตั้ง ส่งมอบ': 'Site survey, cabling, installation, handover', 'ไม่มีงานที่เลื่อนนัดได้ในตอนนี้': 'No jobs can be rescheduled right now', 'สิ้นสุด': 'End', 'ไม่เตือน': 'No reminder', 'ตรงเวลา': 'On time', 'เตือนเมื่อเปิดหน้าเว็บค้างไว้ · อยากให้มือถือเตือนแม้ปิดเว็บ กด "เพิ่มลงปฏิทินในเครื่อง" หลังบันทึก': 'Reminders fire while this page stays open · to be reminded even when the page is closed, press "Add to my device calendar" after saving', 'เพิ่มลงปฏิทินในเครื่อง': 'Add to my device calendar', 'เช่น ไปตรวจเช็กเครื่องที่ บริษัท…': 'e.g. go and inspect equipment at Company…', 'สถานที่ ผู้ติดต่อ สิ่งที่ต้องเตรียม…': 'Site, contact, things to prepare…', 'บันทึกเป็น PDF': 'Save as PDF', 'แก้ไขนัดของฉัน': 'Edit my appointment',
  /* เติมจากการสแกนข้อความที่ยังไม่แปล (ทุกบทบาท) */
  'เริ่ม': 'Start', 'ถึง': 'To', 'เช่น ไม่มีคนรับเรื่องในช่วงนั้น': 'e.g. nobody is available then', 'สำรวจหน้างาน\nเดินสาย\nติดตั้ง\nส่งมอบ': 'Site survey\nCabling\nInstallation\nHandover',
  /* เติมจากการสแกนข้อความที่ยังไม่แปล (ทุกบทบาท) */
  'ต้องส่งอีเมลยืนยันก่อน': 'Send the confirmation email first', 'สร้าง PDF ไม่ได้? ส่งโดยไม่แนบไฟล์': 'Can\'t create the PDF? Send without attachments', 'ไม่พบอีเมลผู้รับของงานนี้ ให้หัวหน้าทีมใส่อีเมลของลูกค้าก่อน': 'No recipient email found for this job — ask the team leader to add the customer\'s email first', 'ยืนยันว่าแจ้งลูกค้าทางช่องทางอื่นแล้ว': 'I have informed the customer another way', 'Outlook เปิดร่างแล้ว': 'Outlook opened the draft', 'เปิดร่างแล้ว': 'Draft opened', 'กำลังเตรียมอีเมลและ PDF ไทย/English…': 'Preparing the email and Thai/English PDFs…', 'แนบไฟล์ PDF 2 ไฟล์ที่ดาวน์โหลดในอีเมล': 'Attach the 2 downloaded PDF files to the email', 'ลากไฟล์ PDF 2 ไฟล์ที่ดาวน์โหลดแนบในอีเมล': 'Drag the 2 downloaded PDF files into the email', 'แนบใบรายงาน 2 ฉบับ (ภาษาไทยและ English) มาพร้อมอีเมลนี้': 'The report is attached in two versions (Thai and English)', 'เสร็จแล้ว — ต้องส่งใบรายงานถึงลูกค้าทุกครั้ง ระบบแนบ PDF ไทย + English ให้อัตโนมัติ': 'is finished — the report must be emailed to the customer every time; the Thai + English PDFs are attached automatically', 'ดาวน์โหลดร่างอีเมลแล้ว': 'Email draft downloaded', '(แนบ PDF ไทย + English)': '(Thai + English PDFs attached)', 'เปิดไฟล์นี้จากรายการดาวน์โหลดของเบราว์เซอร์ (ดับเบิลคลิก) Outlook จะเปิดร่างที่กรอกผู้รับและแนบ PDF ให้แล้ว กดส่งได้เลย': 'Open this file from your browser downloads (double-click). Outlook opens a draft with the recipient filled in and the PDFs attached — just press Send',
  /* เติมจากการสแกนข้อความที่ยังไม่แปล (ทุกบทบาท) */
  'หลังออกใบรายงาน ต้องส่งอีเมลยืนยันถึงลูกค้าทุกครั้ง (ระบบแนบ PDF ไทย + English ให้)': 'After issuing the report you must send the confirmation email to the customer every time (the Thai + English PDFs are attached for you)',
  /* เติมจากการสแกนข้อความที่ยังไม่แปล (ทุกบทบาท) */
  'ส่งอีเมลยืนยันถึงลูกค้า — ยังไม่ได้ส่ง': 'Send the confirmation email to the customer — not sent yet', 'ส่งอีเมลยืนยันถึงลูกค้า': 'Send the confirmation email to the customer', 'ส่งอีเมลยืนยันแล้ว · ส่งอีกครั้ง': 'Confirmation email sent · send again',
  /* เติมจากการสแกนข้อความที่ยังไม่แปล (ทุกบทบาท) */
  'ตัวช่วย Outlook': 'Outlook helper', 'ติดตั้ง/อัปเดตบนเครื่องนี้ — ทำใหม่เมื่อมีรุ่นใหม่ (รุ่นล่าสุดแนบ PDF ไทย + English 2 ไฟล์)': 'Install/update on this computer — redo it when a new version is out (the latest attaches both the Thai and English PDFs)',
  /* เติมจากการสแกนข้อความที่ยังไม่แปล (ทุกบทบาท) */
  'วันที่ออกเอกสาร': 'Date of issue', 'จำนวนงานที่แล้วเสร็จ': 'Jobs completed', 'ชั่วโมงปฏิบัติงานรวม': 'Total working hours', 'จำนวนงานที่ผู้รับบริการลงนามรับแล้ว': 'Jobs signed off by the customer', 'ลงนามแล้ว': 'Signed', 'รายละเอียดการปฏิบัติงาน': 'Details of work performed', 'ใบรายงานแต่ละฉบับพร้อมลายมือชื่อผู้รับบริการสามารถเรียกดูได้ในระบบ': 'each report, with the customer’s signature, can be viewed in the system',
  /* เติมจากการสแกนข้อความที่ยังไม่แปล (ทุกบทบาท) */
  'ชื่อลูกค้า': 'Customer', 'สถานที่ปฏิบัติงาน': 'Service location', 'โทรศัพท์': 'Telephone', 'วันที่ได้รับแจ้ง': 'Date received', 'ระดับความสำคัญ': 'Priority level', 'ปัญหาที่ได้รับแจ้ง': 'Reported issue', 'อุปกรณ์ / อะไหล่ที่ใช้ในการปฏิบัติงาน': 'Equipment / spare parts used', 'ระยะเวลาปฏิบัติงาน': 'Duration of work', 'แล้วเสร็จเมื่อ': 'Completed on', 'ยืนยันตัวตนผ่านบัญชีผู้ใช้ของระบบ': 'Identity verified through the system user account', 'ปิดงานโดยไม่มีลายมือชื่อผู้รับบริการ': 'Closed without the customer’s signature', 'อยู่ระหว่างรอลงนามรับงาน': 'Awaiting signature of acceptance', 'ลงนามรับงานด้วยลายมืออิเล็กทรอนิกส์ ณ สถานที่ปฏิบัติงาน': 'Signed electronically on site', 'ลงนามรับงานทางอิเล็กทรอนิกส์ผ่านระบบ': 'Signed electronically through the system', 'หมายเหตุ: ปิดงานโดยไม่มีลายมือชื่อผู้รับบริการ — เหตุผล:': 'Note: closed without the customer’s signature — reason:', 'เอกสารฉบับนี้จัดทำโดยระบบ': 'This document was generated by the', 'สถานะเอกสาร': 'Document status', 'ผู้รับบริการลงนามรับงานแล้ว': 'Service acceptance signed by the customer', 'อยู่ระหว่างรอผู้รับบริการลงนามรับงาน': 'Awaiting the customer’s signature of acceptance', 'วันที่จัดพิมพ์': 'Printed on',
  /* เติมจากการสแกนข้อความที่ยังไม่แปล (ทุกบทบาท) */
  'พิมพ์รหัสผ่านอีกครั้ง': 'Retype the password', 'รหัสผ่านสองช่องไม่ตรงกัน': 'The two passwords do not match', 'คัดลอก': 'Copy', 'คัดลอกรหัสบริษัทแล้ว': 'Company code copied', 'กดค้างที่รหัสเพื่อคัดลอก': 'Press and hold the code to copy it', 'รหัสบริษัท — พนักงานที่ไม่ได้ใช้ลิงก์ ใส่รหัสนี้ตอนกด "ลงชื่อเข้าใช้"': 'Company code — employees who do not use the link enter this code when they press "Sign in"', 'พนักงาน': 'Employee', 'รอยืนยัน': 'Pending approval', 'ยังไม่มีพนักงานในระบบ — ให้Contact Personส่งลิงก์ชวนหรือแจ้งรหัสบริษัท': 'No employees in the system yet — ask the contact person to send the invitation link or share the company code',
  /* เติมจากการสแกนข้อความที่ยังไม่แปล (ทุกบทบาท) */
  'สร้างงาน MA ประจำเดือน': 'Create monthly MA job', 'ทำทุกวันที่': 'Every month on day', 'ช่างผู้รับผิดชอบ': 'Responsible technician', 'ยังไม่กำหนด (มอบหมายทีหลังได้)': 'Not set (can be assigned later)', 'ชื่องาน (ตั้งให้อัตโนมัติ แก้ได้)': 'Job name (filled in automatically, editable)', 'ตัวเลือกเพิ่มเติม': 'More options', 'สร้างงานของเดือนนี้ทันที (ถ้าถึงวันที่กำหนดแล้ว)': 'Create this month\'s job now (if the day has been reached)', 'สร้าง': 'Create',
  /* เติมจากการสแกนข้อความที่ยังไม่แปล (ทุกบทบาท) */
  'พาร์ทเนอร์': 'Partners', 'ลูกค้า / พาร์ทเนอร์': 'Customers / partners', 'บริษัทลูกค้าและพาร์ทเนอร์': 'Customer companies and partners', 'พาร์ทเนอร์ คือผู้ที่นำงานมาให้เรา · บริษัทลูกค้า คือที่ที่เราไปให้บริการ (เช่น งาน MA)': 'A partner is someone who brings us work · a customer company is where we provide the service (e.g. MA jobs)', 'ยังไม่มีพาร์ทเนอร์ — กด + เพื่อเพิ่ม': 'No partners yet — press + to add one', 'เพิ่มพาร์ทเนอร์': 'Add partner', 'แก้ไขพาร์ทเนอร์': 'Edit partner', 'กรุณากรอกชื่อพาร์ทเนอร์': 'Please enter the partner name', 'บันทึกแล้ว': 'Saved', 'ลบแล้ว': 'Deleted',
  /* เติมจากการสแกนข้อความที่ยังไม่แปล (ทุกบทบาท) */
  'อุปกรณ์': 'Equipment', 'อุปกรณ์ของบริษัท': 'Company equipment', 'คอมพิวเตอร์ตั้งโต๊ะ': 'Desktop computer', 'โน้ตบุ๊ก': 'Laptop', 'อุปกรณ์เครือข่าย': 'Network equipment', 'เซิร์ฟเวอร์': 'Server', 'ใช้งานอยู่': 'In use', 'ซ่อม': 'Under repair', 'เลิกใช้': 'Retired', 'ยังไม่มีข้อมูลอุปกรณ์': 'No equipment recorded yet', 'ไม่มีรายการในหมวดนี้': 'No items in this category', 'เพิ่มอุปกรณ์': 'Add equipment', 'แก้ไขอุปกรณ์': 'Edit equipment', 'ยี่ห้อ / รุ่น': 'Brand / model', 'ผู้ใช้งาน': 'User', 'ใครใช้เครื่องนี้': 'Who uses this device', 'กรุณากรอกยี่ห้อ / รุ่น': 'Please enter the brand / model', 'ดูอย่างเดียว': 'view only', 'ไม่ระบุ': 'Not specified',
  /* เติมจากการสแกนข้อความที่ยังไม่แปล (ทุกบทบาท) */
  'สัญญาบำรุงรักษา': 'Maintenance Agreement', '(สัญญาบำรุงรักษา)': '(Maintenance Agreement)', '(MA = สัญญาบำรุงรักษา)': '(MA = Maintenance Agreement)', 'ยังไม่มอบหมายช่าง': 'No technician assigned yet', 'ตารางยังไม่มีช่างประจำ': 'Schedule has no regular technician', 'ยังไม่ตั้งตารางงาน MA': 'No MA schedule set up', 'บันทึกแล้ว — ยังไม่ได้เลือกช่างประจำ ระบบจะเตือนหัวหน้าทีมก่อนถึงวันที่กำหนด': 'Saved — no regular technician chosen; the team leaders will be reminded before the due date', 'งาน MA เดือนนี้ยังไม่ได้มอบหมายช่าง': 'This month\'s MA job has no technician assigned',
  /* เติมจากการสแกนข้อความที่ยังไม่แปล (ทุกบทบาท) */
  '(ตั้งครั้งเดียว ระบบสร้างงานและมอบหมายช่างให้ทุกเดือน)': '(set once — the system creates and assigns the job every month)', 'ช่างประจำ': 'Regular technician', 'ตั้งครั้งเดียว ระบบสร้างงานและมอบหมายช่างให้อัตโนมัติทุกเดือน — แก้เมื่อมีการเปลี่ยนแปลงเท่านั้น': 'Set it once — the system creates the job and assigns the technician automatically every month. Edit only when something changes.', 'ตั้งเวลา MA ประจำ': 'Set the regular MA schedule', 'ตั้งเวลา MA ประจำแล้ว — ระบบสร้างงานให้ทุกเดือน': 'Regular MA schedule saved — the system creates the job every month', 'เพิ่มตารางอีกชุด (เช่น แยกตามสถานที่)': 'Add another schedule (e.g. per site)',
};

/* คำแปลของฟีเจอร์ใหม่: ปฏิทินสร้างงาน · คำเชิญ Outlook และตัวช่วย · อุปกรณ์ลูกค้า · แก้ไข/ลบงาน — ใช้ Object.assign เพื่อไม่ชนคีย์เดิม (ค่าที่ใส่ทีหลังชนะ) */
Object.assign(EN, {
  /* สร้างงานจากปฏิทิน */
  'สร้างงานในปฏิทิน': 'Create a job in the calendar', 'ประเภทงาน': 'Job type', 'งาน MA': 'MA job', 'งานบำรุงรักษา (MA)': 'Maintenance (MA)', 'งานบริการ': 'Service job', 'ประเภทปัญหา': 'Problem type',
  'เลือกวันที่': 'Choose a date', 'เลือกเวลาเริ่มและถึง': 'Choose the start and end time', 'เวลาถึงต้องหลังเวลาเริ่ม': 'The end time must be after the start time',
  'กรุณาเลือกสถานที่': 'Please choose a site', 'กรุณาเลือกประเภทปัญหา': 'Please choose a problem type', 'กรุณาเลือกประเภท': 'Please choose a type', 'กรุณากรอกหัวข้อ': 'Please enter a subject',
  'ตัวเอง': 'Myself',
  /* คำเชิญนัดหมาย Outlook */
  'ส่งคำเชิญนัดหมายเข้า Outlook': 'Send the appointment invitation to Outlook', '· มอบหมายให้': '· assigned to',
  '· ยังไม่มีวันเวลา (จะเปิดเป็นร่างอีเมลแจ้งผู้รับผิดชอบ)': '· no date or time yet (opens as an email draft telling the responsible person)',
  'ระบบเขียนข้อความภาษาอังกฤษให้ — ผู้รับ:': 'The system writes the message in English for you — recipients:',
  '(สำเนา Support) ตรวจแล้วกดส่งใน Outlook เอง': '(Support in copy). Check it, then press Send in Outlook yourself',
  'ข้าม': 'Skip', 'เปิดใน Outlook': 'Open in Outlook', 'เปิดใน Outlook เว็บ': 'Open in Outlook on the web', 'อีเมลธรรมดา': 'Plain email', 'ติดตั้งตัวช่วย': 'Install the helper',
  'Outlook ไม่ตอบสนอง': 'Outlook is not responding', 'Outlook เว็บ': 'Outlook on the web',
  'เครื่องนี้ยังไม่ได้ติดตั้งตัวช่วย Outlook (หรือเบราว์เซอร์ไม่ได้รับอนุญาตให้เปิดโปรแกรม — ถามอนุญาตแล้วให้กด "เปิด" และติ๊ก "จำไว้") ใช้ Outlook เว็บได้ทันที ไม่ต้องติดตั้งอะไร (ต้องล็อกอินอีเมลบริษัทในเบราว์เซอร์) หรือติดตั้งตัวช่วยเพื่อเปิดในแอป Outlook โดยตรง':
    'This computer does not have the Outlook helper (or the browser has not been allowed to open programs — when it asks, press "Open" and tick "Remember"). You can use Outlook on the web right away without installing anything (sign in to your company email in the browser), or install the helper to open directly in the Outlook app.',
  'เปิด Outlook ไม่ได้': 'Cannot open Outlook',
  'Outlook ไม่ตอบสนองภายใน 12 วินาที: เครื่องนี้อาจยังไม่ได้ติดตั้งตัวช่วย Outlook (ใช้กับ Outlook แบบ Desktop) หรือเบราว์เซอร์ยังไม่ได้รับอนุญาตให้เปิดโปรแกรม (ถามแล้วให้กด "เปิด" และติ๊ก "จำไว้") — ใช้ Outlook เว็บไปก่อนได้ หรือติดตั้งตัวช่วย (ครั้งเดียว) แล้วกด "ส่งอีเมลยืนยัน" อีกครั้ง':
    'Outlook did not respond within 12 seconds: this computer may not have the Outlook helper yet (it works with the desktop Outlook), or the browser has not been allowed to open programs (when it asks, press "Open" and tick "Remember"). You can use Outlook on the web for now, or install the helper (once) and press "Send confirmation email" again.',
  'Outlook เปิดร่างแล้ว': 'Outlook opened the draft', 'ใช้ Outlook เว็บ': 'Use Outlook on the web',
  'ติดตั้งตัวช่วย Outlook': 'Install the Outlook helper',
  'ดาวน์โหลดไฟล์ install-guru-outlook.cmd แล้ว — เปิดไฟล์นั้นหนึ่งครั้ง (ถ้าเบราว์เซอร์หรือ Windows ถาม ให้เลือกเก็บ/อนุญาต) หน้านี้จะตรวจเองเมื่อติดตั้งเสร็จ ไม่ต้องกดอะไรอีก':
    'Downloaded install-guru-outlook.cmd — open that file once (if the browser or Windows asks, choose keep/allow). This page checks by itself when the installation finishes, so there is nothing else to press.',
  'กำลังรอการติดตั้ง…': 'Waiting for the installation…',
  'ยังไม่พบการติดตั้ง — เปิดไฟล์ที่ดาวน์โหลดแล้วลองใหม่ที่หน้า "ฉัน" › ตัวช่วย Outlook': 'Installation not found yet — open the downloaded file, then try again under "Me" › Outlook helper',
  'ทำต่อ': 'Continue', 'ตกลง': 'OK', 'กำลังตรวจตัวช่วย Outlook…': 'Checking the Outlook helper…', 'กำลังเปิด Outlook…': 'Opening Outlook…',
  'แตะเพื่อตรวจ และติดตั้งให้อัตโนมัติถ้ายังไม่มี': 'Tap to check; it installs automatically if missing',
  'ดาวน์โหลดตัวติดตั้งไม่สำเร็จ ลองใหม่อีกครั้ง': 'Could not download the installer, please try again', 'ไม่พบอีเมลผู้รับของงานนี้': 'No recipient email found for this job',
  /* อุปกรณ์ลูกค้า */
  'อุปกรณ์ลูกค้า': 'Customer devices', 'เลือกบริษัทเพื่อดูอุปกรณ์ที่สแกนเข้าระบบ': 'choose a company to see the devices scanned into the system',
  'เฉพาะบริษัทที่คุณรับผิดชอบงาน MA': 'Only companies where you handle the MA work', 'ยังไม่มีอุปกรณ์': 'No devices yet', 'กลับไปรายชื่อบริษัท': 'Back to the company list',
  'ยังไม่มีบริษัท MA ที่คุณรับผิดชอบ': 'You have no MA companies yet',
  'ใช้งานได้ดี': 'In good shape', 'ควรอัปเกรด': 'Consider upgrading', 'ยังไม่มีข้อมูลสเปค': 'No spec data yet',
  'สเปคเครื่อง': 'Machine specs', 'รุ่น': 'Model', 'ชื่อเครื่อง': 'Computer name', 'คะแนนสุขภาพ': 'Health score', 'ระบบปฏิบัติการ': 'Operating system', 'เปิดเครื่องล่าสุด': 'Last boot', 'ปีที่ผลิต': 'Year made',
  'ดิสก์': 'Disks', 'สถานะ': 'Status', 'หมายเหตุ': 'Note', 'เช่น Dell OptiPlex 3080': 'e.g. Dell OptiPlex 3080', 'เพิ่มอุปกรณ์': 'Add device', 'สแกนคิวอาร์': 'Scan QR',
  'สแกนคิวอาร์เครื่องลูกค้า': 'Scan the customer computer QR', 'กำลังเปิดกล้อง…': 'Opening the camera…', 'เปิดกล้องไม่ได้ — อนุญาตกล้องให้เว็บนี้ (ต้องเปิดผ่าน https หรือ localhost)': 'Cannot open the camera — allow the camera for this site (needs https or localhost)',
  'บันทึกสเปคแล้ว': 'Specs saved', 'บันทึกอุปกรณ์พร้อมสเปคแล้ว': 'Device saved with its specs', 'บันทึกแล้ว': 'Saved', 'ลบแล้ว': 'Deleted',
  /* หน้างาน: แก้ไข / ลบ / ส่งเมล */
  'แก้ไข / จัดการงาน': 'Edit / manage job', 'แก้ไขรายละเอียดงาน': 'Edit job details', 'แก้ไขงาน': 'Edit job', 'แก้ไข': 'Edit', 'ลบ': 'Delete', 'ลบงาน': 'Delete job', 'ส่งเมล': 'Send email',
  'ส่งเมลแจ้งเตือนอีกครั้ง': 'Send the notification email again', 'วางแผนวันและเวลา': 'Plan date and time', 'แก้ไขวันและเวลา': 'Change date and time', 'ย้ายผู้รับผิดชอบ': 'Reassign',
  'เปลี่ยนเป็นรีโมท': 'Switch to remote', 'เปลี่ยนเป็นลงพื้นที่': 'Switch to on-site',
  'งาน MA ใช้หัวข้อที่ขึ้นต้นด้วย "ตรวจเช็ก MA" — ถ้าลบคำนี้ออก ระบบจะไม่ถือเป็นงาน MA': 'MA jobs use a subject starting with "ตรวจเช็ก MA" — if you remove it, the system will not treat this as an MA job',
  'ลบถาวร: ข้อความแชท ประวัติ รูป และ Work log ของงานนี้จะหายไปทั้งหมด ย้อนกลับไม่ได้ (บันทึกการลบเก็บไว้ในบันทึกตรวจสอบ)': 'Permanent delete: the chat, history, photos and work log of this job will all be removed and cannot be restored (the deletion is kept in the audit log)',
  'งาน MA: เดือนนี้ระบบจะไม่สร้างงานนี้ใหม่เอง': 'MA job: the system will not recreate this job by itself this month', 'ลบงานถาวร': 'Delete job permanently',
  'ลบไม่ได้ — งานนี้มีใบรายงานแล้ว (เป็นหลักฐานที่ส่งลูกค้า)': 'Cannot delete — this job already has a service report (it is evidence sent to the customer)',
  'งานถูกแก้ไข': 'Job edited', 'งานถูกลบ': 'Job deleted', 'วางแผน': 'Plan', 'รีโมท': 'Remote',
  'อีเมลของระบบ': 'System email', 'แตะเพื่อตรวจ — ถ้าพร้อม ระบบส่งคำเชิญนัดหมายเองอัตโนมัติ': 'Tap to check — when ready, the system sends the appointment invitations by itself',
  'กำลังตรวจอีเมลของระบบ…': 'Checking the system email…', 'อีเมลของระบบพร้อม — ส่งคำเชิญนัดหมายให้ลูกค้าและช่างเองอัตโนมัติ': 'System email is ready — appointment invitations to the customer and technician are sent automatically',
  'ยังไม่ได้ตั้งค่า SMTP ที่เซิร์ฟเวอร์ (backend/.env) — ระบบยังส่งเมลเองไม่ได้ ใช้ Outlook ในเครื่องแทน': 'SMTP is not set up on the server (backend/.env) — the system cannot send email by itself yet, use Outlook on this computer instead',
  'ระบบยังส่งอีเมลเองไม่ได้ (ยังไม่ได้ตั้งค่า SMTP)': 'The system cannot send email by itself yet (SMTP is not set up)', 'งานนี้ยังไม่มีวันและเวลานัด': 'This job has no date and time yet', 'งานนี้ยังไม่ได้มอบหมายช่าง': 'This job has not been assigned to a technician',
  'เปิดโปรแกรม Outlook จากเบราว์เซอร์นี้ไม่ได้': 'Cannot open the Outlook program from this browser',
  'เบราว์เซอร์ที่ใช้อยู่ตอนนี้ (หน้าต่างในแอป Claude) เปิดโปรแกรมบน Windows ไม่ได้ — เปิดหน้านี้ใน Edge หรือ Chrome แล้วกดอีกครั้ง หรือใช้ Outlook เว็บไปก่อน': 'The browser you are using now (the window inside the Claude app) cannot open programs on Windows — open this page in Edge or Chrome and press again, or use Outlook on the web for now',
  'เบราว์เซอร์นี้ (แอป Claude) ตรวจ/ติดตั้งตัวช่วย Outlook ไม่ได้ — เปิด Guru ใน Edge หรือ Chrome': 'This browser (the Claude app) cannot check or install the Outlook helper — open Guru in Edge or Chrome',
  'ตัวเก็บสเปคอัตโนมัติ': 'Automatic spec collector',
  'คัดลอกคำสั่งนี้ไปรันใน PowerShell บนเครื่องนี้ จะขึ้น QR ให้ช่างสแกนด้วยปุ่มสแกนคิวอาร์ในหน้านี้': 'Copy this command and run it in PowerShell on this computer. A QR code appears for the technician to scan with the Scan QR button on this page.',
});
/* ตรวจทุกหน้า/ทุกบทบาท: ข้อความเก่าที่ยังไม่มีคำแปล (แดชบอร์ด รายงาน บันทึกตรวจสอบ เลื่อนนัด พนักงาน) */
Object.assign(EN, {
  'ยังไม่มีวันนัด': 'No appointment date yet', 'วันและเวลา': 'Date and time', 'สัญญาดูแลรายปี (MA)': 'Annual care contract (MA)', 'สัญญาดูแลรายปี': 'Annual care contract',
  'แดชบอร์ด': 'Dashboard', 'เกินกำหนด': 'Overdue', 'เสร็จในช่วงนี้': 'Done in this period', 'เวลาเฉลี่ยถึงปิดงาน': 'Average time to close', 'ต้องดูแล': 'Needs attention',
  'ใบรายงานยังไม่ได้ส่งอีเมล': 'Service reports not emailed yet', 'ตาราง MA ยังไม่มีช่างประจำ': 'MA schedules without a regular technician', 'สถานะงานตอนนี้': 'Job status right now',
  'อายุงานที่ยังไม่ปิด': 'Age of jobs still open', '8 สัปดาห์ล่าสุด': 'Last 8 weeks', 'เปิดใหม่': 'Reopened', 'ภาระช่าง (งานค้าง)': 'Technician workload (open jobs)', 'งานเสร็จต่อบริษัท': 'Jobs done per company',
  'หมวดงาน': 'Job category', 'ตามเวลา': 'Over time', 'ยังไม่มีข้อมูลในช่วงนี้': 'No data in this period', 'ไม่มีข้อมูลในช่วงนี้': 'No data in this period', 'ยังไม่มีงานเสร็จในช่วงนี้': 'No jobs done in this period',
  'เพิ่มบัญชี': 'Add account', 'รูปแบบงาน': 'Job mode', 'ลบพาร์ทเนอร์': 'Delete partner', 'แก้ตารางงาน MA': 'Edit MA schedule', 'ลบตารางงาน MA': 'Delete MA schedule',
  'วางแผนงาน': 'Plan job', 'เปิดงาน': 'Open job', 'กดส่งอีเมลยืนยัน': 'Pressed "Send confirmation email"', 'ส่งคำเชิญนัดหมาย': 'Sent appointment invitation',
  'มีนัดหมายงาน': 'Job appointment scheduled', 'ข้อมูลบริษัท': 'Company details', 'เวลาเลิกงาน': 'End time', 'งานที่ทำ': 'Jobs done', 'เสร็จครบแล้ว': 'All done',
  'ยังไม่มีแจ้งเตือนแชท': 'No chat notifications yet', 'เลื่อนนัดงาน': 'Reschedule a job', 'เลื่อนนัดงานไหน?': 'Which job do you want to reschedule?', 'ส่งถึงหัวหน้าทีม': 'Send to the team leader', 'ส่งถึงผู้ดูแลระบบ': 'Send to the administrator',
  'ล้างแผน': 'Clear plan', 'ผู้ปฏิบัติงาน': 'Performed by', 'ช่างผู้ปฏิบัติงาน': 'Technician in charge', 'งานที่ได้รับมอบหมาย': 'Assigned jobs', 'ไม่มีงานที่ได้รับมอบหมาย': 'No assigned jobs',
  'ยังไม่มีงานที่ทำเสร็จ — งานที่ออกใบรายงานแล้วจะมาอยู่ที่นี่': 'No jobs completed yet — jobs with an issued service report will appear here',
  'ชวน เพิ่ม แก้ไข': 'invite, add, edit', 'สร้างบัญชีทันที ไม่ต้องรอสมัคร': 'Create the account right away, no need to wait for sign-up', 'เพิ่มพนักงานเอง': 'Add an employee yourself', 'เพิ่มพนักงาน': 'Add employee',
  'เพิ่มหัวหน้าทีม': 'Add team leader', 'เพิ่มผู้ดูแลระบบ': 'Add administrator', 'เพิ่มช่างเทคนิค': 'Add technician', 'ถึง:': 'To:', 'โทรผ่าน Teams': 'Call on Teams', 'ส่งข้อความ': 'Send message',
  'งาน MA ปิดแล้ว': 'MA jobs closed', 'มากกว่า': 'More than', 'เวลาเริ่มงาน': 'Start time',
});
Object.assign(EN, { 'เปิดใช้บัญชีนี้อีกครั้ง': 'Reactivate this account', 'ไปแก้ไขบัญชีนั้น': 'Edit that account', 'บทบาท': 'Role', 'ชื่อภาษาอังกฤษ': 'English name', 'เว็บไซต์': 'Website', 'ค่าเบี้ยเลี้ยง On-site': 'On-site allowance', 'หลายอีเมลคั่นด้วย ,': 'Separate several emails with a comma', 'เปิดแจ้งเตือนเข้าเครื่องนี้': 'Turn on notifications on this device', 'ส่งทดสอบ': 'Send a test', 'ปิดบนเครื่องนี้': 'Turn off on this device', 'ลิงก์แผนที่ (Google Maps)': 'Map link (Google Maps)', 'เปิด Google Maps → ค้นหาสถานที่ → แชร์ → คัดลอกลิงก์ แล้ววางที่นี่ (แยกจากที่อยู่ข้างบน)': 'Open Google Maps → search the place → Share → copy the link, then paste it here (separate from the address above)', 'เปิดใช้บัญชีเดิมด้วยข้อมูลที่กรอก': 'Reactivate the old account with the details entered', 'เลือกรูปคิวอาร์ / ถ่ายรูป': 'Choose QR image / take photo', 'ส่งทาง Outlook': 'Send via Outlook', 'คัดลอกผู้รับ': 'Copy recipient', 'ดาวน์โหลด PDF': 'Download PDF', 'ผู้รับ': 'Recipient', 'นำเข้านัดจาก Outlook': 'Import appointments from Outlook', 'ไฟล์ปฏิทิน': 'Calendar file', 'นำเข้าจาก Outlook': 'Imported from Outlook', 'ลบนัดที่นำเข้าแล้ว': 'Imported appointments deleted' });
/* คำสั้นแปลเฉพาะทั้งก้อน · ส่วนที่ประกอบจากตัวเลข ("5 งาน" "2 วัน") ใช้กฎด้านล่างแทน */
for (const k of Object.keys(EN)) if (k.replace(/[^฀-๿]/g, '').length <= 5) WHOLE_ONLY.add(k);
const RULES = [
  [/อีเมลนี้เป็นของ (.+?) \((.+?) · ปิดบัญชีไว้\)/g, 'This email belongs to $1 ($2 · account closed)'], [/อีเมลนี้เป็นของ (.+?) \((.+?) · ใช้งานอยู่\)/g, 'This email belongs to $1 ($2 · active)'],
  [/แจ้ง (?=เมื่อ|\d+ (?:นาที|ชั่วโมง|วัน))/g, 'reported '],
  [/ตารางงาน MA ยังไม่มีช่างประจำ — ถึงกำหนดอีก (\d+) วัน/g, 'MA schedule has no regular technician — due in $1 day(s)'],
  [/ผู้ใช้: /g, 'User: '], [/— รวม /g, '— total '], [/(\d+) รายการ/g, '$1 items'],
  [/(\d+) พาร์ทเนอร์ที่นำงานมาให้/g, '$1 partners who bring us work'],
  [/ค้างส่งอีเมลยืนยัน (\d+) งาน — กดเพื่อส่ง/g, '$1 job(s) still need the confirmation email — tap to send'], [/ค้างส่งอีเมลยืนยัน \((\d+)\)/g, 'Confirmation emails pending ($1)'], [/ยังค้างอีก (\d+) งาน/g, '$1 more job(s) pending'],
  [/(^|· )พนักงาน(?= ·|$)/g, '$1Employee'],
  [/ใหม่ →/g, 'New →'], [/โดย (?=\S)/g, 'by '], [/วางแผน (?=T-)/g, 'Plan '], [/— ถนัด/g, '— skilled in'], [/ก่อน (?=\d)/g, 'before '],
  [/แจ้ง (?=\d)/g, 'reported '], [/(\d+) งานเปิด/g, '$1 open jobs'], [/จาก (?=\d)/g, 'of '], [/กำหนด (?=\d)/g, 'due '], [/^ว่าง ·/g, 'Available ·'], [/· เสร็จ (?=\d)/g, '· done '], [/^เสร็จ (?=\d)/g, 'done '],
  [/(\d+) งาน/g, '$1 jobs'], [/(\d+) คน/g, '$1 people'], [/(\d+) วัน/g, '$1 days'], [/(\d+) ชม\./g, '$1 h'], [/(\d+) นาที(?!ที่)/g, '$1 min'],
  [/(\d+) รูป/g, '$1 photos'], [/(\d+) ดาว/g, '$1 stars'], [/(\d+) โน้ต/g, '$1 notes'], [/(\d+) สถานที่/g, '$1 sites'], [/(\d+) บริษัทลูกค้า/g, '$1 customer companies'],
];
/* กฎของข้อความที่ประกอบจากตัวเลข/ชื่อ ในฟีเจอร์ใหม่ */
RULES.push(
  [/(\d+) เครื่อง/g, '$1 devices'], [/(\d+) บริษัท MA ที่คุณรับผิดชอบ/g, '$1 MA companies you handle'],
  [/ควรเปลี่ยนเครื่อง · อายุ (\d+) ปี/g, 'Replace soon · $1 years old'], [/ควรตรวจเช็ก · คะแนนสุขภาพ (\d+)/g, 'Needs a check · health score $1'],
  [/อัปเดตสเปค (.+?) แล้ว/g, 'Updated the specs of $1'], [/\(เครื่องนี้อยู่ในบริษัท /g, '(this device belongs to '],
  [/ตัวเอง \(/g, 'Myself ('], [/ลบ (T-\d+)\?/g, 'Delete $1?'], [/แก้ไข (T-\d+)/g, 'Edit $1'],
  [/ช่าง (.+?) จะได้รับแจ้งว่างานถูกลบ/g, 'Technician $1 will be told the job was deleted'], [/ลบงาน (T-\d+) แล้ว/g, 'Deleted job $1'],
  [/สร้างงาน (T-\d+) ในปฏิทินแล้ว/g, 'Created job $1 in the calendar'], [/— งาน (T-\d+) ถูกสร้างไว้แล้ว แก้วันหรือผู้รับผิดชอบได้ในหน้างาน/g, '— job $1 was already created; fix the date or assignee on the job page'],
  [/ติดตั้งตัวช่วย Outlook แล้ว \(รุ่น (\d+)\)/g, 'Outlook helper installed (version $1)'], [/ตัวช่วย Outlook ติดตั้งแล้ว \(รุ่น (\d+)\) ใช้งานได้/g, 'Outlook helper is installed (version $1) and ready'],
  [/ติดตั้งแล้ว — แตะเพื่อตรวจ\/อัปเดต \(รุ่น (\d+)\)/g, 'Installed — tap to check/update (version $1)'],
  [/ระบบส่งคำเชิญนัดหมายแล้ว → /g, 'The system sent the appointment invitation → '], [/ระบบส่งคำเชิญเองไม่สำเร็จ \((.+?)\) — เปิดร่างใน Outlook แทน/g, 'The system could not send the invitation ($1) — opening a draft in Outlook instead'],
  [/อีเมลของระบบใช้ไม่ได้ \((.+?)\) — ตรวจ SMTP_USER \/ SMTP_PASS ใน backend\/.env/g, 'The system email does not work ($1) — check SMTP_USER / SMTP_PASS in backend/.env'],
);
RULES.push(
  [/มากกว่า (\d+) วัน/g, 'More than $1 days'], [/ขอเลื่อนนัด (T-\d+)/g, 'Request to reschedule $1'], [/ทีม (T\d+)/g, 'Team $1'],
  [/^งาน MA(?= ·)/g, 'MA job'], [/(^|· )ใหม่(?= ·|$)/g, '$1New'],
);
/* คีย์ยาวก่อน เพื่อไม่ให้คำสั้นไปตัดคำยาว */
const EN_KEYS = Object.keys(EN).filter(k => !WHOLE_ONLY.has(k)).sort((a, b) => b.length - a.length);
const EN_RE = new RegExp(EN_KEYS.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g');
const toEN = s => EN[s.trim()] !== undefined && EN[s.trim()] !== null ? s.replace(s.trim(), EN[s.trim()]) : RULES.reduce((x, [re, to]) => x.replace(re, to), s).replace(EN_RE, m => EN[m]);
console.assert(toEN('บันทึก') === 'Save' && toEN('T-1001 · แจ้ง เมื่อสักครู่') === 'T-1001 · reported just now'
  && toEN('บริษัท ทดสอบ จำกัด') === 'บริษัท ทดสอบ จำกัด' && toEN('บริษัท') === 'Company'
  && toEN('ยังไม่มีงานที่ทำเสร็จในช่วงนี้') === 'No jobs completed in this period', 'toEN');

/* แปลข้อความและป้ายกำกับที่วาดไว้แล้ว — เรียกซ้ำได้ เพราะข้อความที่แปลแล้วไม่มีคำไทยเหลือ */
const TR_ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
const hasThai = s => /[฀-๿]/.test(s);
function translateTree(root, force?) {
  if ((lang !== 'en' && !force) || !root) return;
  if (root.nodeType === 1) {
    for (const el of [root, ...root.querySelectorAll('*')]) {
      for (const a of TR_ATTRS) { const v = el.getAttribute?.(a), t = v && hasThai(v) ? toEN(v) : v; if (t !== v) el.setAttribute(a, t); }
    }
  }
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const todo = [];
  for (let n = root.nodeType === 3 ? root : w.nextNode(); n; n = w.nextNode()) if (hasThai(n.nodeValue)) todo.push(n);
  todo.forEach(n => { const v = toEN(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; });
}
/* ดักทุกจุดที่แอปวาดหน้าจอใหม่ จึงไม่ต้องแก้โค้ดเดิมทีละจุด */
new MutationObserver(ms => {
  if (lang !== 'en') return;
  for (const m of ms) {
    /* เขียนเฉพาะตอนข้อความเปลี่ยนจริง — เขียนค่าเดิมซ้ำจะเกิด mutation วนไม่รู้จบ */
    if (m.type === 'attributes') { const t = m.target as Element, v = t.getAttribute(m.attributeName), x = v && hasThai(v) ? toEN(v) : v; if (x !== v) t.setAttribute(m.attributeName, x); }   // เช่น aria-label ของหน้าต่างที่ตั้งทีหลังจากหัวข้อ
    else if (m.type === 'characterData') { const v = toEN(m.target.nodeValue); if (v !== m.target.nodeValue) m.target.nodeValue = v; }
    else m.addedNodes.forEach(translateTree);
  }
}).observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: TR_ATTRS });

/* ปุ่มสลับภาษา: ต้องเป็นฟังก์ชัน เพราะ onclick ของปุ่มจะเห็นคุณสมบัติ lang ของตัวปุ่มแทนตัวแปร lang */
function toggleLang() { setLang(lang === 'en' ? 'th' : 'en'); }
function setLang(v) {
  lang = v === 'en' ? 'en' : 'th';
  try { localStorage.setItem('gitsd-lang', lang); } catch { /* โหมดส่วนตัว */ }
  document.documentElement.lang = lang;
  renderAll();                       // วาดภาษาไทยใหม่ แล้ว observer แปลเป็นอังกฤษถ้าเลือกไว้
  translateTree(document.body);
}
document.documentElement.lang = lang;
