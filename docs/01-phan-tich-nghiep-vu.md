# 1. Phân tích nghiệp vụ và vai trò người dùng

## 1.1. Hiện trạng source code

Dự án hiện có hai file, là prototype tĩnh chưa có backend, đăng nhập hay lưu trữ:

| File | Nội dung |
|---|---|
| [index.html](../index.html) | Khung giao diện và toàn bộ CSS: sidebar, topbar, thẻ số liệu, bảng, modal, toast, responsive ở 1050px và 700px |
| [app.js](../app.js) | 6 vai trò, 12 trang nghiệp vụ và trang Cài đặt, dữ liệu mẫu viết cứng trong biến `db` |

Giao diện chạy không lỗi trên Chrome ở khổ 1440px và 390px. Giao diện này được giữ làm mẫu cho frontend thật, xem [tài liệu 7](07-kien-truc.md).

### Những điểm prototype chưa thể hiện hoặc tự mâu thuẫn

Đây là các điểm phải xử lý trong thiết kế, không thể chép nguyên từ prototype.

| # | Quan sát trong prototype | Cách xử lý trong thiết kế |
|---|---|---|
| 1 | Đổi vai trò chỉ đổi lời chào. Sinh viên vẫn thấy đủ 13 mục, kể cả "Người dùng & phân quyền" | Phân quyền ở server, menu hiển thị theo vai trò |
| 2 | "Số sinh viên" của nhóm là ô nhập tay. Ba nhóm cộng lại 30, còn tổng quan ghi 40 | Số sinh viên luôn được đếm từ danh sách, không nhập |
| 3 | Minh chứng đã xác nhận là 76% ở thẻ số liệu và báo cáo, nhưng 60% ở thanh tiến độ | Mỗi chỉ số có một công thức duy nhất, xem mục 1.7 |
| 4 | Trường Hồng Sơn "Chờ xác nhận" nhưng đã có Nhóm 03 và một sinh viên "Đã hoàn thành" tại đó | Chỉ phân công vào cơ sở đã xác nhận (BR-04) |
| 5 | Mã đoàn và tên nhóm nằm chung một dòng | Tách hai cấp: đoàn theo cơ sở, nhóm nằm trong đoàn |
| 6 | Mô tả có "rà soát, phê duyệt", nhưng chỉ có trạng thái "Dự thảo" và "Đã công bố" | Bổ sung luồng trình duyệt, phê duyệt, trả lại |
| 7 | Dòng "Xác nhận tham gia hoạt động" nằm lẫn trong bảng nhận xét | Tách thành điểm danh theo hoạt động |
| 8 | Bộ lọc trạng thái dùng chung 4 giá trị cho mọi trang, đa số không khớp dữ liệu của trang | Mỗi danh sách có bộ lọc trạng thái riêng |
| 9 | Tên trên menu khác tiêu đề trang ở 6 mục, ví dụ "Báo cáo & đánh giá" mở trang "Đánh giá & kết quả" | Thống nhất một tên, xem [tài liệu 7](07-kien-truc.md) |
| 10 | "Chỉ tiêu" gắn với cơ sở | Chỉ tiêu gắn với cơ sở trong từng đợt, vì mỗi đợt một khác |
| 11 | Thiếu màn hình đăng nhập, trang chi tiết, duyệt kế hoạch, nộp file, chấm điểm | Bổ sung bằng chính các thành phần giao diện đã có |

## 1.2. Mục tiêu và phạm vi

EduPractic quản lý trọn một đợt kiến tập sư phạm: lập kế hoạch, duyệt, phân công, theo dõi hoạt động và minh chứng, đánh giá, công bố kết quả.

**Trong phạm vi:** 12 trang nghiệp vụ của prototype, đăng nhập, phân quyền, nhật ký thao tác.

**Bổ sung theo đặc tả chức năng ngày 16/12/2026:** nhật ký kiến tập từng tuần, tài liệu và biểu mẫu, trao đổi hai chiều trong hệ thống, sinh viên tự xác nhận có mặt, ý kiến chỉ đạo của lãnh đạo, giảng viên quyết định công bố kết quả, số liệu toàn trường và so sánh giữa các khóa, ngành, khoa, cơ sở, giảng viên đóng hoặc mở lại việc nhận bài. Các quy tắc tương ứng là BR-27 đến BR-34.

