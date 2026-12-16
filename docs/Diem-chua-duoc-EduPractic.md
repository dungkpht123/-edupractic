# Các điểm chưa hoàn thiện của EduPractic

**Ngày tổng hợp: 16/12/2026**  
**Đề tài:** Xây dựng hệ thống thông tin quản lý hoạt động kiến tập sư phạm cho sinh viên Trường Đại học X.

## Cập nhật tối 16/12/2026

Các điểm dưới đây đã được xử lý sau khi bản tổng hợp này được viết. Phần còn lại của tài liệu giữ nguyên như lúc tổng hợp.

| Điểm đã nêu | Hiện trạng |
|---|---|
| Mục 2.1, sinh viên không biết vì sao không nộp được | Mỗi hạng mục ghi rõ lý do: chưa xếp nhóm, đang chờ duyệt, đã xác nhận, đợt đã đóng hoặc giảng viên đã đóng nhận bài |
| Mục 2.2, sinh viên ít thao tác chủ động | Thêm nhật ký từng ngày, tự xác nhận có mặt, trao đổi với người hướng dẫn |
| Nhật ký, phiếu tự phản ánh (P1) | Có trang Nhật ký kiến tập, giáo viên cơ sở xác nhận, giảng viên kiểm tra |
| Chat ngoài phạm vi (mục 5) | Đã đưa vào phạm vi: trang Trao đổi |
| Nộp trễ | Vẫn nhận bài, báo cho giảng viên. Giảng viên đóng được hạng mục khi cần |

Sinh viên tự đăng ký cơ sở, yêu cầu xem xét kết quả, nhập Excel và gửi email vẫn chưa có.

## 1. Nhận xét chung

Các chức năng hiện có nhìn chung **phù hợp với đề tài**: quản lý kế hoạch, cơ sở tiếp nhận, đoàn/nhóm, lịch hoạt động, điểm danh, minh chứng, nhận xét, đánh giá, kết quả và báo cáo. Sinh viên là người tham gia đợt kiến tập, không phải người điều hành, nên việc không cho sinh viên sửa kế hoạch, phân công hay điểm là phù hợp với mô hình phân quyền.

Tuy vậy, trải nghiệm sinh viên hiện khá thiên về **tra cứu**. Một số thao tác chỉ mở khi đúng trạng thái, nhưng giao diện chưa giải thích rõ vì sao thao tác bị khóa. Ngoài ra, báo cáo rà soát bàn giao của dự án đã ghi nhận các vấn đề cần kiểm tra hoặc xử lý trước khi vận hành chính thức.

> Đây là bản tổng hợp để định hướng hoàn thiện, không phải biên bản nghiệm thu. Các lỗi được nêu trong báo cáo bàn giao được ghi nhận tại thời điểm đánh giá 16/12/2026; cần chạy lại ca kiểm thử trên đúng phiên bản sẽ bàn giao trước khi kết luận còn tái hiện.

## 2. Trải nghiệm và quyền của sinh viên

### 2.1. Nộp minh chứng có điều kiện nhưng giao diện chưa giải thích đủ

Sinh viên chỉ nộp được minh chứng khi kế hoạch đã công bố, ghi danh đã xác nhận, đã được xếp nhóm và hạng mục chưa có lần nộp đang chờ duyệt/đã xác nhận. Nếu hạng mục cần bổ sung thì sinh viên mới được nộp lại. Các điều kiện này được kiểm tra ở [EvidenceService](../apps/api/src/modules/evidence/evidence.service.ts).

Vì vậy, sinh viên có thể chỉ thấy thao tác “Xem” khi:

- Đợt kiến tập đã kết thúc hoặc chưa được công bố.
- Sinh viên chưa được xác nhận tham gia hoặc chưa có nhóm.
- Minh chứng đang chờ người hướng dẫn duyệt hoặc đã được xác nhận.

**Điểm chưa tốt:** giao diện chưa nêu nguyên nhân cụ thể khiến nút nộp không xuất hiện. Nên hiển thị trạng thái dễ hiểu như “Chưa được xếp nhóm”, “Đang chờ duyệt”, “Đã xác nhận” hoặc “Đợt đã kết thúc”.

