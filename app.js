const roles={
 leader:{label:"Lãnh đạo đơn vị phụ trách",short:"Lãnh đạo",initials:"LD"},
 manager:{label:"Cán bộ quản lý kiến tập",short:"Cán bộ quản lý",initials:"QL"},
 lecturer:{label:"Giảng viên hướng dẫn",short:"Giảng viên",initials:"GV"},
 mentor:{label:"Giáo viên/cán bộ tại cơ sở tiếp nhận",short:"Giáo viên cơ sở",initials:"CS"},
 student:{label:"Sinh viên",short:"Sinh viên",initials:"SV"},
 admin:{label:"Quản trị viên",short:"Quản trị viên",initials:"QT"}
};
const pages=[
 ["dashboard","▦","Tổng quan"],["students","♙","Hồ sơ sinh viên"],["plans","▤","Kế hoạch kiến tập"],
 ["schools","⌂","Cơ sở tiếp nhận"],["groups","☷","Đoàn, nhóm & phân công"],["schedule","▦","Lịch trình & nhiệm vụ"],
 ["tracking","◷","Theo dõi & minh chứng"],["feedback","✎","Hướng dẫn & nhận xét"],["evaluation","◎","Đánh giá & kết quả"],
 ["reports","▥","Báo cáo & thống kê"],["notifications","♧","Thông báo & trao đổi"],["accounts","⚙","Tài khoản & phân quyền"]
];
const descriptions={
 students:"Tiếp nhận, tra cứu, kiểm tra và cập nhật hồ sơ sinh viên tham gia kiến tập.",
 plans:"Xây dựng, cập nhật, rà soát, phê duyệt và công bố kế hoạch kiến tập.",
 schools:"Quản lý thông tin, điều kiện tiếp nhận, khả năng phối hợp và lịch sử hợp tác của cơ sở kiến tập.",
 groups:"Tổ chức đoàn/nhóm; phân công sinh viên, giảng viên hướng dẫn và cơ sở tiếp nhận.",
 schedule:"Quản lý lịch hoạt động, nhiệm vụ và các thay đổi trong đợt kiến tập.",
 tracking:"Theo dõi tiến độ tham gia, tình trạng hồ sơ và minh chứng của sinh viên.",
 feedback:"Ghi nhận hoạt động hướng dẫn, nhận xét và xác nhận từ các bên có thẩm quyền.",
 evaluation:"Quản lý tiêu chí, phiếu đánh giá và tổng hợp kết quả theo quy định của nhà trường.",
 reports:"Thống kê sinh viên, cơ sở tiếp nhận, phân công, tiến độ, minh chứng và kết quả.",
 notifications:"Quản lý thông báo theo vai trò, nhóm và đợt kiến tập; theo dõi lịch sử gửi/nhận.",
 accounts:"Quản lý tài khoản, vai trò, trạng thái và quyền truy cập hệ thống."
};
const db={
 students:{headers:["Mã SV","Họ và tên","Ngành/lớp","Nhóm","Cơ sở tiếp nhận","Trạng thái"],rows:[
 ["SV001","Nguyễn Thị Minh Anh","Quản lý giáo dục K","Nhóm 01","TH Nguyễn Du","Đang kiến tập"],
 ["SV002","Trần Văn Hoàng","Quản lý giáo dục K","Nhóm 01","TH Nguyễn Du","Đang kiến tập"],
 ["SV003","Lê Thị Thu Hà","Giáo dục Tiểu học K","Nhóm 02","TH Lê Lợi","Chờ xác nhận"],
 ["SV004","Phạm Quốc Bảo","Giáo dục Tiểu học K","Nhóm 02","TH Lê Lợi","Đang kiến tập"],
 ["SV005","Hoàng Ngọc Mai","Quản lý giáo dục K","Nhóm 03","TH Hồng Sơn","Đã hoàn thành"]]},
 plans:{headers:["Mã kế hoạch","Tên kế hoạch","Năm học","Thời gian","Trạng thái"],rows:[
 ["KH-2026-01","Kiến tập sư phạm đợt 1","2026–2027","01/12/2026 – 20/12/2026","Đã công bố"],
 ["KH-2026-02","Kiến tập bổ sung","2026–2027","05/01/2027 – 15/01/2027","Dự thảo"]]},
 schools:{headers:["Mã cơ sở","Tên cơ sở","Địa chỉ","Chỉ tiêu mẫu","Trạng thái"],rows:[
 ["CS01","Trường Tiểu học Nguyễn Du","Vinh, Nghệ An","10","Đang tiếp nhận"],
 ["CS02","Trường Tiểu học Lê Lợi","Vinh, Nghệ An","8","Đang tiếp nhận"],
 ["CS03","Trường Tiểu học Hồng Sơn","Vinh, Nghệ An","12","Chờ xác nhận"]]},
 groups:{headers:["Mã đoàn","Tên nhóm","Số sinh viên","Cơ sở tiếp nhận","Giảng viên phụ trách"],rows:[
 ["ĐK01","Nhóm 01","10","TH Nguyễn Du","ThS. Nguyễn Văn A"],
 ["ĐK02","Nhóm 02","8","TH Lê Lợi","ThS. Trần Thị B"],
 ["ĐK03","Nhóm 03","12","TH Hồng Sơn","ThS. Lê Văn C"]]},
 schedule:{headers:["Mã hoạt động","Nội dung hoạt động","Thời gian","Nhóm thực hiện","Trạng thái"],rows:[
 ["HD01","Tìm hiểu cơ cấu tổ chức nhà trường","03/12/2026","Nhóm 01","Hoàn thành"],
 ["HD02","Dự giờ và quan sát hoạt động dạy học","06/12/2026","Nhóm 02","Đang thực hiện"],
 ["HD03","Tìm hiểu công tác chủ nhiệm lớp","10/12/2026","Nhóm 03","Sắp diễn ra"]]},
 tracking:{headers:["Mã SV","Tên hồ sơ/minh chứng","Tình trạng nộp","Người phụ trách","Xác nhận"],rows:[
 ["SV001","Phiếu tìm hiểu cơ sở tiếp nhận","Đã nộp","GV hướng dẫn","Đã xác nhận"],
 ["SV002","Minh chứng dự giờ","Đang chờ","GV hướng dẫn","Chờ phản hồi"],
 ["SV003","Báo cáo hoạt động kiến tập","Chưa nộp","GV hướng dẫn","Chưa cập nhật"]]},
 feedback:{headers:["Mã SV","Nội dung hướng dẫn/nhận xét","Người thực hiện","Ngày cập nhật","Trạng thái"],rows:[
 ["SV001","Nhận xét về hoạt động dự giờ","ThS. Nguyễn Văn A","08/12/2026","Đã gửi"],
 ["SV002","Góp ý báo cáo kiến tập","Cô Trần Thị B","09/12/2026","Đã gửi"],
 ["SV003","Xác nhận tham gia hoạt động","Cô Lê Thị C","10/12/2026","Chờ xử lý"]]},
 evaluation:{headers:["Mã SV","Họ và tên","Mức đánh giá","Tình trạng tổng hợp"],rows:[
 ["SV001","Nguyễn Thị Minh Anh","Tốt","Đã tổng hợp"],
 ["SV002","Trần Văn Hoàng","Khá","Đang cập nhật"],
 ["SV003","Lê Thị Thu Hà","—","Chưa đánh giá"]]},
 reports:{headers:["Chỉ số","Giá trị","Ghi chú"],rows:[
 ["Tổng số sinh viên","40","Dữ liệu minh họa"],["Cơ sở tiếp nhận","08","Đơn vị phối hợp"],["Nhóm kiến tập","08","Đã phân công mẫu"],["Minh chứng đã xác nhận","76%","Tỷ lệ minh họa"]]},
 notifications:{headers:["Mã thông báo","Nội dung","Đối tượng nhận","Ngày tạo","Trạng thái"],rows:[
 ["TB001","Cập nhật lịch hoạt động nhóm 02","Sinh viên nhóm 02","10/12/2026","Đã gửi"],
 ["TB002","Nhắc nộp báo cáo kiến tập","Tất cả sinh viên","11/12/2026","Đã gửi"],
 ["TB003","Xác nhận danh sách phân công","Cán bộ quản lý","12/12/2026","Bản nháp"]]},
 accounts:{headers:["Mã tài khoản","Tên đăng nhập mẫu","Vai trò","Trạng thái"],rows:[
 ["TK001","admin.demo","Quản trị viên","Đang hoạt động"],
 ["TK002","quanly.demo","Cán bộ quản lý kiến tập","Đang hoạt động"],
 ["TK003","giangvien.demo","Giảng viên hướng dẫn","Đang hoạt động"],
 ["TK004","sinhvien.demo","Sinh viên","Đang hoạt động"]]}
};
const formFields={
 students:["Mã sinh viên","Họ và tên","Ngành/lớp","Nhóm kiến tập","Cơ sở tiếp nhận","Trạng thái"],
 plans:["Mã kế hoạch","Tên kế hoạch","Năm học","Thời gian","Trạng thái"],
 schools:["Mã cơ sở","Tên cơ sở","Địa chỉ","Chỉ tiêu tiếp nhận","Trạng thái"],
 groups:["Mã đoàn","Tên nhóm","Số sinh viên","Cơ sở tiếp nhận","Giảng viên phụ trách"],
 schedule:["Mã hoạt động","Nội dung hoạt động","Thời gian","Nhóm thực hiện","Trạng thái"],
 notifications:["Mã thông báo","Nội dung thông báo","Đối tượng nhận","Ngày tạo","Trạng thái"],
 accounts:["Mã tài khoản","Tên đăng nhập","Vai trò","Trạng thái"]
};
let currentPage="dashboard",currentRole="manager";
const $=id=>document.getElementById(id);
function renderNav(){
 const groups=[
  ["TỔNG QUAN",["dashboard"]],
  ["QUẢN LÝ KIẾN TẬP",["students","schools","groups","plans","schedule","tracking","feedback","evaluation","reports"]],
  ["TRAO ĐỔI THÔNG TIN",["notifications","accounts"]],
  ["HỆ THỐNG",["settings"]]
 ];
 $("navigation").innerHTML=groups.map(([heading,ids])=>`<div class="nav-section">${heading}</div>`+ids.map(id=>{
  const item=id==="settings"?["settings","⚙","Cài đặt"]:pages.find(p=>p[0]===id);
  return `<button class="nav-btn ${id===currentPage?"active":""}" data-page="${id}"><span class="nav-icon">${item[1]}</span>${id==="students"?"Quản lý sinh viên":id==="groups"?"Phân công kiến tập":id==="plans"?"Kế hoạch & lịch trình":id==="evaluation"?"Báo cáo & đánh giá":id==="accounts"?"Người dùng & phân quyền":id==="notifications"?"Thông báo":item[2]}</button>`;
 }).join("")).join("");
 $("navigation").querySelectorAll("[data-page]").forEach(b=>b.addEventListener("click",()=>go(b.dataset.page)));
}
function pill(value){
 const v=String(value).toLowerCase();
 const cls=(v.includes("chờ")||v.includes("dự thảo")||v.includes("chưa")||v.includes("bản nháp"))?"orange":
 (v.includes("hoạt động")||v.includes("đã gửi")||v.includes("đã công bố")||v.includes("đã xác nhận")||v.includes("hoàn thành"))?"":"gray";
 return `<span class="pill ${cls}">${value}</span>`;
}
function dashboard(){
 const intro={
 leader:"Theo dõi tình hình tổ chức, tiến độ triển khai và kết quả kiến tập trên toàn đơn vị.",
 manager:"Điều phối kế hoạch, hồ sơ, cơ sở tiếp nhận, phân công và tiến độ kiến tập.",
 lecturer:"Theo dõi nhóm sinh viên được phân công, lịch hoạt động, minh chứng và nội dung cần nhận xét.",
 mentor:"Phối hợp tiếp nhận, hướng dẫn sinh viên và xác nhận các nội dung thuộc phạm vi phụ trách tại cơ sở.",
 student:"Theo dõi kế hoạch, lịch hoạt động, nhiệm vụ và tình trạng hồ sơ kiến tập của bản thân.",
 admin:"Quản lý tài khoản, vai trò, quyền truy cập và danh mục kỹ thuật dùng chung."
 }[currentRole];
 return `<section class="welcome"><div><h2>Xin chào, ${roles[currentRole].short}!</h2><p>${intro}</p></div><div class="welcome-mark">🌱</div></section>
 <section class="stats">
 <div class="stat"><div class="stat-head">Sinh viên tham gia <span class="stat-icon">♙</span></div><strong>40</strong><small>Dữ liệu minh họa của đợt kiến tập</small></div>
 <div class="stat"><div class="stat-head">Cơ sở tiếp nhận <span class="stat-icon">⌂</span></div><strong>08</strong><small>Đơn vị phối hợp</small></div>
 <div class="stat"><div class="stat-head">Nhóm kiến tập <span class="stat-icon">☷</span></div><strong>08</strong><small>Đã thiết lập phân công mẫu</small></div>
 <div class="stat"><div class="stat-head">Tiến độ minh chứng <span class="stat-icon">✓</span></div><strong>76%</strong><small>Tỷ lệ giả lập để trình diễn</small></div></section>
 <div class="grid-two">
 <section class="panel"><div class="panel-head"><h3>Hoạt động gần đây</h3><span class="subtle">Dữ liệu mẫu</span></div>
 <div class="activity"><span class="activity-dot"></span><div><strong>Cập nhật lịch hoạt động nhóm 02</strong><small>10/12/2026 · Lịch trình & nhiệm vụ</small></div></div>
 <div class="activity"><span class="activity-dot"></span><div><strong>Sinh viên nộp minh chứng dự giờ</strong><small>09/12/2026 · Theo dõi & minh chứng</small></div></div>
 <div class="activity"><span class="activity-dot"></span><div><strong>Giảng viên gửi nhận xét</strong><small>08/12/2026 · Hướng dẫn & nhận xét</small></div></div>
 <div class="activity"><span class="activity-dot"></span><div><strong>Công bố kế hoạch kiến tập đợt 1</strong><small>01/12/2026 · Kế hoạch kiến tập</small></div></div></section>
 <section class="panel"><div class="panel-head"><h3>Truy cập nhanh</h3></div><div class="quick-list">
 <button class="quick" data-page="students"><b>Hồ sơ sinh viên</b><small>Tra cứu danh sách</small></button>
 <button class="quick" data-page="groups"><b>Phân công nhóm</b><small>Xem đoàn và nhóm</small></button>
 <button class="quick" data-page="schedule"><b>Lịch hoạt động</b><small>Kiểm tra lịch trình</small></button>
 <button class="quick" data-page="reports"><b>Báo cáo thống kê</b><small>Xem số liệu tổng hợp</small></button></div></section></div>
 <section class="panel"><div class="panel-head"><h3>Tiến độ các nội dung kiến tập</h3><span class="subtle">Tỷ lệ minh họa</span></div>
 <div class="progress-list">
 <div class="progress-row"><label>Hoàn thành hoạt động theo kế hoạch</label><strong>85%</strong><div class="progress"><span style="width:85%"></span></div></div>
 <div class="progress-row"><label>Hồ sơ sinh viên đã cập nhật</label><strong>72%</strong><div class="progress"><span style="width:72%"></span></div></div>
 <div class="progress-row"><label>Minh chứng đã được xác nhận</label><strong>60%</strong><div class="progress"><span style="width:60%"></span></div></div>
 <div class="progress-row"><label>Kết quả đánh giá đã tổng hợp</label><strong>38%</strong><div class="progress"><span style="width:38%"></span></div></div>
 </div></section>
 <div class="notice">Lưu ý: Đây là giao diện prototype có dữ liệu mẫu để minh họa luồng nghiệp vụ. Các thao tác không kết nối cơ sở dữ liệu, đăng nhập thật, lưu trữ lâu dài, tải tệp thực tế hoặc gửi thông báo tự động.</div>`;
}
function renderTable(id){
 const d=db[id],canAdd=!!formFields[id];
 return `<section class="panel"><div class="panel-head"><div><h3>${pages.find(p=>p[0]===id)[2]}</h3><div class="subtle" style="margin-top:5px">${descriptions[id]}</div></div>${canAdd?'<button class="btn" id="addBtn">＋ Thêm mới</button>':""}</div>
 <div class="toolbar"><input id="searchInput" placeholder="Tìm kiếm trong danh sách..."><select id="statusFilter"><option value="">Tất cả trạng thái</option><option>Đang kiến tập</option><option>Đã hoàn thành</option><option>Chờ xác nhận</option><option>Đang hoạt động</option></select></div>
 <div class="table-wrap"><table><thead><tr>${d.headers.map(h=>`<th>${h}</th>`).join("")}</tr></thead><tbody id="tableBody">${d.rows.map((r,ri)=>`<tr>${r.map((v,i)=>`<td>${(i===r.length-1 || (id==="tracking"&&i===4) || (id==="feedback"&&i===4))?pill(v):v}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
 <div class="subtle" style="margin-top:11px">Hiển thị ${d.rows.length} bản ghi minh họa.</div></section>
 <div class="notice">Dữ liệu trong bảng được tạo nhằm phục vụ trình diễn giao diện và phân tích chức năng, không phải dữ liệu vận hành thực tế.</div>`;
}
function go(id){
 $("sidebar").classList.remove("open");
 currentPage=id;const p=id==="settings"?["settings","⚙","Cài đặt"]:pages.find(x=>x[0]===id);
 $("pageTitle").textContent=p[2];$("crumb").textContent=p[2];renderNav();
 $("content").innerHTML=id==="dashboard"?dashboard():id==="settings"?`<section class="panel"><div class="panel-head"><h3>Cài đặt giao diện</h3></div><p class="subtle">Tùy chỉnh hiển thị giao diện EduPractic prototype.</p><div class="field" style="max-width:360px"><label>Chế độ hiển thị</label><select><option>Giao diện sáng</option></select></div><div class="notice">Các tùy chọn tại đây chỉ minh họa thiết kế, chưa lưu cấu hình người dùng.</div></section>`:renderTable(id);
 $("content").querySelectorAll("[data-page]").forEach(b=>b.addEventListener("click",()=>go(b.dataset.page)));
 if($("addBtn"))$("addBtn").addEventListener("click",()=>openModal(id));
 if($("searchInput"))$("searchInput").addEventListener("input",filterRows);
 if($("statusFilter"))$("statusFilter").addEventListener("change",filterRows);
}
function filterRows(){
 const q=($("searchInput")?.value||"").toLowerCase(),s=($("statusFilter")?.value||"").toLowerCase();
 document.querySelectorAll("#tableBody tr").forEach(row=>{const t=row.innerText.toLowerCase();row.style.display=t.includes(q)&&(!s||t.includes(s))?"":"none";});
}
function openModal(id){
 $("modalTitle").textContent="Thêm mới – "+pages.find(x=>x[0]===id)[2];
 $("formFields").innerHTML=formFields[id].map((label,i)=>{
  const full=/tên kế hoạch|nội dung/i.test(label);
  const isStatus=/trạng thái/i.test(label);
  const field=isStatus?`<select name="f${i}"><option>Đang thực hiện</option><option>Đang hoạt động</option><option>Chờ xác nhận</option><option>Đã công bố</option><option>Dự thảo</option></select>`:`<input name="f${i}" ${/chỉ tiêu|số sinh viên/i.test(label)?'type="number"':'type="text"'} placeholder="Nhập ${label.toLowerCase()}" required>`;
  return `<div class="field ${full?"full":""}"><label>${label}</label>${field}</div>`;
 }).join("");
 $("modalBackdrop").classList.add("show");
}
function closeModal(){$("modalBackdrop").classList.remove("show");}
function toast(msg){$("toast").textContent=msg;$("toast").classList.add("show");setTimeout(()=> $("toast").classList.remove("show"),2600);}
$("closeModal").addEventListener("click",closeModal);
$("modalBackdrop").addEventListener("click",e=>{if(e.target.id==="modalBackdrop")closeModal();});
$("entryForm").addEventListener("submit",e=>{e.preventDefault();closeModal();toast("Đã ghi nhận thao tác minh họa. Dữ liệu chưa được lưu vào cơ sở dữ liệu.");});
$("roleSelect").addEventListener("change",e=>{currentRole=e.target.value;$("userRole").textContent=roles[currentRole].short;$("avatar").textContent=roles[currentRole].initials;go(currentPage);});
$("mobileMenu").addEventListener("click",()=>$("sidebar").classList.toggle("open"));
$("today").textContent=new Intl.DateTimeFormat("vi-VN",{weekday:"short",day:"2-digit",month:"2-digit",year:"numeric"}).format(new Date());
renderNav();go("dashboard");