**Yêu cầu bổ sung ngày 16/12/2026** gồm tìm kiếm và lọc, đánh số thứ tự, phân trang, chọn nhiều bản ghi, thao tác theo quyền, xuất Excel và PDF, in phiếu, chấm điểm và xếp loại. Xem [ma trận chức năng và cách nghiệm thu YC01–YC05](Yeu-cau-Cursor-EduPractic.md).

Các hạng mục chưa được yêu cầu gồm gửi email hoặc SMS, nhập dữ liệu hàng loạt từ Excel, sinh viên tự đăng ký cơ sở, kết nối hệ thống đào tạo của trường và ứng dụng di động.

## 1.3. Thuật ngữ

| Thuật ngữ | Tên trong code | Ý nghĩa |
|---|---|---|
| Kế hoạch, đợt kiến tập | `InternshipPlan` | Một đợt có thời gian, nội dung, tiêu chí đánh giá riêng |
| Cơ sở tiếp nhận | `HostSchool` | Trường phổ thông nhận sinh viên |
| Cơ sở trong đợt | `PlanHostSchool` | Cơ sở tham gia một kế hoạch, kèm chỉ tiêu và trạng thái xác nhận |
| Đoàn | `Delegation` | Sinh viên một đợt gửi đến một cơ sở. Một đoàn có một hoặc nhiều nhóm |
| Nhóm | `InternshipGroup` | Đơn vị nhỏ trong đoàn, có một giảng viên và một giáo viên cơ sở phụ trách |
| Ghi danh | `Enrollment` | Một sinh viên tham gia một đợt. Mọi hoạt động của sinh viên gắn vào đây |
| Hạng mục hồ sơ | `EvidenceRequirement` | Giấy tờ, minh chứng sinh viên phải nộp, có hạn nộp |
| Lần nộp | `Submission` | Một lần nộp cho một hạng mục. Bị trả lại thì nộp lần mới, lần cũ vẫn giữ |
| Phiếu đánh giá | `Evaluation` | Điểm theo tiêu chí của một phía: giảng viên hoặc cơ sở |
| Kết quả | `EnrollmentResult` | Điểm tổng hợp và xếp loại cuối cùng: chờ công bố, tạm giữ hoặc đã công bố |
| Nhật ký kiến tập | `JournalEntry` | Một tuần kiến tập của một sinh viên |
| Tự xác nhận có mặt | `CheckIn` | Sinh viên báo mình có mặt. Điểm danh của người hướng dẫn mới là kết quả |
| Tài liệu, biểu mẫu | `Document` | Tệp gửi cho cả đợt hoặc cho một nhóm |
| Tin nhắn | `Message` | Một câu hỏi, trả lời trong cuộc trao đổi của sinh viên hoặc của nhóm |
| Ý kiến chỉ đạo | `PlanDirective` | Chỉ đạo hoặc yêu cầu điều chỉnh của lãnh đạo, kèm phản hồi của cán bộ quản lý |
| Đề xuất xếp loại | `GradeProposal` | Dữ liệu cũ, không còn dùng từ khi giảng viên tự công bố kết quả |
| Đóng nhận bài | `SubmissionClosure` | Một hạng mục không nhận bài nữa từ một nhóm |
| Bài tập sau buổi | `Homework` | Bài người hướng dẫn giao cho nhóm sau một buổi, có hạn nộp. Không tính vào kết quả |

## 1.4. Vai trò người dùng