### 2.2. Vai trò sinh viên ít thao tác chủ động

Sinh viên có thể sửa email/số điện thoại, nộp minh chứng, thu hồi lần nộp phù hợp và đọc thông báo. Các phần kế hoạch, nhóm, lịch, nhận xét và kết quả chủ yếu để xem. Phạm vi này phù hợp với ma trận quyền hiện tại trong [tài liệu phân quyền](09-bao-mat-phan-quyen.md).

Nếu yêu cầu của Trường Đại học X muốn sinh viên tự đăng ký đợt/cơ sở, ghi nhật ký kiến tập hoặc gửi phản hồi, các nghiệp vụ đó hiện chưa được mô tả trong phạm vi/use case. Cần xác nhận với giảng viên hướng dẫn trước khi bổ sung; không nên tự cấp thêm quyền sửa dữ liệu điều hành.

## 3. Các vấn đề nghiệp vụ và kỹ thuật cần ưu tiên

Báo cáo [Đánh giá bàn giao EduPractic](Danh-gia-ban-giao-EduPractic.md) đã phân loại 25 use case tại thời điểm rà soát như sau: **10 đạt luồng chính, 7 có điều kiện, 8 chưa đạt**. Các mục dưới đây là những rủi ro quan trọng nhất được ghi nhận trong báo cáo đó.

| Ưu tiên | Điểm cần xử lý/kiểm chứng | Ảnh hưởng |
|---|---|---|
| Cao | Rà soát lại việc tách quyền quản trị, quản lý và lãnh đạo; bảo đảm người trình kế hoạch không tự phê duyệt. | Sai phân quyền, giảm tính độc lập của quy trình duyệt. |
| Cao | Kiểm tra dữ liệu sinh viên hiển thị cho giáo viên cơ sở, đặc biệt email/ngày sinh ở API và giao diện. | Có nguy cơ lộ dữ liệu cá nhân ngoài phạm vi cần thiết. |
| Cao | Chốt cách xử lý khi công bố kết quả trong lúc minh chứng bắt buộc còn chờ duyệt; bảo đảm kết luận hoàn thành và căn cứ chấm nhất quán. | Sinh viên có thể nhận kết quả không khớp tình trạng hồ sơ. |
| Cao | Thử lại việc hủy đợt đã có kết quả công bố: quyền tra cứu điểm, thông báo cho sinh viên và lịch sử quyết định. | Có thể làm gián đoạn tra cứu kết quả và thiếu thông tin cho người học. |
| Trung bình | Kiểm tra điểm danh khi sinh viên được chuyển nhóm sau một buổi học. | Danh sách hoặc sĩ số lịch sử của buổi cũ có thể không chính xác. |
| Trung bình | Kiểm tra người nhận thông báo khi đổi/hủy lịch, nhất là giảng viên phụ trách nhóm. | Người tham gia có thể không nhận được thay đổi lịch. |
| Trung bình | Bảo đảm mọi bản nháp nhận xét bị khóa khi đợt đã đóng/hủy, kể cả khi người dùng đang mở biểu mẫu từ trước. | Dữ liệu có thể bị sửa sau khi quy trình đã kết thúc. |
| Trung bình | Rà soát tra cứu nhật ký trên tập dữ liệu lớn và khả năng đối chiếu lịch sử điểm theo đúng quyền. | Khó kiểm tra trách nhiệm và sự thay đổi dữ liệu. |

## 4. Các hạng mục chưa có đủ bằng chứng nghiệm thu

Tài liệu yêu cầu [YC01–YC05](Yeu-cau-Cursor-EduPractic.md) đặt ra các tiêu chí tìm kiếm/lọc, đánh số thứ tự, phân trang, chọn nhiều bản ghi, xuất Excel/PDF/in và đánh giá/chấm điểm. Cần xác nhận từng tiêu chí bằng ca thử thực tế, không chỉ dựa vào việc có nút hoặc màn hình.

