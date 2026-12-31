# Blankly — Web học & luyện tập điền từ Tiếng Anh từ đề PDF

Ứng dụng web tối giản, sạch sẽ và dễ mở rộng để luyện tập trắc nghiệm điền vào chỗ trống Tiếng Anh (câu đơn và đoạn văn Cloze), hỗ trợ tải trực tiếp file đề `.pdf`.

## Cách chạy nhanh

1. Nhấp đúp file `start.bat` (Windows), **hoặc** mở terminal tại `c:\app_b1` và chạy:
   ```powershell
   python server.py
   ```
2. Trình duyệt sẽ tự động mở tại `http://127.0.0.1:8000`.
3. Muốn thử trên điện thoại cùng Wi-Fi trước khi đưa lên mạng:
   ```powershell
   python server.py --lan
   ```

## Dùng trên điện thoại & Chia sẻ cho bạn bè (miễn phí)

Vì Blankly là web tĩnh hoàn toàn (không cần backend), bạn có thể đưa lên mạng miễn phí trong 30 giây:
1. *(Khuyên làm nếu muốn bạn bè mở link là có sẵn đề)* Chép file `.csv` (VD: `HUTECH_Questions_91_200.csv`) vào thư mục `data/` và khai báo trong `data/decks.json`:
   ```json
   [
     {
       "id": "hutech_91_200",
       "title": "HUTECH B1 — Câu 91–200",
       "description": "110 câu trắc nghiệm điền từ B1",
       "file": "HUTECH_Questions_91_200.csv"
     }
   ]
   ```
2. Kéo thả nguyên thư mục `c:\app_b1` lên **Netlify Drop** (`https://app.netlify.com/drop`) hoặc đẩy lên **GitHub Pages / Vercel / Cloudflare Pages**.
3. Gửi đường link `https://...` cho bạn bè — trên iPhone/Android có thể bấm **"Thêm vào Màn hình chính"** để mở toàn màn hình như ứng dụng thật.

## Tính năng hiện tại

- **Nhận file đề CSV (khuyên dùng) & PDF / TXT / dán văn bản**:
  - **CSV chuẩn**: Hỗ trợ trực tiếp cấu trúc bảng `ID, Question, Option_A, Option_B, Option_C, Option_D, Correct_Answer, Note` (xử lý chuẩn dấu phẩy trong ngoặc kép, UTF-8 BOM từ Excel, và dấu phân cách `,` hoặc `;`).
  - **PDF tự động**: Đọc PDF trực tiếp trên trình duyệt (Mozilla PDF.js), tách câu đánh số (`1.`, `Câu 1:`, `Question 1.`), lựa chọn `A/B/C/D`, đoạn văn Cloze `(1) ___`, và bảng `ĐÁP ÁN` / `ANSWER KEY`.
  - **Xem trước, lọc & xuất CSV**: Lọc nhanh câu có `Note` hoặc thiếu đáp án để sửa trước khi học, và xuất ngược bất kỳ bộ đề nào ra file `.csv` chuẩn để lưu dùng lâu dài.
- **Luyện tập thông minh cho cả đề ngắn & đề dài (100–200 câu)**:
  - Tự động gợi ý chia chặng (20 câu/chặng, giữ nguyên mã câu gốc `#ID` như `#91–#110`), chọn ngẫu nhiên, hoặc xáo trộn câu với các bộ đề dài.
  - Chữ bạn chọn được điền trực tiếp vào chỗ trống ngay trong câu (và đồng bộ lên đoạn văn Cloze).
  - Hai chế độ: **Xem đáp án ngay** và **Kiểm tra (chấm khi nộp)**, hỗ trợ phím tắt `A/B/C/D` (hoặc `1-4`), `←/→`, `Enter`, và **Làm lại riêng các câu sai**.
- **Giao diện tối giản & Chế độ Sáng/Tối**:
  - Lưu sẵn bộ đề và điểm cao nhất trên `localStorage`.
  - Có sẵn 2 bộ đề mẫu B1 và nút **Tải file PDF đề mẫu** để thử luồng tải PDF ngay.

## Cấu trúc mã nguồn (sẵn sàng phát triển thêm)

```text
c:\app_b1\
├── index.html          # Khung giao diện 4 màn hình (Thư viện, Kiểm tra đề, Làm bài, Kết quả)
├── css/styles.css      # Hệ thống màu sắc tối giản + Dark mode
├── js/
│   ├── app.js          # Điều phối giao diện và sự kiện
│   ├── csvParser.js    # Đọc & xuất file CSV chuẩn RFC-4180 (ID, Question, Option_A..D, Correct_Answer, Note)
│   ├── pdfParser.js    # Trích xuất văn bản PDF & bộ phân tích đề điền từ
│   ├── quizEngine.js   # Logic làm bài, chấm điểm, làm lại câu sai
│   ├── storage.js      # Lưu trữ cục bộ (dễ thay bằng API backend sau này)
│   ├── sampleData.js   # Bộ đề B1 mẫu & trình tạo file PDF mẫu
│   └── utils.js        # Xử lý hiển thị chỗ trống tương tác
├── server.py           # Web server Python không cần cài thư viện ngoài
└── start.bat           # Khởi chạy nhanh bằng 1 click trên Windows
```