| Vai trò | Mã | Trách nhiệm | Phạm vi dữ liệu |
|---|---|---|---|
| Quản trị cấp cao | `SUPER_ADMIN` | Sửa ma trận quyền của các vai trò | Toàn bộ hệ thống |
| Quản trị viên | `ADMIN` | Tài khoản, vai trò, danh mục dùng chung, nhật ký | Không xem điểm, minh chứng, nhận xét |
| Cán bộ quản lý kiến tập | `MANAGER` | Điều phối toàn bộ đợt kiến tập, quản lý tài khoản (trừ tài khoản quản trị), biểu mẫu | Mọi kế hoạch |
| Lãnh đạo đơn vị phụ trách | `LEADER` | Phê duyệt, hủy kế hoạch, gửi ý kiến chỉ đạo, xem và so sánh số liệu toàn trường | Xem mọi kế hoạch, không sửa dữ liệu điều hành |
| Giảng viên hướng dẫn | `LECTURER` | Lập lịch, kiểm tra nhật ký, duyệt minh chứng, đóng hoặc mở nhận bài, nhận xét, chấm điểm, xem điểm cơ sở và tổng kết, công bố, tạm giữ hoặc thu hồi kết quả | Nhóm được phân công |
| Giáo viên, cán bộ tại cơ sở | `MENTOR` | Lập lịch, xác nhận tham gia và nhật ký, nhận xét, chấm phần điểm của cơ sở. Không xem điểm giảng viên và kết quả tổng kết | Nhóm được phân công |
| Sinh viên | `STUDENT` | Tự xác nhận có mặt, viết nhật ký, nộp minh chứng, trao đổi với người hướng dẫn, xem lịch, nhận xét, kết quả | Chỉ dữ liệu của mình |

Một người có thể giữ nhiều vai trò, ví dụ giảng viên kiêm cán bộ quản lý. Ô "Vai trò đang xem" trên sidebar dùng để chuyển giữa các vai trò **thật sự được cấp**. Ai chỉ có một vai trò thì không thấy ô chọn này. `STUDENT` và `MENTOR` không kết hợp với vai trò khác.

Ma trận quyền chi tiết nằm ở [tài liệu 9](09-bao-mat-phan-quyen.md).

## 1.5. Trạng thái

![Sơ đồ trạng thái](diagrams/state-trang-thai.svg)

**Chỉ lưu trạng thái do con người quyết định.** Trạng thái phụ thuộc ngày giờ được tính khi đọc, nên không bao giờ lệch và không cần tác vụ chạy nền.

| Nhãn trên prototype | Cách xác định |
|---|---|
| Đang kiến tập | Ghi danh `CONFIRMED`, đã có nhóm, hôm nay trong thời gian kế hoạch |
| Sắp diễn ra, Đang thực hiện | Hoạt động `PLANNED`, so với giờ bắt đầu và kết thúc |
| Quá hạn cập nhật | Hoạt động `PLANNED` nhưng đã qua giờ kết thúc |
| Chưa nộp | Không có lần nộp nào đang chờ duyệt, cần bổ sung hoặc đã xác nhận |
| Nộp muộn | Thời điểm nộp sau hạn của hạng mục |
| Đang tiếp nhận | Cơ sở trong đợt ở trạng thái `CONFIRMED` |

### Thao tác được phép theo trạng thái kế hoạch

| Thao tác | Dự thảo | Chờ duyệt | Đã duyệt | Đã công bố | Kết thúc, hủy |
|---|:---:|:---:|:---:|:---:|:---:|
| Sửa thông tin, trọng số, tiêu chí, hạng mục hồ sơ | ✓ | – | – | – | – |
| Gia hạn nộp hồ sơ (kèm lý do) | ✓ | – | ✓ | ✓ | – |
| Thêm cơ sở dự kiến, ghi danh sinh viên | ✓ | – | ✓ | ✓ | – |
| Xác nhận cơ sở, lập đoàn và nhóm, phân công | – | – | ✓ | ✓ | – |
| Lập lịch hoạt động | – | – | ✓ | ✓ | – |
| Điểm danh, nhật ký, nộp và duyệt minh chứng, đóng và mở nhận bài, giao và nộp bài tập, nhận xét, trao đổi, chấm điểm | – | – | – | ✓ | – |
| Tải lên tài liệu, biểu mẫu (người hướng dẫn chỉ khi đã công bố) | ✓ | – | ✓ | ✓ | – |
| Lãnh đạo gửi ý kiến chỉ đạo | – | ✓ | ✓ | ✓ | – |
| Giảng viên, giáo viên cơ sở, sinh viên nhìn thấy | – | – | – | ✓ | Chỉ xem |

Công bố không đòi hỏi phân công đã xong, vì dữ liệu mẫu cho thấy kế hoạch được công bố khi vẫn còn sinh viên chờ xác nhận. Hệ thống chỉ cảnh báo các phần còn thiếu.

## 1.6. Quy tắc nghiệp vụ