Các nội dung cần lưu bằng chứng:

- Tìm kiếm có dấu/không dấu, lọc kết hợp và giới hạn đúng phạm vi người dùng.
- Phân trang, sắp xếp và STT không bị trùng hoặc thiếu dữ liệu.
- Chọn nhiều dòng đúng qua các trang; thao tác hàng loạt không vượt quyền/chỉ tiêu.
- Mở lại file XLSX/PDF để kiểm tra dữ liệu, tiếng Việt, mã có số 0 đầu và tập dữ liệu lớn.
- Đối chiếu điểm, xếp loại và trạng thái hoàn thành với quy chế chính thức của trường.

Tài liệu bàn giao ghi nhận bộ kiểm thử và build đã đạt ở phiên bản được rà soát, nhưng điều đó **không thay thế** việc chạy lại các ca nghiệp vụ trên phiên bản sẽ bàn giao. Các tiêu chí T01–T07 trong tài liệu yêu cầu là cơ sở để ghi kết quả cụ thể.

## 5. Điều kiện vận hành còn cần chuẩn bị

- Chốt quy chế đánh giá: người chấm, trọng số, ngưỡng đạt, cách làm tròn, hồ sơ bắt buộc và quy trình mở lại/phúc khảo.
- Xác minh dữ liệu ngành, lớp, cơ sở tiếp nhận, chỉ tiêu và hồ sơ sinh viên trước khi dùng dữ liệu thật.
- Chạy thử sao lưu/khôi phục **cả PostgreSQL và tệp minh chứng**; chỉ sao lưu cơ sở dữ liệu là chưa đủ để phục hồi hồ sơ.
- Xác nhận cấu hình HTTPS, tài khoản theo vai trò, hướng dẫn sử dụng và đầu mối hỗ trợ.
- Nghiệm thu với đại diện các vai trò và lưu lại phiên bản, ca thử, kết quả, người xác nhận.

Nhập Excel hàng loạt, tích hợp hệ thống đào tạo, tự đăng ký cơ sở, email/SMS, chat và ứng dụng di động được ghi nhận là ngoài phạm vi cơ sở hiện tại. Chỉ bổ sung khi nhà trường xác nhận yêu cầu.

## 6. Thứ tự đề xuất hoàn thiện

1. Xử lý/kiểm tra lại các vấn đề quyền, dữ liệu cá nhân, công bố kết quả và hủy đợt.
2. Cải thiện thông báo trạng thái và lý do không thể nộp minh chứng cho sinh viên.
3. Kiểm thử chuyển nhóm, điểm danh lịch sử, gửi thông báo và khóa dữ liệu sau khi đóng đợt.
4. Chạy đủ YC01–YC05 và T01–T07; lưu file xuất và kết quả đối chiếu.
5. Hoàn tất quyết định nghiệp vụ và thử phục hồi sao lưu trước khi dùng dữ liệu thật.

## 7. Hướng phát triển theo góc nhìn Senior Engineer

### Nguyên tắc định hướng

- **Hoàn thiện quy trình trước khi thêm tính năng:** ưu tiên tính đúng đắn của phân quyền, dữ liệu, trạng thái và kết quả hơn số lượng màn hình.
- **Giữ kiến trúc modular monolith:** với phạm vi một trường/đơn vị, NestJS và Vue hiện tại là đủ. Tách microservice lúc này làm tăng vận hành mà chưa giải quyết vấn đề đã được chứng minh.
- **Quyền được kiểm tra ở server:** giao diện chỉ giúp người dùng dễ thao tác; mọi thao tác ghi vẫn phải kiểm tra vai trò, phạm vi dữ liệu và trạng thái nghiệp vụ tại API.
- **Mỗi kết quả phải giải thích được:** lưu được ai thao tác, lúc nào, trên dữ liệu nào, lý do gì; kết quả đã công bố không bị âm thầm thay thế.
- **Không tự mở rộng vai trò sinh viên:** tăng khả năng chủ động trong phần việc của sinh viên, nhưng không cho tự sửa phân công, duyệt minh chứng, chấm điểm hoặc điều hành đợt.