Cột "Nơi bảo đảm" cho biết quy tắc được chặn ở đâu. **CSDL** nghĩa là dù code có lỗi thì dữ liệu sai vẫn không ghi được.

| Mã | Quy tắc | Nơi bảo đảm |
|---|---|---|
| BR-01 | Mỗi sinh viên ghi danh tối đa một lần trong một kế hoạch | CSDL |
| BR-02 | Sinh viên chưa được xác nhận thì không được xếp nhóm | CSDL |
| BR-03 | Cơ sở, đoàn, nhóm, ghi danh liên kết với nhau phải cùng một kế hoạch | CSDL |
| BR-04 | Chỉ xếp sinh viên vào nhóm thuộc cơ sở đã xác nhận tiếp nhận | Service |
| BR-05 | Số sinh viên tại một cơ sở không vượt chỉ tiêu. Không được hạ chỉ tiêu xuống dưới số đã xếp | Service, có khóa dòng |
| BR-06 | Giáo viên cơ sở phụ trách nhóm phải thuộc đúng cơ sở của nhóm tại thời điểm phân công | Service |
| BR-07 | Chỉ trình duyệt khi đủ trọng số, tiêu chí cho mỗi phía có trọng số lớn hơn 0, và thang xếp loại có mức bắt đầu từ 0 điểm | CSDL (trọng số), Service |
| BR-08 | Người phê duyệt không được là người đã trình kế hoạch đó | CSDL |
| BR-09 | Sau khi trình duyệt, thông tin kế hoạch và cấu hình đánh giá bị khóa | Service |
| BR-10 | Hoạt động phải nằm trong thời gian của kế hoạch, giờ kết thúc sau giờ bắt đầu | Service, CSDL (giờ) |
| BR-11 | Đổi lịch hoặc hủy hoạt động sau công bố phải có lý do và gửi thông báo cho nhóm. Đã có điểm danh hoặc sinh viên tự báo có mặt thì không dời sang ngày khác, phải hủy và tạo buổi mới | Service, CSDL (lý do hủy) |
| BR-12 | Chỉ điểm danh sinh viên đang thuộc nhóm, từ khi hoạt động bắt đầu, mỗi người một lần mỗi hoạt động. Điểm danh đã lưu sửa được nhưng không gỡ về "chưa điểm danh". Người khác vừa ghi thì phải đối chiếu trước khi ghi đè | Service, CSDL (một lần) |
| BR-13 | Mỗi hạng mục chỉ có một lần nộp đang chờ duyệt hoặc đã xác nhận | CSDL |
| BR-14 | Hạng mục do phía nào phụ trách thì đúng người của phía đó trong nhóm được duyệt. Yêu cầu bổ sung phải có lý do | Service, CSDL (lý do) |
| BR-15 | Nộp sau hạn vẫn được nhận nhưng bị đánh dấu nộp muộn. Giảng viên phụ trách nhóm nhận thông báo nộp trễ, kể cả khi hạng mục do giáo viên cơ sở duyệt | Service |
| BR-16 | Nhận xét đã gửi thì không sửa, không xóa | Service |
| BR-17 | Mỗi sinh viên có tối đa một phiếu của mỗi phía. Điểm từ 0 đến mức tối đa của tiêu chí, tiêu chí phải đúng kế hoạch và đúng phía | CSDL |
| BR-18 | Kết quả được tính tự động ngay khi nộp đủ phiếu của các phía có trọng số lớn hơn 0. Chưa đủ phiếu thì chưa có kết quả | Service |
| BR-19 | Điểm tổng hợp do server tính theo công thức dưới đây, không nhập tay | Service |
| BR-20 | "Hoàn thành" đòi hỏi xếp loại đạt **và** mọi hạng mục bắt buộc đã được xác nhận. Còn minh chứng bắt buộc chờ duyệt thì chưa công bố được | Service |
| BR-21 | Thu hồi kết quả đã công bố phải có lý do. Hệ thống lưu bản cũ (không sửa, không xóa được), báo cho sinh viên và chuyển kết quả sang tạm giữ. Chỉ QL, LĐ xem các bản cũ. Điểm đã nộp chỉ sửa được khi cán bộ quản lý mở lại phiếu, phải có lý do và kết quả không ở trạng thái đã công bố | Service, CSDL |
| BR-22 | Chỉ kết thúc kế hoạch khi mọi sinh viên chưa rút đều có kết quả đã công bố. Sau đó toàn bộ dữ liệu đợt chỉ còn đọc | Service |
| BR-23 | Sinh viên rút phải có lý do, được trả lại chỉ tiêu và không tính vào các tỷ lệ | CSDL (lý do), Service |
| BR-24 | Thay người phụ trách giữa đợt: dữ liệu đã tạo giữ nguyên tác giả, phiếu nháp và việc chưa xử lý chuyển cho người mới | Service |
| BR-25 | Không xóa vật lý dữ liệu đã phát sinh liên kết, chỉ khóa hoặc ngừng sử dụng | CSDL |
| BR-26 | Nhật ký thao tác không thể sửa hoặc xóa | CSDL |
| BR-27 | Sinh viên tự xác nhận có mặt từ 30 phút trước giờ bắt đầu đến hết ngày diễn ra, khi người hướng dẫn chưa điểm danh. Điểm danh của người hướng dẫn là kết quả cuối cùng | Service, CSDL (một lần) |
| BR-28 | Mỗi sinh viên có một nhật ký cho mỗi tuần (thứ Hai đến Chủ nhật) của thời gian kiến tập, không ở tương lai. Tuần 1 là tuần chứa ngày bắt đầu đợt. Nội dung có định dạng, danh sách và tối đa 5 ảnh. Đã nộp thì không sửa hoặc xóa được cho đến khi được yêu cầu sửa | CSDL (một tuần), Service |
| BR-29 | Giáo viên cơ sở xác nhận nhật ký, giảng viên kiểm tra và ghi nhận xét, mỗi bên chỉ làm phần của mình trong nhóm mình phụ trách. Cả hai bên đều yêu cầu sửa được khi nhật ký chưa được xác nhận, phải có lý do | Service |
| BR-30 | Cán bộ quản lý gửi tài liệu cho cả đợt hoặc một nhóm và gắn được biểu mẫu với hạng mục hồ sơ. Người hướng dẫn chỉ gửi cho nhóm mình phụ trách. Chỉ người tải lên hoặc cán bộ quản lý xóa được | Service |
| BR-31 | Cuộc trao đổi của sinh viên gồm sinh viên đó, giảng viên và giáo viên cơ sở của nhóm, cán bộ quản lý. Cuộc trao đổi của nhóm gồm hai người hướng dẫn và cán bộ quản lý, sinh viên không thấy | Service |
| BR-32 | Lãnh đạo gửi ý kiến chỉ đạo từ khi kế hoạch được trình. Mỗi ý kiến được phản hồi một lần, không sửa, không xóa | Service |
| BR-33 | Giảng viên phụ trách nhóm quyết định công bố hay tạm giữ kết quả. Tạm giữ phải có lý do, cán bộ quản lý thấy lý do, sinh viên chỉ thấy là chưa công bố. Cán bộ quản lý công bố thay được, nhưng công bố hàng loạt và "chọn tất cả" bỏ qua kết quả đang tạm giữ | Service, CSDL (lý do) |
| BR-34 | Giảng viên đóng hoặc mở lại việc nhận một hạng mục, riêng cho từng nhóm mình phụ trách. Khi đã đóng, sinh viên không nộp hoặc thu hồi được và người duyệt không yêu cầu bổ sung được. Bài đã nộp vẫn được xác nhận. Sinh viên chưa nộp nhận thông báo khi đóng và khi mở lại | Service |