### Danh sách chức năng nên phát triển cụ thể

| Ưu tiên | Chức năng | Người dùng và màn hình | Phạm vi cần làm | Điều kiện nghiệm thu |
|---|---|---|---|---|
| P0 | Việc cần làm của sinh viên | Sinh viên · Tổng quan, Theo dõi & minh chứng | Nâng từ số tổng hợp hiện có thành danh sách từng hạng mục: tên hồ sơ, hạn nộp, trạng thái, góp ý của người duyệt và nút mở đúng hồ sơ. Nêu rõ lý do không nộp được: chưa xếp nhóm, đợt chưa công bố/đã kết thúc, đang chờ duyệt hay đã xác nhận. | Một sinh viên nhìn thấy đúng việc của mình; “Cần bổ sung” mở đúng lần nộp và hiện lý do; hồ sơ đã gửi/đã duyệt không có nút nộp sai trạng thái. |
| P0 | Lịch cá nhân và điểm danh | Sinh viên · Tổng quan, Lịch trình, Hồ sơ kiến tập của tôi | Trên Tổng quan hiển thị vài hoạt động sắp tới kèm ngày giờ, địa điểm và trạng thái điểm danh. Liên kết sang lịch/chi tiết hiện có, không tạo lịch riêng thứ hai. | Chỉ hiện lịch của nhóm sinh viên; sau khi người hướng dẫn điểm danh, trạng thái trên chi tiết và tổng quan nhất quán. |
| P0 | Hàng đợi công việc của cán bộ hướng dẫn | Giảng viên, giáo viên cơ sở, cán bộ quản lý · Tổng quan | Từ các bộ đếm hiện có, mở danh sách cụ thể: minh chứng chờ duyệt, hoạt động cần cập nhật, phiếu chưa nộp hoặc quyết định đang chờ. Mỗi dòng có sinh viên/nhóm, hạn hoặc ngày liên quan, trạng thái và liên kết xử lý. | Người hướng dẫn chỉ thấy nhóm/phía mình phụ trách; xử lý xong thì dòng biến mất hoặc đổi trạng thái sau khi tải lại; không lộ hồ sơ của nhóm khác. |
| P0 | Lịch sử điểm danh ổn định | Cán bộ, người hướng dẫn, sinh viên · Lịch và chi tiết ghi danh | Lưu/tra cứu thành viên của nhóm tại thời điểm hoạt động diễn ra để chuyển nhóm về sau không làm sai danh sách hoặc sĩ số buổi cũ. | Thử chuyển một sinh viên sau buổi học: danh sách, trạng thái và mẫu số buổi cũ giữ nguyên; buổi mới dùng danh sách thành viên mới. |
| P0 | Kết quả có lịch sử phiên bản | Cán bộ quản lý, sinh viên · Đánh giá & kết quả | Khi mở lại kết quả, lưu phiên bản đã công bố, lý do mở lại, người thao tác, thời điểm và kết quả mới. Sinh viên chỉ thấy phiên bản đang có hiệu lực cùng thông tin công bố được phép xem. | Mở lại không xóa dấu vết cũ; dữ liệu màn hình, API và file xuất khớp phiên bản hiện hành; quyền xem kết quả chưa công bố vẫn bị chặn. |
| P1 · cần trường duyệt | Nhật ký/phiếu tự phản ánh kiến tập | Sinh viên, giảng viên, giáo viên cơ sở · Chi tiết hoạt động | Sinh viên ghi điều quan sát được, bài học rút ra và liên hệ với hoạt động; lưu nháp, gửi người hướng dẫn, nhận góp ý/yêu cầu bổ sung và xem lịch sử. Chỉ gắn với hoạt động/đợt được phân công. | Không thể tạo phản ánh cho hoạt động ngoài nhóm hoặc sau khi đợt khóa; bản đã gửi có lịch sử; người hướng dẫn chỉ xem nhóm mình. Trường cần duyệt mẫu biểu và quy trình trước khi làm. |
| P1 · cần trường duyệt | Yêu cầu xem xét kết quả | Sinh viên, cán bộ quản lý · Kết quả cá nhân, màn hình xử lý | Cho sinh viên gửi yêu cầu xem xét kết quả đã công bố, ghi nội dung/lý do; cán bộ ghi nhận kết luận và phản hồi. Không cho sinh viên hoặc cán bộ sửa trực tiếp điểm đã chấm. | Yêu cầu có mã/trạng thái, người xử lý, thời điểm và phản hồi; mọi thay đổi kết quả đi qua quy trình mở lại có nhật ký. Chỉ triển khai nếu quy chế trường có quy trình này. |
| P1 | Báo cáo và xuất file nghiệm thu | Cán bộ quản lý, lãnh đạo, người hướng dẫn theo phạm vi · Báo cáo | Hoàn thiện các yêu cầu lọc, phân trang, chọn dữ liệu, xuất XLSX/PDF theo YC01–YC05; đảm bảo file dùng cùng phạm vi và bộ lọc với màn hình. | Chạy T01–T07; mở file thật và đối chiếu mã, số dòng, trạng thái, điểm, quyền và dữ liệu ngoài phạm vi. |