Quy tắc BR-35 đến BR-42 về bài tập sau buổi nằm ở [tài liệu 13](13-bai-tap-sau-buoi.md).

### Quy trình chấm và công bố

| Bước | Ai làm | Kết quả |
|---|---|---|
| 1. Chấm và nộp điểm | Giảng viên và giáo viên cơ sở, độc lập với nhau | Mỗi bên chỉ chấm phần của mình. Giảng viên thấy điểm cơ sở sau khi nộp điểm của mình |
| 2. Tính tổng kết | Hệ thống | Có ngay khi đủ phiếu, trạng thái **Chờ công bố** |
| 3a. Công bố | Giảng viên, hoặc cán bộ quản lý làm thay | **Đã công bố**. Sinh viên thấy điểm và nhận thông báo |
| 3b. Tạm giữ | Giảng viên | **Tạm giữ** kèm lý do. Công bố lại lúc nào cũng được |
| 4. Thu hồi khi cần | Giảng viên hoặc cán bộ quản lý | Về **Tạm giữ**, bản cũ được lưu |
| 5. Sửa điểm | Cán bộ quản lý mở lại phiếu, người chấm sửa và nộp lại | Kết quả cũ bị bỏ, hệ thống tính lại |

**Ba quyết định cần giải thích:**

- **"Không công bố" là tạm giữ, không phải vĩnh viễn.** Sinh viên có quyền biết kết quả, và đợt chỉ kết thúc được khi mọi kết quả đã công bố (BR-22). Vì vậy tạm giữ luôn kèm lý do để cán bộ quản lý theo dõi.
- **Người công bố không tự sửa được điểm đã nộp.** Nếu giảng viên vừa thu hồi vừa tự sửa thì điểm có thể thay đổi mà không ai biết. Quyền mở lại phiếu thuộc cán bộ quản lý, mọi lần mở đều có lý do trong nhật ký.
- **Phạm vi là nhóm kiến tập, không phải lớp hành chính.** Sinh viên một lớp có thể thuộc nhiều nhóm, ở nhiều cơ sở, do nhiều giảng viên phụ trách.

### Công thức tính điểm

```
Điểm một phía   = làm tròn 2 số (10 × tổng điểm các tiêu chí / tổng điểm tối đa)
Điểm tổng hợp   = làm tròn 2 số ((điểm giảng viên × trọng số GV + điểm cơ sở × trọng số CS) / 100)
Xếp loại        = mức có điểm sàn cao nhất mà điểm tổng hợp đạt tới
```

Ví dụ: giảng viên 8,50 với trọng số 60%, cơ sở 9,00 với trọng số 40% cho điểm tổng hợp 8,70.

Tính bằng số thập phân chính xác, làm tròn nửa lên, không dùng số thực dấu phẩy động.

**Vì sao cấu hình theo từng kế hoạch:** cách chấm kiến tập do từng trường quy định. [Tài liệu kiến tập của Trường ĐH Cần Thơ](https://se.ctu.edu.vn/images/upload/news/TL_KTSP.pdf) là một ví dụ: giáo viên ở trường phổ thông chấm, ban chỉ đạo của trường đó duyệt phiếu, điểm hệ 10 quy đổi sang thang chữ từ A đến F. Thiết kế này đáp ứng được cả trường hợp chỉ một phía chấm, bằng cách đặt trọng số 100 và 0.

Số chữ số làm tròn ảnh hưởng đến xếp loại ở ranh giới. Với thang có mức 8,0 và 9,0, điểm 8,95 thuộc mức dưới nếu giữ hai chữ số, nhưng thành 9,0 nếu làm tròn một chữ số. Vì vậy cần đúng quy định của trường bạn, xem câu hỏi 1 trong [README](README.md).

## 1.7. Định nghĩa chỉ số báo cáo

"Sinh viên tham gia" là ghi danh đã xác nhận, hoàn thành hoặc không hoàn thành. Không tính người chờ xác nhận và người đã rút.

| Chỉ số | Công thức |
|---|---|
| Sinh viên tham gia | Số ghi danh theo định nghĩa trên |
| Cơ sở tiếp nhận | Số cơ sở trong đợt đã xác nhận |
| Nhóm kiến tập | Số nhóm của kế hoạch |
| Hoàn thành hoạt động | Hoạt động đã hoàn thành / hoạt động chưa bị hủy |
| Hồ sơ sinh viên đã cập nhật | Sinh viên đủ ngày sinh, giới tính, điện thoại, email / sinh viên tham gia |
| Nhật ký đã được xác nhận | Nhật ký giáo viên cơ sở đã xác nhận / nhật ký sinh viên đã nộp |
| Minh chứng đã xác nhận | Hạng mục bắt buộc đã xác nhận / (sinh viên tham gia × số hạng mục bắt buộc) |
| Kết quả đã tổng hợp | Số kết quả / sinh viên tham gia |

Mẫu số bằng 0 thì hiển thị "—", không hiển thị 0%.