**Lưu ý phạm vi:** mục P0 là hoàn thiện các hành trình đang có và các rủi ro đã được ghi nhận; không có nghĩa tất cả đều là module mới. Nhật ký tự phản ánh và yêu cầu xem xét kết quả là đề xuất nghiệp vụ mới, cần nhà trường duyệt trước khi đưa vào đề tài chính thức.

### Giai đoạn 1 — Chốt nghiệp vụ và xử lý rủi ro cao

1. Cùng nhà trường chốt ma trận quyền, quy chế chấm, quy tắc hoàn thành, cách xử lý hồ sơ chờ duyệt và quy trình mở lại/hủy kết quả.
2. Xử lý và kiểm thử lại các vấn đề quyền, dữ liệu cá nhân, công bố kết quả, hủy đợt và lịch sử điểm đã nêu tại mục 3.
3. Với mỗi quy tắc, xác định nơi bảo đảm: API/service, ràng buộc CSDL khi phù hợp, giao diện giải thích lỗi và test hồi quy.

**Điều kiện hoàn tất:** có quyết định nghiệp vụ được ghi nhận; các ca phân quyền và vòng đời đợt chạy qua trên PostgreSQL thử; truy cập dữ liệu ngoài phạm vi bị từ chối ở API.

### Giai đoạn 2 — Hoàn thiện hành trình của sinh viên

Ưu tiên một trang “Việc cần làm” hoặc khu vực tổng quan cá nhân, tập trung vào đúng các việc sinh viên được phép làm:

- Đợt đang tham gia, nhóm/cơ sở, lịch sắp tới và trạng thái tham gia.
- Hạng mục hồ sơ, hạn nộp, trạng thái từng lần nộp và người phụ trách duyệt.
- Hành động rõ ràng để nộp/nộp lại, kèm lý do vì sao chưa thể thao tác.
- Thông báo khi được xếp nhóm, đổi lịch, minh chứng cần bổ sung, minh chứng được xác nhận và kết quả được công bố.
- Nhận xét và kết quả cá nhân chỉ hiện ở trạng thái được phép xem.

Đây là cải thiện trải nghiệm, không đồng nghĩa cho sinh viên tự đăng ký cơ sở. Nếu nhà trường muốn thêm tự đăng ký, nhật ký hoạt động hoặc phản hồi, cần mô tả thành use case và quy tắc riêng trước khi triển khai.

**Điều kiện hoàn tất:** sinh viên thử được toàn bộ hành trình từ nhận thông tin đợt đến nộp minh chứng và xem kết quả; mọi trạng thái khóa có hướng dẫn tiếp theo; sinh viên không xem được dữ liệu người khác.

### Giai đoạn 3 — Bảo đảm lịch sử và tính nhất quán dữ liệu

- Rà soát chuyển nhóm/người hướng dẫn và cách xác định thành viên tại thời điểm diễn ra hoạt động; số liệu điểm danh lịch sử phải không đổi sai khi danh sách nhóm hiện tại thay đổi.
- Chốt mô hình phiên bản cho kết quả đã công bố. Mở lại phải có lý do và lưu dấu vết kết quả cũ, kết quả mới, người thao tác và thời điểm.
- Dùng chung quy tắc phạm vi dữ liệu cho danh sách, chi tiết, dashboard, báo cáo và file xuất.
- Đặt ràng buộc CSDL cho bất biến quan trọng khi khả thi; giữ kiểm tra nghiệp vụ trong service để đưa ra lỗi dễ hiểu.

**Điều kiện hoàn tất:** các ca chuyển nhóm, điểm danh, công bố một phần, mở lại và xuất lại cho kết quả nhất quán giữa API, giao diện và báo cáo.

### Giai đoạn 4 — Hoàn tất trải nghiệm và nghiệm thu

- Hoàn thành YC01–YC05 theo [bộ yêu cầu](Yeu-cau-Cursor-EduPractic.md), ưu tiên những màn hình thực sự cần tìm kiếm, phân trang và xuất.
- Hoàn thiện trạng thái tải, rỗng, lỗi, không đủ quyền và xác nhận thao tác; bảo đảm dùng được bằng bàn phím và trên màn hình nhỏ.
- Xây kiểm thử theo ba lớp: unit cho quy tắc tính toán, integration cho API/CSDL và end-to-end cho các hành trình theo vai trò.
- Chạy lại các ca T01–T07 và 25 use case; ghi phiên bản, dữ liệu thử, kết quả và lỗi còn mở. Không đánh dấu “đạt” chỉ vì endpoint trả HTTP thành công.

**Điều kiện hoàn tất:** mỗi use case có kết quả kiểm thử và người xác nhận; các file xuất được mở và đối chiếu; không còn lỗi nghiêm trọng đã biết trong luồng sử dụng chính.

### Giai đoạn 5 — Chuẩn bị vận hành

- Tách môi trường phát triển, thử nghiệm và vận hành; quản lý cấu hình/secret ngoài mã nguồn.
- Thử migration trên bản sao dữ liệu; xác nhận sao lưu và khôi phục cả CSDL lẫn tệp minh chứng.
- Bổ sung log và theo dõi lỗi có kiểm soát, không ghi mật khẩu, token hoặc dữ liệu cá nhân không cần thiết.
- Chốt HTTPS, quy trình cấp/thu hồi tài khoản, hỗ trợ người dùng, lưu trữ dữ liệu và quy trình xử lý sự cố với nhà trường.
- Đo tải trên quy mô dự kiến và thống nhất ngưỡng chấp nhận trước khi tuyên bố sẵn sàng vận hành.

**Điều kiện hoàn tất:** có biên bản phục hồi thành công, checklist triển khai và hướng dẫn cho sáu vai trò.

### Những việc chưa nên làm

- Chưa tách microservice hoặc xây app di động khi chưa có nhu cầu, tải thực tế hay yêu cầu vận hành chứng minh cần thiết.
- Không thêm AI chấm điểm, chat, email/SMS hoặc đăng ký cơ sở tự do chỉ để tăng số lượng tính năng.
- Không cho phép cấu hình quyền tùy ý hoặc sửa/xóa dữ liệu đã công bố để “linh hoạt” nếu chưa có quy trình kiểm soát và nhật ký phù hợp.
- Không dùng dữ liệu mẫu thay cho nghiệm thu với quy chế, biểu mẫu và dữ liệu đã được nhà trường xác nhận.

## 8. Kết luận

EduPractic **đúng hướng với đề tài**, nhưng cần tiếp tục hoàn thiện khả năng giải thích trạng thái cho sinh viên, xác nhận lại các rủi ro đã nêu trong báo cáo bàn giao và bổ sung bằng chứng nghiệm thu. Chưa nên xem việc build thành công hoặc đăng nhập được là đủ điều kiện bàn giao chính thức; cần chạy lại quy trình end-to-end với dữ liệu thử và có xác nhận nghiệp vụ của nhà trường.
